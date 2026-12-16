"""Drawing library for flat-vector "what if" stickman films.

Everything is drawn with cairo in a 1920x1080 design space; the renderer
scales the context for other output sizes. Text is rasterised with Pillow
(so any .ttf works, including Bengali fonts) and painted as an image.
"""
import math, os, random
from functools import lru_cache

import cairocffi as cairo
import numpy as np
from PIL import Image, ImageDraw, ImageFont, features

HERE = os.path.dirname(os.path.abspath(__file__))
FONT_DIR = os.path.join(HERE, "..", "assets", "fonts")
FONTS = {
    "heavy": os.path.join(FONT_DIR, "ArchivoBlack-Regular.ttf"),
    "condensed": os.path.join(FONT_DIR, "Anton-Regular.ttf"),
}
DW, DH = 1920, 1080  # design space (1080x1920 for vertical Shorts; see set_design)


def set_design(w, h):
    global DW, DH
    DW, DH = int(w), int(h)

CREAM = "#F4EAD5"
INK = "#111114"
# signature accent palette (used by HUD, cards, thumbnails)
ACCENT = {"teal": "#1E9E96", "coral": "#FF6B4A", "sun": "#FFC23C", "ink": "#1B1530", "cream": "#FFF6E6",
          "mint": "#5CF2D6", "violet": "#6C5CE7"}

# ----------------------------------------------------------------- colours

def rgb(c):
    if isinstance(c, (list, tuple)):
        return tuple(c[:3]) if max(c[:3]) <= 1 else tuple(v / 255 for v in c[:3])
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))


def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def shade(c, k):
    """k<0 darker, k>0 lighter."""
    return mix(c, (0, 0, 0) if k < 0 else (1, 1, 1), abs(k))


def src(ctx, c, a=1.0):
    r, g, b = rgb(c)
    ctx.set_source_rgba(r, g, b, a)

# ------------------------------------------------------------------ easing

def ease(name, x):
    x = max(0.0, min(1.0, x))
    if name in (None, "inOut", "smooth"):
        return x * x * (3 - 2 * x)
    if name == "linear":
        return x
    if name == "in":
        return x * x * x
    if name == "out":
        return 1 - (1 - x) ** 3
    if name == "back":
        c = 1.70158
        return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
    if name == "snap":
        return 1 - (1 - x) ** 6
    if name == "step":
        return 1.0 if x >= 1 else 0.0
    return x


def lerp(a, b, t):
    if isinstance(a, (list, tuple)):
        return [lerp(x, y, t) for x, y in zip(a, b)]
    if isinstance(a, str) or isinstance(b, str):
        return b if t >= 0.5 else a
    return a + (b - a) * t

# -------------------------------------------------------------------- text

_keep = []  # keep numpy buffers alive while cairo uses them


def np_to_surface(arr):
    """BGRA premultiplied uint8 HxWx4 -> cairo ImageSurface."""
    arr = np.ascontiguousarray(arr)
    h, w = arr.shape[:2]
    buf = bytearray(arr.tobytes())
    surf = cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, w, h, w * 4)
    _keep.append(buf)
    if len(_keep) > 4000:
        del _keep[:2000]
    return surf


def surface_to_np(surf):
    surf.flush()
    w, h = surf.get_width(), surf.get_height()
    return np.ndarray((h, w, 4), np.uint8, buffer=surf.get_data()).copy()


def font_path(name):
    if not name:
        return FONTS["heavy"]
    return FONTS.get(name, name)


BANGLA_FONTS = [  # (file, face index), first one present wins; bold to match the Latin fonts
    ("C:/Windows/Fonts/Nirmala.ttc", 1),
    ("/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf", 0),
    ("/usr/share/fonts/noto/NotoSansBengali-Bold.ttf", 0),
]


def _needs_shaping(line):
    """Hebrew through Myanmar (Arabic, Indic, Thai...): letters join or reorder."""
    return any("\u0590" <= c <= "\u109f" for c in line)


def _load_font(text, size, font):
    """The bundled Latin fonts have no Bangla glyphs, so Bangla text swaps to a Bangla font."""
    if font_path(font) in FONTS.values() and any("\u0980" <= c <= "\u09ff" for c in text):
        for path, index in BANGLA_FONTS:
            if os.path.exists(path):
                return ImageFont.truetype(path, size, index=index)
    return ImageFont.truetype(font_path(font), size)


@lru_cache(maxsize=512)
def text_surface(text, size, color="#FFFFFF", font="heavy", tracking=0.0,
                 stroke=0, stroke_color="#000000", shadow=0, line_gap=0.05):
    """Render (multi-line) text to a cairo surface. Returns (surface, w, h)."""
    f = _load_font(text, int(size), font)
    lines = text.split("\n")
    if any(map(_needs_shaping, lines)) and not features.check("raqm"):
        raise RuntimeError("Pillow cannot shape this text: libraqm/FriBiDi not found (on Windows, "
                           "put the GTK3 runtime's bin folder on PATH)")
    pad = int(stroke + shadow + size * 0.15)
    # Latin is drawn letter by letter (for tracking). Shaped scripts must be drawn a whole
    # line at a time, so they ignore tracking.
    pieces = [[ln] if _needs_shaping(ln) else list(ln) for ln in lines]
    widths, heights, drops = [], [], []
    for ln, parts in zip(lines, pieces):
        gap = 0 if _needs_shaping(ln) else tracking * size
        w = 0
        for part in parts:
            w += f.getlength(part) + gap
        widths.append(max(1, int(w - gap)))
        if _needs_shaping(ln):
            # centre on a fixed sample with marks above and below, not on this line's own
            # ink, so words captioned side by side keep one baseline
            _, top, _, bottom = f.getbbox("ক্রিীুূ")
            heights.append(max(int(size * 1.18), bottom - top + int(size * 0.2)))
            drops.append((heights[-1] - (bottom - top)) // 2 - top)
        else:
            heights.append(int(size * 1.18))
            drops.append(0)
    W = max(widths) + pad * 2
    H = sum(heights) + int(size * line_gap) * (len(lines) - 1) + pad * 2
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    col = tuple(int(v * 255) for v in rgb(color)) + (255,)
    scol = tuple(int(v * 255) for v in rgb(stroke_color)) + (255,)
    y = pad
    for ln, parts, lw, lh, drop in zip(lines, pieces, widths, heights, drops):
        x = pad + (max(widths) - lw) / 2
        for part in parts:
            if shadow:
                d.text((x + shadow, y + drop + shadow), part, font=f, fill=(0, 0, 0, 170),
                       stroke_width=stroke, stroke_fill=(0, 0, 0, 170))
            d.text((x, y + drop), part, font=f, fill=col, stroke_width=stroke, stroke_fill=scol)
            x += f.getlength(part) + tracking * size
        y += lh + int(size * line_gap)
    a = np.asarray(img).astype(np.uint16)
    alpha = a[..., 3:4]
    pre = (a[..., :3] * alpha // 255).astype(np.uint8)
    bgra = np.concatenate([pre[..., ::-1], a[..., 3:4].astype(np.uint8)], axis=2)
    return np_to_surface(bgra), W, H


def draw_text(ctx, text, x, y, size, color="#FFFFFF", font="heavy", anchor="center",
              alpha=1.0, tracking=0.0, stroke=0, stroke_color="#000000", shadow=0):
    surf, w, h = text_surface(str(text), int(size), color, font, float(tracking),
                              int(stroke), stroke_color, int(shadow))
    ox = {"center": -w / 2, "left": 0, "right": -w}[anchor if anchor in ("left", "right") else "center"]
    oy = -h / 2
    ctx.save()
    ctx.set_source_surface(surf, x + ox, y + oy)
    ctx.paint_with_alpha(alpha)
    ctx.restore()
    return w, h

# ------------------------------------------------------------- characters

POSES = {
    # angles in degrees, 0 = hanging straight down, + = toward facing direction
    "stand":   dict(bs=-8, be=-6, fs=10, fe=8, bh=-5, bk=0, fh=6, fk=0, lean=0, tilt=0),
    "point":   dict(bs=-10, be=-5, fs=95, fe=-5, bh=-5, bk=0, fh=6, fk=0, lean=2, tilt=-3),
    "point_up": dict(bs=140, be=15, fs=12, fe=10, bh=-5, bk=0, fh=6, fk=0, lean=0, tilt=-8),
    "wave":    dict(bs=125, be=30, fs=10, fe=8, bh=-5, bk=0, fh=6, fk=0, lean=0, tilt=0),
    "catch":   dict(bs=40, be=30, fs=78, fe=-12, bh=-8, bk=0, fh=12, fk=-8, lean=10, tilt=0),
    "reach":   dict(bs=85, be=0, fs=92, fe=0, bh=-12, bk=0, fh=18, fk=-10, lean=18, tilt=-5),
    "think":   dict(bs=-10, be=20, fs=30, fe=130, bh=-5, bk=0, fh=6, fk=0, lean=0, tilt=8),
    "cheer":   dict(bs=155, be=15, fs=160, fe=-15, bh=-8, bk=0, fh=8, fk=0, lean=-4, tilt=-10),
    "shrug":   dict(bs=-30, be=-95, fs=30, fe=95, bh=-5, bk=0, fh=6, fk=0, lean=0, tilt=6),
    "sit":     dict(bs=5, be=45, fs=12, fe=55, bh=88, bk=-88, fh=82, fk=-82, lean=4, tilt=0),
    "sit_slump": dict(bs=2, be=10, fs=5, fe=12, bh=88, bk=-88, fh=82, fk=-82, lean=22, tilt=20),
    "sit_hug": dict(bs=60, be=70, fs=68, fe=65, bh=125, bk=-145, fh=120, fk=-140, lean=28, tilt=22),
    "sad":     dict(bs=0, be=2, fs=3, fe=4, bh=-4, bk=0, fh=4, fk=0, lean=12, tilt=20),
    "guard":   dict(bs=30, be=118, fs=42, fe=108, bh=-15, bk=-6, fh=16, fk=-10, lean=6, tilt=0),
    "punch":   dict(bs=28, be=120, fs=92, fe=0, bh=-18, bk=-4, fh=22, fk=-12, lean=16, tilt=-4),
    "ready":   dict(bs=40, be=12, fs=52, fe=10, bh=38, bk=-58, fh=46, fk=-62, lean=26, tilt=-6),
    "dive":    dict(bs=168, be=0, fs=176, fe=0, bh=-12, bk=-6, fh=14, fk=0, lean=0, tilt=-6),
    "phone":   dict(bs=-8, be=-6, fs=38, fe=102, bh=-5, bk=0, fh=6, fk=0, lean=4, tilt=16),
    "facepalm": dict(bs=-6, be=-6, fs=40, fe=150, bh=-5, bk=0, fh=6, fk=0, lean=6, tilt=16),
    "hands_up": dict(bs=150, be=-15, fs=150, fe=15, bh=-6, bk=0, fh=6, fk=0, lean=-4, tilt=-6),
    "kick":    dict(bs=40, be=20, fs=-30, fe=10, bh=-12, bk=0, fh=80, fk=-5, lean=-8, tilt=0),
    "pocket":  dict(bs=10, be=62, fs=14, fe=66, bh=-5, bk=0, fh=6, fk=0, lean=0, tilt=0),
    "arms_crossed": dict(bs=20, be=95, fs=24, fe=100, bh=-6, bk=0, fh=6, fk=0, lean=-2, tilt=-4),
}
JOINTS = ["bs", "be", "fs", "fe", "bh", "bk", "fh", "fk", "lean", "tilt"]


def pose_dict(p):
    if isinstance(p, dict):
        base = dict(POSES.get(p.get("base", "stand")))
        base.update({k: v for k, v in p.items() if k in JOINTS})
        return base
    return dict(POSES.get(p, POSES["stand"]))


def blend_pose(a, b, t):
    return {k: a[k] + (b[k] - a[k]) * t for k in JOINTS}


def gait(pose, phase, amount=1.0, run=False):
    """Overlay a walk/run cycle on a pose. phase in cycles."""
    s = math.sin(phase * 2 * math.pi)
    c = math.cos(phase * 2 * math.pi)
    A = (34 if run else 24) * amount
    p = dict(pose)
    p["fh"] += A * s
    p["bh"] -= A * s
    p["fk"] += -max(0, -s) * (55 if run else 30) * amount - (8 if run else 0)
    p["bk"] += -max(0, s) * (55 if run else 30) * amount - (8 if run else 0)
    arm = (40 if run else 20) * amount
    p["fs"] += -arm * s
    p["bs"] += arm * s
    if run:
        p["fe"] += 70 * amount
        p["be"] += 70 * amount
        p["lean"] += 14 * amount
    p["_bob"] = abs(c) * (7 if run else 4) * amount
    return p


def seg(x, y, ang, L, f):
    a = math.radians(ang)
    return x + math.sin(a) * L * f, y + math.cos(a) * L


def _stroke_line(ctx, pts, width, color, alpha=1.0):
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.set_line_width(width)
    src(ctx, color, alpha)
    ctx.move_to(*pts[0])
    for p in pts[1:]:
        ctx.line_to(*p)
    ctx.stroke()


def _rounded_rect(ctx, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


def luminance(c):
    r, g, b = rgb(c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def draw_face(ctx, cx, cy, R, expr, f, t, blink=False, talk=0.0, front=False, glasses=False,
              fc=None, skin=INK, eyes="pupil", mask=None, eye_color="#C9A2FF"):
    """eyes='pupil': white eyes with pupils and brows (signature look). eyes='dot': minimal dot eyes."""
    light = luminance(skin) > 0.42
    ink = fc or ("#2A1A1C" if light else CREAM)
    lw = R * 0.07
    fx = 0 if front else f * R * 0.22
    ex, ey = R * 0.27, -R * 0.08
    er = R * (0.15 if eyes == "pupil" else 0.10)
    L = (cx + fx - ex, cy + ey)
    Rr = (cx + fx + ex, cy + ey)
    my = cy + R * 0.40
    mx = cx + fx
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.set_line_width(lw)
    e = expr or "neutral"
    look = 0 if front else f * er * 0.28

    def brows(kind):
        src(ctx, ink); ctx.set_line_width(lw * 1.1)
        for (x, y), s in ((L, -1), (Rr, 1)):
            by = y - er * 1.75
            if kind == "sad":
                a, b = (by - er * 0.1, by + er * 0.45) if s > 0 else (by + er * 0.45, by - er * 0.1)
            elif kind == "angry":
                a, b = (by + er * 0.5, by - er * 0.2) if s > 0 else (by - er * 0.2, by + er * 0.5)
            elif kind == "up":
                a = b = by - er * 0.45
            else:
                a = b = by
            ctx.move_to(x - er * 0.95, a if s < 0 else b); ctx.line_to(x + er * 0.95, b if s < 0 else a)
        ctx.stroke(); ctx.set_line_width(lw)

    def eyes_open(scale=1.0, pupil=0.55, lid=0.0):
        for (x, y) in (L, Rr):
            if eyes == "pupil":
                ctx.save(); ctx.translate(x, y); ctx.scale(0.86, 1.08)
                ctx.arc(0, 0, er * scale, 0, 2 * math.pi); ctx.restore()
                src(ctx, "#FFFFFF"); ctx.fill_preserve(); src(ctx, ink); ctx.set_line_width(lw * 0.6); ctx.stroke()
                ctx.arc(x + look, y + er * 0.12, er * pupil * scale, 0, 2 * math.pi); src(ctx, "#1A1216"); ctx.fill()
                ctx.arc(x + look - er * 0.18, y - er * 0.1, er * 0.14 * scale, 0, 2 * math.pi); src(ctx, "#FFFFFF"); ctx.fill()
                if lid > 0:  # upper lid in skin tone, clipped to the eye
                    ctx.save(); ctx.translate(x, y); ctx.scale(0.86, 1.08)
                    ctx.arc(0, 0, er * scale * 1.04, 0, 2 * math.pi); ctx.clip()
                    ctx.rectangle(-er * 1.2 * scale, -er * 1.3 * scale, er * 2.4 * scale, er * 2.6 * scale * lid * 0.5)
                    src(ctx, shade(skin, -0.08)); ctx.fill(); ctx.restore()
                    yy = y - er * 1.08 * scale + er * 2.16 * scale * lid * 0.5
                    ctx.move_to(x - er * 1.0 * scale, yy); ctx.line_to(x + er * 1.0 * scale, yy)
                    src(ctx, ink); ctx.set_line_width(lw * 0.9); ctx.stroke(); ctx.set_line_width(lw)
            else:
                ctx.save(); ctx.translate(x, y); ctx.scale(0.8, 1.05)
                ctx.arc(0, 0, er * scale, 0, 2 * math.pi); ctx.restore(); src(ctx, ink); ctx.fill()

    if mask:  # domino mask band across the eyes
        mw = abs(Rr[0] - L[0]) + er * 3.2
        ctx.save(); ctx.translate((L[0] + Rr[0]) / 2, L[1])
        _rounded_rect(ctx, -mw / 2, -er * 1.45, mw, er * 2.9, er * 1.3); src(ctx, mask); ctx.fill()
        ctx.restore()
    if eyes == "glow":  # glowing eyes, no pupils (villains, power moments)
        for (x, y) in (L, Rr):
            g = cairo.RadialGradient(x, y, 0, x, y, er * 4)
            g.add_color_stop_rgba(0, *rgb(eye_color), 0.8); g.add_color_stop_rgba(1, *rgb(eye_color), 0)
            ctx.set_source(g); ctx.arc(x, y, er * 4, 0, 2 * math.pi); ctx.fill()
            ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25 * (1 if x > cx + fx else -1)); ctx.scale(1.0, 0.45)
            ctx.arc(0, 0, er * 1.1, 0, 2 * math.pi); ctx.restore(); src(ctx, "#FFFFFF"); ctx.fill()
        if talk > 0.05:
            ctx.save(); ctx.translate(mx, my); ctx.scale(1.0, 0.2 + 0.6 * talk)
            ctx.arc(0, 0, R * 0.16, 0, 2 * math.pi); ctx.restore(); src(ctx, eye_color, 0.9); ctx.fill()
        return
    src(ctx, ink)
    if blink and e not in ("happy", "closed"):
        for (x, y) in (L, Rr):
            ctx.move_to(x - er * 0.9, y + er * 0.2); ctx.line_to(x + er * 0.9, y + er * 0.2)
        ctx.stroke()
        brows("flat")
    elif e == "smug":
        eyes_open(1.0, 0.5, lid=0.95); brows("flat")
    elif e == "happy":
        for (x, y) in (L, Rr):
            ctx.arc(x, y + er * 0.5, er * 0.85, math.pi * 1.1, math.pi * 1.9); ctx.stroke()
        brows("up")
    elif e == "shock":
        eyes_open(1.25, 0.28); brows("up")
    elif e == "closed":
        for (x, y) in (L, Rr):
            ctx.arc(x, y - er * 0.3, er * 0.85, math.pi * 0.15, math.pi * 0.85); ctx.stroke()
        brows("flat")
    elif e in ("sad", "worried"):
        eyes_open(0.95, 0.5); brows("sad")
    elif e in ("angry", "determined"):
        eyes_open(0.95, 0.55, lid=0.45); brows("angry")
    else:
        eyes_open(); brows("flat")

    # mouth
    src(ctx, ink); ctx.set_line_width(lw)
    if talk > 0.05 and e != "shock":
        ctx.save(); ctx.translate(mx, my); ctx.scale(1.0, 0.35 + 0.9 * talk)
        ctx.arc(0, 0, R * 0.12, 0, 2 * math.pi); ctx.restore()
        src(ctx, "#5A1E24" if light else ink); ctx.fill()
    elif e == "shock":
        ctx.save(); ctx.translate(mx, my + R * 0.02); ctx.scale(0.85, 1.1)
        ctx.arc(0, 0, R * 0.12, 0, 2 * math.pi); ctx.restore(); src(ctx, "#5A1E24" if light else ink); ctx.fill()
    elif e == "smug":
        ctx.move_to(mx - R * 0.16, my - R * 0.02)
        ctx.curve_to(mx - R * 0.04, my + R * 0.07, mx + R * 0.1, my + R * 0.05, mx + R * 0.2, my - R * 0.1)
        ctx.stroke()
    elif e == "happy":
        ctx.move_to(mx - R * 0.2, my - R * 0.06); ctx.curve_to(mx - R * 0.1, my + R * 0.16, mx + R * 0.1, my + R * 0.16, mx + R * 0.2, my - R * 0.06)
        ctx.close_path(); src(ctx, "#5A1E24" if light else ink); ctx.fill()
    elif e == "sad":
        ctx.arc(mx, my + R * 0.14, R * 0.14, math.pi * 1.2, math.pi * 1.8); ctx.stroke()
    elif e == "worried":
        ctx.move_to(mx - R * 0.15, my); ctx.curve_to(mx - R * 0.05, my - R * 0.06, mx + R * 0.05, my + R * 0.06, mx + R * 0.15, my); ctx.stroke()
    elif e in ("angry", "determined", "closed"):
        ctx.move_to(mx - R * 0.12, my); ctx.line_to(mx + R * 0.12, my); ctx.stroke()
    else:
        ctx.arc(mx, my - R * 0.14, R * 0.16, math.pi * 0.3, math.pi * 0.7); ctx.stroke()
    if light and eyes == "pupil":  # cheeks
        for (x, y) in (L, Rr):
            ctx.arc(x + (0 if front else -f * er * 0.2), y + er * 1.9, er * 0.55, 0, 2 * math.pi)
            src(ctx, "#E8705A", 0.22); ctx.fill()

    if glasses:
        src(ctx, ink); ctx.set_line_width(lw * 0.8)
        gr = er * (1.45 if eyes == "pupil" else 2.0)
        for (x, y) in (L, Rr):
            ctx.arc(x, y, gr, 0, 2 * math.pi); ctx.stroke()
        ctx.move_to(L[0] + gr, L[1]); ctx.line_to(Rr[0] - gr, Rr[1]); ctx.stroke()


def draw_character(ctx, ch, pose, t, talk=0.0, blink=False, rim=None, rim_side=-1):
    """ch: dict with x,y (feet), scale, facing, outfit, color, pants, skin, hair, hair_color,
    glasses, eyes, outline, outline_width, expr (as _expr)."""
    u = ch.get("scale", 1.0)
    f = 1 if ch.get("facing", 1) >= 0 else -1
    R = 46 * u
    T = 92 * u                  # torso
    UA, FA, AW = 50 * u, 48 * u, 19 * u
    TH, SH, LW = 62 * u, 60 * u, 14 * u
    skin = ch.get("skin", "#E3A57A")
    color = ch.get("color", "#1E9E96")
    pants = ch.get("pants", "#26324A")
    shoes = ch.get("shoes", "#F2EEE6")
    outfit = ch.get("outfit", "hoodie")
    hair_col = ch.get("hair_color", "#3A2620")
    p = pose

    hip = (0.0, 0.0)
    bk_ = seg(*hip, p["bh"], TH, f); bf_ = seg(*bk_, p["bh"] + p["bk"], SH, f)
    fk_ = seg(*hip, p["fh"], TH, f); ff_ = seg(*fk_, p["fh"] + p["fk"], SH, f)
    low = max(bf_[1], ff_[1]) + LW * 0.5
    ox, oy = ch["x"], ch["y"] - low + p.get("_bob", 0) * -1

    def P(pt):
        return (pt[0] + ox, pt[1] + oy)

    lean = math.radians(p["lean"]) * f
    sh = (math.sin(lean) * T, -math.cos(lean) * T)
    sj = (sh[0] - math.sin(lean) * 10 * u, sh[1] + math.cos(lean) * 10 * u)
    hl = math.radians(p["lean"] + p["tilt"] * 0.6) * f
    head = (sh[0] + math.sin(hl) * (R * 0.92), sh[1] - math.cos(hl) * (R * 0.92))

    def arm(sa, ea):
        e = seg(*sj, sa, UA, f)
        h = seg(*e, sa + ea, FA, f)
        return e, h

    wave = math.sin(t * 9) * 25 if ch.get("_wave") else 0
    be, bh_ = arm(p["bs"], p["be"] + wave)
    fe, fh_ = arm(p["fs"], p["fe"])
    hc = P(head)

    def _shoe(pt):
        ctx.save(); ctx.translate(pt[0] + f * 6 * u, pt[1]); ctx.scale(1.0, 0.55)
        ctx.arc(0, 0, 11 * u, 0, 2 * math.pi); ctx.restore(); src(ctx, shoes); ctx.fill()

    def _hair_back():
        hair = ch.get("hair")
        x, y = hc
        if hair == "long":
            ctx.save(); ctx.translate(x - f * R * 0.15, y + R * 0.35); ctx.scale(1.0, 1.25)
            ctx.arc(0, 0, R * 1.05, 0, 2 * math.pi); ctx.restore(); src(ctx, hair_col); ctx.fill()
        elif hair == "ponytail":
            ctx.save(); ctx.translate(x - f * R * 1.05, y + R * 0.15); ctx.rotate(-0.4 * f)
            ctx.scale(0.45, 1.0); ctx.arc(0, 0, R * 0.62, 0, 2 * math.pi); ctx.restore(); src(ctx, hair_col); ctx.fill()
        elif hair in ("bun", "grey"):
            hcol = hair_col if (hair != "grey" or "hair_color" in ch) else "#CFCFD6"
            ctx.arc(x - f * R * 0.15, y - R * 1.0, R * 0.34, 0, 2 * math.pi); src(ctx, hcol); ctx.fill()

    def _dome(cut, col):
        x, y = hc
        ctx.save(); ctx.rectangle(x - R * 1.3, y - R * 1.5, R * 2.6, R * (1.5 - cut)); ctx.clip()
        ctx.arc(x, y, R * 1.05, 0, 2 * math.pi); src(ctx, col); ctx.fill(); ctx.restore()

    def _hair_front():
        hair = ch.get("hair")
        if not hair:
            return
        x, y = hc
        hcol = hair_col if (hair != "grey" or "hair_color" in ch) else "#CFCFD6"
        if hair in ("short", "long", "ponytail", "bun", "grey"):
            _dome(0.46, hcol)
            src(ctx, hcol)  # side-swept fringe
            ctx.move_to(x - R * 0.95, y - R * 0.40)
            ctx.curve_to(x - R * 0.4, y - R * 0.52, x + f * R * 0.15, y - R * 0.18, x + f * R * 0.62, y - R * 0.30)
            ctx.line_to(x + f * R * 0.9, y - R * 0.48); ctx.line_to(x - R * 0.95, y - R * 0.48); ctx.close_path(); ctx.fill()
        elif hair == "tuft":
            _dome(0.5, hcol); src(ctx, hcol)
            for ang, ln in ((-118, 0.5), (-94, 0.66), (-70, 0.5)):
                a0 = math.radians(ang)
                bx, by = x + math.cos(a0) * R * 0.92, y + math.sin(a0) * R * 0.92
                ctx.move_to(bx - R * 0.17, by + R * 0.1)
                ctx.curve_to(bx - R * 0.05, by - R * ln * 0.6, bx + f * R * 0.2, by - R * ln, bx + f * R * 0.4, by - R * ln * 0.95)
                ctx.curve_to(bx + f * R * 0.18, by - R * ln * 0.35, bx + R * 0.12, by, bx + R * 0.17, by + R * 0.1)
                ctx.close_path(); ctx.fill()
        elif hair == "spiky":
            src(ctx, hcol)
            for k in range(7):
                ang = math.radians(-160 + k * 23); d = math.radians(11)
                ctx.move_to(x + math.cos(ang - d) * R * 0.8, y + math.sin(ang - d) * R * 0.8)
                ctx.line_to(x + math.cos(ang) * R * 1.35, y + math.sin(ang) * R * 1.35)
                ctx.line_to(x + math.cos(ang + d) * R * 0.8, y + math.sin(ang + d) * R * 0.8)
                ctx.close_path(); ctx.fill()
            _dome(0.48, hcol)
        elif hair == "curly":
            src(ctx, hcol)
            for k in range(9):
                ang = math.radians(-172 + k * 20.5)
                ctx.arc(x + math.cos(ang) * R * 0.92, y + math.sin(ang) * R * 0.92, R * 0.3, 0, 2 * math.pi); ctx.fill()
            _dome(0.5, hcol)
        elif hair == "cap":
            cc = ch.get("cap_color", shade(color, -0.1))
            _dome(0.38, cc)
            ctx.save(); ctx.translate(x + f * R * 0.85, y - R * 0.4); ctx.scale(1.0, 0.2)
            ctx.arc(0, 0, R * 0.6, 0, 2 * math.pi); ctx.restore(); src(ctx, shade(cc, -0.25)); ctx.fill()

    def _cape():
        cc = ch.get("cape")
        if not cc:
            return
        L_ = T + TH * 1.15
        sway = math.sin(t * 2.2 + ox * 0.01) * 10 * u + ch.get("cape_wind", 0) * u
        top_l = P((sj[0] - f * 26 * u, sj[1] - 4 * u)); top_r = P((sj[0] + f * 14 * u, sj[1] - 6 * u))
        bx = sj[0] - f * (34 * u + abs(sway) + 18 * u * (1 if ch.get("cape_wind") else 0.4))
        bot_l = P((bx - f * 46 * u, sj[1] + L_)); bot_r = P((bx + f * 30 * u, sj[1] + L_ + 6 * u))
        ctx.move_to(*top_l); ctx.line_to(*top_r)
        ctx.curve_to(top_r[0], top_r[1] + L_ * 0.4, bot_r[0] + sway, bot_r[1] - L_ * 0.3, *bot_r)
        for k in range(4):  # scalloped hem
            q = bot_r[0] + (bot_l[0] - bot_r[0]) * (k + 1) / 4
            ctx.line_to(q, bot_r[1] + (bot_l[1] - bot_r[1]) * (k + 1) / 4 - (8 * u if k % 2 == 0 else 0))
        ctx.curve_to(bot_l[0] - sway, bot_l[1] - L_ * 0.4, top_l[0] - f * 10 * u, top_l[1] + L_ * 0.3, *top_l)
        ctx.close_path(); src(ctx, shade(cc, -0.15)); ctx.fill()

    def body():
        _cape()
        _stroke_line(ctx, [P(sj), P(be), P(bh_)], AW, shade(color, -0.2))
        ctx.arc(*P(bh_), AW * 0.55, 0, 2 * math.pi); src(ctx, skin); ctx.fill()
        _stroke_line(ctx, [P(hip), P(bk_), P(bf_)], LW, shade(pants, -0.15))
        _shoe(P(bf_))
        _hair_back()
        if outfit == "hoodie":
            ctx.save(); ctx.translate(hc[0] - f * R * 0.2, hc[1] + R * 0.25)
            ctx.scale(1.0, 1.0); ctx.arc(0, 0, R * 1.0, 0, 2 * math.pi); ctx.restore()
            src(ctx, shade(color, -0.22)); ctx.fill()
        ctx.save(); ctx.translate(*P(hip)); ctx.rotate(lean)
        sw, hw = 31 * u, 28 * u
        ctx.move_to(-hw, 5 * u); ctx.line_to(hw, 5 * u); ctx.line_to(sw, -T + 12 * u)
        ctx.curve_to(sw, -T - 2 * u, -sw, -T - 2 * u, -sw, -T + 12 * u); ctx.close_path()
        src(ctx, color if outfit != "suit" else "#262A36"); ctx.fill()
        if outfit == "hoodie":
            src(ctx, shade(color, -0.25)); ctx.rectangle(-20 * u, -T * 0.42, 40 * u, 16 * u); ctx.fill()  # front pocket
            src(ctx, "#FFFFFF", 0.9); ctx.set_line_width(2.4 * u)
            for s in (-1, 1):
                ctx.move_to(s * 7 * u, -T + 6 * u); ctx.line_to(s * 8 * u, -T + 30 * u); ctx.stroke()
        elif outfit == "jacket":
            src(ctx, ch.get("shirt", "#F2EEE6"))
            ctx.move_to(-9 * u, -T + 4 * u); ctx.line_to(9 * u, -T + 4 * u); ctx.line_to(7 * u, 5 * u); ctx.line_to(-7 * u, 5 * u); ctx.fill()
        elif outfit == "suit":
            src(ctx, "#F2F2F2")
            ctx.move_to(-10 * u, -T + 4 * u); ctx.line_to(10 * u, -T + 4 * u); ctx.line_to(0, -T + 40 * u); ctx.fill()
            src(ctx, color)
            ctx.move_to(-3 * u, -T + 10 * u); ctx.line_to(3 * u, -T + 10 * u); ctx.line_to(4 * u, -T + 42 * u); ctx.line_to(0, -T + 48 * u); ctx.line_to(-4 * u, -T + 42 * u); ctx.fill()
        elif outfit == "cardigan":
            src(ctx, shade(color, -0.2)); ctx.set_line_width(1.6 * u)
            for k in range(-2, 3):
                ctx.move_to(k * 9 * u, -T + 10 * u); ctx.line_to(k * 8 * u, 0); ctx.stroke()
            src(ctx, "#FFF6E6")
            for k in range(3):
                ctx.arc(2 * u, -T + 24 * u + k * 22 * u, 2.6 * u, 0, 2 * math.pi); ctx.fill()
        elif outfit == "tee":
            src(ctx, ch.get("print_color", "#FFFFFF"), 0.9)
            ctx.arc(0, -T * 0.55, 10 * u, 0, 2 * math.pi); ctx.fill()
        ctx.restore()
        _stroke_line(ctx, [P(hip), P(fk_), P(ff_)], LW, pants)
        _shoe(P(ff_))
        ctx.arc(*hc, R, 0, 2 * math.pi); src(ctx, skin); ctx.fill()
        ctx.save(); ctx.translate(*hc); ctx.rotate(math.radians(p["tilt"] * 0.5) * f); ctx.translate(-hc[0], -hc[1])
        _hair_front()
        ctx.restore()
        _stroke_line(ctx, [P(sj), P(fe), P(fh_)], AW, color)
        ctx.arc(*P(fh_), AW * 0.55, 0, 2 * math.pi); src(ctx, skin); ctx.fill()

    alpha = ch.get("alpha", 1.0)
    # soft contact shadow
    if ch.get("shadow", True) and not ch.get("rot"):
        ctx.save(); ctx.translate(ch["x"], ch["y"] + 2 * u); ctx.scale(1.0, 0.18)
        ctx.arc(0, 0, 46 * u, 0, 2 * math.pi); ctx.restore(); src(ctx, "#000000", 0.22 * alpha); ctx.fill()
    ow = ch.get("outline_width", 3.4) * u
    ocol = ch.get("outline", "#1B1530")
    reach = R * 3.6 + 40 * u
    ctx.save()
    ctx.rectangle(ox - reach, oy - reach * 1.25, reach * 2, reach * 2.4)
    ctx.clip()
    ctx.push_group()
    body()
    pat = ctx.pop_group()
    if ocol and ow > 0:
        src(ctx, ocol, alpha)
        for k in range(12):
            a = k * math.pi / 6
            ctx.save(); ctx.translate(math.cos(a) * ow, math.sin(a) * ow); ctx.mask(pat); ctx.restore()
    if rim:
        rs = rim_side if rim_side else -f
        src(ctx, rim, 0.9 * alpha)
        ctx.save(); ctx.translate(rs * (ow + 3 * u), -2 * u); ctx.mask(pat); ctx.restore()
        src(ctx, ocol or "#000", alpha)
        ctx.save(); ctx.translate(rs * ow * 0.6, 0); ctx.mask(pat); ctx.restore()
    ctx.set_source(pat); ctx.paint_with_alpha(alpha)
    ctx.restore()
    # face (drawn on top, tilted with the head)
    ctx.save(); ctx.translate(*hc); ctx.rotate(math.radians(p["tilt"] * 0.5) * f); ctx.translate(-hc[0], -hc[1])
    ctx.push_group()
    draw_face(ctx, hc[0], hc[1], R, ch.get("_expr"), f, t, blink=blink, talk=talk,
              front=ch.get("front", False), glasses=ch.get("glasses", False),
              fc=ch.get("face_color"), skin=skin, eyes=ch.get("eyes", "pupil"),
              mask=ch.get("mask"), eye_color=ch.get("eye_color", "#C9A2FF"))
    ctx.pop_group_to_source(); ctx.paint_with_alpha(alpha)
    ctx.restore()
    return {"head": hc, "hand": P(fh_), "back_hand": P(bh_), "R": R}

# ------------------------------------------------------------- cast colours

SKIN_TONES = ["#E3A57A", "#F2C9A5", "#B97A52", "#8A5638", "#D99A6C", "#F6D7BA", "#6E432B", "#C98B62"]
OUTFIT_COLORS = ["#1E9E96", "#FF6B4A", "#FFC23C", "#6C5CE7", "#2F80ED", "#27AE60", "#E84393", "#F2994A",
                 "#00B8D9", "#9B51E0"]
PANTS_COLORS = ["#26324A", "#3B3A36", "#4A5A78", "#2E2A3A", "#5B4636", "#1F3B3A", "#44475A", "#3D2C3E"]
HAIR_STYLES = ["tuft", "long", "spiky", "short", "ponytail", "curly", "bun", "cap"]
HAIR_COLORS = ["#2B1B16", "#6B3E26", "#14110F", "#A8642E", "#3A2620", "#E2B866", "#1E1E2A", "#8C4A2F"]
OUTFIT_TYPES = ["hoodie", "jacket", "tee", "cardigan", "hoodie", "jacket", "tee", "shirt"]
VIVID_HEADS = ["#FFB547", "#5CD6C0", "#FF8A7A", "#9C8CFF", "#7FD36B", "#FF9FCB", "#6EC3FF", "#FFD86B"]


def style_cast(cast, style="signature", start=0):
    """Give every character its own colours unless the storyboard already set them.
    style: 'signature' (skin tones, hair, outlines; the default look),
           'vivid' (candy-coloured heads), 'silhouette' (dark heads, dot eyes)."""
    for i, (name, c) in enumerate(cast.items()):
        k = start + i
        c.setdefault("outfit", OUTFIT_TYPES[k % len(OUTFIT_TYPES)])
        c.setdefault("color", OUTFIT_COLORS[k % len(OUTFIT_COLORS)])
        c.setdefault("pants", PANTS_COLORS[k % len(PANTS_COLORS)])
        if style == "vivid":
            c.setdefault("skin", VIVID_HEADS[k % len(VIVID_HEADS)])
            c.setdefault("hair", None)
        elif style == "silhouette":
            c.setdefault("skin", "#1C1A24")
            c.setdefault("eyes", "dot")
            c.setdefault("outline", "#0E0C12")
        else:
            c.setdefault("skin", SKIN_TONES[k % len(SKIN_TONES)])
            c.setdefault("hair", HAIR_STYLES[k % len(HAIR_STYLES)])
            c.setdefault("hair_color", HAIR_COLORS[k % len(HAIR_COLORS)])
    return cast

# ------------------------------------------------------------------ props

def draw_prop(ctx, it, t, scene_t=None):
    typ = it["type"]
    x, y = it.get("x", 0), it.get("y", 0)
    s = it.get("scale", 1.0)
    a = it.get("alpha", 1.0)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(math.radians(it.get("rot", 0)))
    ctx.scale(s * (-1 if it.get("flip") else 1), s)
    col = it.get("color")
    if typ == "ball":
        kind = it.get("kind", "soccer")
        r = it.get("r", 18)
        base = {"soccer": "#F2F2F2", "basket": "#E07A2E", "tennis": "#D7E54A", "pingpong": "#FFF6E8", "baseball": "#F7F3EA"}.get(kind, col or "#EEE")
        ctx.arc(0, 0, r, 0, 2 * math.pi); src(ctx, base, a); ctx.fill()
        ctx.set_line_width(r * 0.12)
        if kind == "soccer":
            src(ctx, "#1A1A1A", a)
            for k in range(5):
                ang = k * 2 * math.pi / 5 + t * 0
                ctx.arc(math.cos(ang) * r * 0.62, math.sin(ang) * r * 0.62, r * 0.2, 0, 2 * math.pi); ctx.fill()
            ctx.arc(0, 0, r * 0.25, 0, 2 * math.pi); ctx.fill()
        elif kind == "basket":
            src(ctx, "#3A1E0E", a); ctx.move_to(-r, 0); ctx.line_to(r, 0); ctx.stroke()
            ctx.move_to(0, -r); ctx.line_to(0, r); ctx.stroke()
        elif kind == "baseball":
            src(ctx, "#C8372D", a); ctx.arc(-r * 1.2, 0, r * 0.9, -0.7, 0.7); ctx.stroke(); ctx.arc(r * 1.2, 0, r * 0.9, math.pi - 0.7, math.pi + 0.7); ctx.stroke()
    elif typ == "mug":
        c = col or "#E8E2D6"
        _rounded_rect(ctx, -22, -30, 44, 52, 6); src(ctx, c, a); ctx.fill()
        ctx.set_line_width(7); ctx.arc(24, -4, 11, -math.pi / 2, math.pi / 2); src(ctx, c, a); ctx.stroke()
        src(ctx, "#5A3523", a); ctx.rectangle(-18, -27, 36, 6); ctx.fill()
        if it.get("hot", True):
            ctx.set_line_width(3)
            for k in (-9, 0, 9):
                src(ctx, "#FFFFFF", 0.35 * a)
                ctx.move_to(k, -36)
                for j in range(1, 6):
                    ctx.line_to(k + math.sin(t * 3 + j + k) * 4, -36 - j * 8)
                ctx.stroke()
    elif typ == "phone":
        _rounded_rect(ctx, -26, -48, 52, 96, 9); src(ctx, "#15161C", a); ctx.fill()
        _rounded_rect(ctx, -22, -42, 44, 84, 6); src(ctx, it.get("screen", "#6FB6E8"), a); ctx.fill()
        if it.get("text"):
            draw_text(ctx, it["text"], 0, 0, it.get("text_size", 12), it.get("text_color", "#FFFFFF"), "heavy", alpha=a)
    elif typ == "ruler":
        L = it.get("length", 300)
        src(ctx, "#E9C24A", a); ctx.rectangle(-14, -L / 2, 28, L); ctx.fill()
        src(ctx, "#3A2F16", a); ctx.set_line_width(2)
        for k in range(0, int(L), 10):
            w = 10 if k % 50 == 0 else 5
            ctx.move_to(-14, -L / 2 + k); ctx.line_to(-14 + w, -L / 2 + k); ctx.stroke()
    elif typ in ("table", "desk"):
        w = it.get("w", 260); h = it.get("h", 90)
        c = col or "#6B4A3A"
        src(ctx, shade(c, -0.25), a)
        for lx in (-w / 2 + 14, w / 2 - 22):
            ctx.rectangle(lx, -h, 8, h); ctx.fill()
        _rounded_rect(ctx, -w / 2, -h - 12, w, 14, 3); src(ctx, c, a); ctx.fill()
        if it.get("cloth"):
            src(ctx, it["cloth"], a); ctx.rectangle(-w / 2 + 6, -h - 4, w - 12, h * 0.55); ctx.fill()
    elif typ == "chair":
        c = col or "#4A3A33"; src(ctx, c, a)
        ctx.rectangle(-26, -58, 52, 8); ctx.fill()
        ctx.rectangle(-24, -58, 6, 58); ctx.fill(); ctx.rectangle(18, -58, 6, 58); ctx.fill()
        ctx.rectangle(-26 if it.get("back", -1) < 0 else 20, -120, 6, 64); ctx.fill()
    elif typ == "door":
        w, h = it.get("w", 110), it.get("h", 230)
        if it.get("open", 0) > 0:
            g = cairo.LinearGradient(0, -h, 0, 0); g.add_color_stop_rgba(0, *rgb(it.get("glow", "#FFE1A8")), a)
            g.add_color_stop_rgba(1, *rgb("#FFFFFF"), a); ctx.set_source(g); ctx.rectangle(-w / 2, -h, w, h); ctx.fill()
            ow = w * (1 - it["open"])
            src(ctx, col or "#3B2A2A", a); ctx.rectangle(-w / 2, -h, ow, h); ctx.fill()
        else:
            src(ctx, col or "#3B2A2A", a); ctx.rectangle(-w / 2, -h, w, h); ctx.fill()
            src(ctx, "#C9A86A", a); ctx.arc(w / 2 - 16, -h / 2, 5, 0, 2 * math.pi); ctx.fill()
    elif typ == "car":
        c = col or "#0E0E12"
        src(ctx, c, a)
        _rounded_rect(ctx, -230, -78, 460, 52, 18); ctx.fill()
        ctx.move_to(-130, -76); ctx.line_to(-80, -128); ctx.line_to(110, -128); ctx.line_to(160, -76); ctx.close_path(); ctx.fill()
        src(ctx, "#2B3240", a)
        ctx.move_to(-112, -80); ctx.line_to(-74, -120); ctx.line_to(10, -120); ctx.line_to(10, -80); ctx.close_path(); ctx.fill()
        ctx.move_to(20, -80); ctx.line_to(20, -120); ctx.line_to(104, -120); ctx.line_to(142, -80); ctx.close_path(); ctx.fill()
        for wx in (-140, 140):
            ctx.arc(wx, -26, 30, 0, 2 * math.pi); src(ctx, "#050506", a); ctx.fill()
            ctx.arc(wx, -26, 13, 0, 2 * math.pi); src(ctx, "#5B5F69", a); ctx.fill()
        src(ctx, "#FFE6A3", a); ctx.rectangle(222, -66, 10, 12); ctx.fill()
        src(ctx, "#C0302A", a); ctx.rectangle(-232, -66, 8, 12); ctx.fill()
    elif typ == "monitor":
        w, h = it.get("w", 220), it.get("h", 140)
        src(ctx, "#1B1C22", a); _rounded_rect(ctx, -w / 2, -h, w, h, 8); ctx.fill()
        src(ctx, it.get("screen", "#10243A"), a); ctx.rectangle(-w / 2 + 8, -h + 8, w - 16, h - 16); ctx.fill()
        src(ctx, "#1B1C22", a); ctx.rectangle(-8, 0, 16, 26); ctx.fill(); ctx.rectangle(-40, 22, 80, 8); ctx.fill()
        if it.get("text"):
            draw_text(ctx, it["text"], 0, -h / 2, it.get("text_size", 20), it.get("text_color", "#7CF2B0"), it.get("font", "heavy"), alpha=a)
    elif typ == "scoreboard":
        vals = str(it.get("text", "21:0")).split(":")
        w = 120
        _rounded_rect(ctx, -w * len(vals) / 2 - 30, -95, w * len(vals) + 60, 190, 12); src(ctx, "#3A2620", a); ctx.fill()
        for k, v in enumerate(vals):
            cx = -w * len(vals) / 2 + w * k + w / 2
            _rounded_rect(ctx, cx - 50, -75, 100, 150, 8); src(ctx, "#F1E8D2", a); ctx.fill()
            src(ctx, "#3A2620", 0.25 * a); ctx.rectangle(cx - 50, -1, 100, 3); ctx.fill()
            draw_text(ctx, v, cx, 0, 92, "#1A1414", "heavy", alpha=a)
        for k in range(len(vals) - 1):
            cx = -w * len(vals) / 2 + w * (k + 1)
            src(ctx, "#F1E8D2", a); ctx.arc(cx, -22, 7, 0, 2 * math.pi); ctx.fill(); ctx.arc(cx, 22, 7, 0, 2 * math.pi); ctx.fill()
    elif typ == "gauge":
        R = it.get("r", 150); vmin, vmax = it.get("min", 40), it.get("max", 200)
        v = it.get("value", 100)
        ctx.arc(0, 0, R + 22, math.pi, 2 * math.pi); ctx.close_path(); src(ctx, "#F3EEE4", a); ctx.fill()
        ctx.set_line_width(R * 0.12)
        for (c0, c1, colr) in ((0, 0.5, "#4CAF6A"), (0.5, 0.78, "#F2C94C"), (0.78, 1.0, "#E0443A")):
            ctx.arc(0, 0, R * 0.92, math.pi + math.pi * c0, math.pi + math.pi * c1); src(ctx, colr, a); ctx.stroke()
        frac = (v - vmin) / (vmax - vmin)
        jitter = math.sin(t * 40) * 0.01 if frac > 1 else 0
        ang = math.pi + math.pi * min(frac, 1.06) + jitter
        ctx.set_line_width(7); src(ctx, "#1A1A1A", a)
        ctx.move_to(0, 0); ctx.line_to(math.cos(ang) * R * 0.85, math.sin(ang) * R * 0.85); ctx.stroke()
        ctx.arc(0, 0, 14, 0, 2 * math.pi); ctx.fill()
        draw_text(ctx, it.get("label", "IQ"), 0, -R * 0.38, R * 0.22, "#1A1A1A", "heavy", alpha=a)
    elif typ == "goal":
        w, h = it.get("w", 520), it.get("h", 220)
        src(ctx, "#FFFFFF", 0.25 * a); ctx.set_line_width(1.5)
        for k in range(0, int(w) + 1, 26):
            ctx.move_to(-w / 2 + k, -h); ctx.line_to(-w / 2 + k + 10, 0); ctx.stroke()
        for k in range(0, int(h) + 1, 26):
            ctx.move_to(-w / 2, -h + k); ctx.line_to(w / 2, -h + k); ctx.stroke()
        src(ctx, "#F4F4F4", a); ctx.set_line_width(10)
        ctx.move_to(-w / 2, 0); ctx.line_to(-w / 2, -h); ctx.line_to(w / 2, -h); ctx.line_to(w / 2, 0); ctx.stroke()
    elif typ == "glow":
        r = it.get("r", 120)
        g = cairo.RadialGradient(0, 0, 0, 0, 0, r)
        g.add_color_stop_rgba(0, *rgb(col or "#FFD58A"), it.get("strength", 0.7) * a)
        g.add_color_stop_rgba(1, *rgb(col or "#FFD58A"), 0)
        ctx.set_source(g); ctx.arc(0, 0, r, 0, 2 * math.pi); ctx.fill()
    elif typ == "sparkle":
        r = it.get("r", 26) * (0.8 + 0.2 * math.sin(t * 6))
        src(ctx, col or "#FFFFFF", a)
        ctx.move_to(0, -r); ctx.curve_to(0, -r * 0.2, r * 0.2, 0, r, 0); ctx.curve_to(r * 0.2, 0, 0, r * 0.2, 0, r)
        ctx.curve_to(0, r * 0.2, -r * 0.2, 0, -r, 0); ctx.curve_to(-r * 0.2, 0, 0, -r * 0.2, 0, -r); ctx.fill()
    elif typ == "box":
        w, h = it.get("w", 80), it.get("h", 70)
        src(ctx, col or "#B98A57", a); ctx.rectangle(-w / 2, -h, w, h); ctx.fill()
        src(ctx, shade(col or "#B98A57", -0.2), a); ctx.rectangle(-6, -h, 12, h); ctx.fill()
    elif typ == "plant":
        src(ctx, col or "#A8553A", a); ctx.move_to(-22, -40); ctx.line_to(22, -40); ctx.line_to(16, 0); ctx.line_to(-16, 0); ctx.fill()
        src(ctx, "#4F8A5B", a)
        for k in range(5):
            ang = math.radians(-150 + k * 30)
            ctx.save(); ctx.translate(math.cos(ang) * 22, -40 + math.sin(ang) * 28); ctx.rotate(ang + math.pi / 2)
            ctx.scale(0.45, 1); ctx.arc(0, 0, 22, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    elif typ == "label":  # world-space small caps label
        draw_text(ctx, it["text"], 0, 0, it.get("size", 34), col or "#FFFFFF", it.get("font", "heavy"),
                  alpha=a, tracking=it.get("tracking", 0.06), stroke=it.get("stroke", 0), shadow=it.get("shadow", 2))
    elif typ == "rect":
        _rounded_rect(ctx, -it.get("w", 100) / 2, -it.get("h", 100), it.get("w", 100), it.get("h", 100), it.get("radius", 0))
        src(ctx, col or "#888", a); ctx.fill()
    elif typ == "circle":
        ctx.arc(0, 0, it.get("r", 40), 0, 2 * math.pi); src(ctx, col or "#888", a); ctx.fill()
    elif typ == "poly":
        pts = it["points"]; ctx.move_to(*pts[0])
        for q in pts[1:]:
            ctx.line_to(*q)
        ctx.close_path(); src(ctx, col or "#888", a); ctx.fill()
    elif typ == "line":
        pts = it["points"]
        _stroke_line(ctx, pts, it.get("width", 4), col or "#FFFFFF", a)
    elif typ == "bullet":
        src(ctx, col or "#C9A24A", a); _rounded_rect(ctx, -14, -5, 28, 10, 5); ctx.fill()
        if it.get("trail", True):
            for k in range(1, 6):
                ctx.arc(-14 - k * 16, 0, 9 + k * 2, 0, 2 * math.pi)
                ctx.set_line_width(1.6); src(ctx, "#FFFFFF", 0.35 * a / k); ctx.stroke()
    ctx.restore()

# ------------------------------------------------------------- backgrounds

PALETTES = {
    "teal":   dict(sky=["#123E4C", "#F28C6E"], sun="#FFD9A8", far="#3F7480", mid="#1D4552", ground="#163640", win="#FFE3A3"),
    "mint":   dict(sky=["#3FA6A0", "#E9F5E4"], sun="#FFFBEA", far="#8CC5BC", mid="#4E8F8C", ground="#D7C59A", win="#FFFFFF"),
    "coral":  dict(sky=["#5B3A63", "#FF9E7A"], sun="#FFE0B8", far="#9E6A7A", mid="#5A3A55", ground="#3A2638", win="#FFE6A8"),
    "midnight": dict(sky=["#0B1F2E", "#1E4A5A"], sun="#DFF6FF", far="#1F4450", mid="#10303A", ground="#0A1C24", win="#9FF2E0"),
    "dusk":   dict(sky=["#3B2C4F", "#E8A87C"], sun="#FFD9A0", far="#9A7380", mid="#4E3A4C", ground="#2B2130", win="#FFCF8A"),
    "night":  dict(sky=["#0D1130", "#3B2B5E"], sun="#E9E4FF", far="#2C2850", mid="#191633", ground="#110E22", win="#F7C873"),
    "day":    dict(sky=["#78B3C7", "#E3EEE6"], sun="#FFF7DA", far="#A5BDBD", mid="#6F8C90", ground="#C9B48F", win="#EAF2F2"),
    "golden": dict(sky=["#B9705A", "#F6CB8E"], sun="#FFE7B0", far="#B08168", mid="#6E4A44", ground="#3A2A28", win="#FFE0A0"),
    "storm":  dict(sky=["#151821", "#3A3F55"], sun="#AFC3FF", far="#2B2F40", mid="#171A24", ground="#0E1016", win="#8FA8FF"),
}
ROOMS = {
    "sand":  dict(wall="#E9D7BC", wall2="#D8C1A0", floor="#A7845F", trim="#B9976F", light="#FFF4D8"),
    "teal":  dict(wall="#2F6F73", wall2="#275E61", floor="#3A2E2A", trim="#22504F", light="#FFE6B8"),
    "blush": dict(wall="#F1C9BE", wall2="#E3B2A5", floor="#8E6A5A", trim="#C99686", light="#FFF2E0"),
    "warm":  dict(wall="#8A5A4E", wall2="#6E463D", floor="#4A302B", trim="#5A3A33", light="#FFD9A0"),
    "beige": dict(wall="#CDB89A", wall2="#B39E82", floor="#8E7660", trim="#9C8670", light="#FFF1CF"),
    "cool":  dict(wall="#3E4A5C", wall2="#323C4B", floor="#262C38", trim="#2B3341", light="#CFE2FF"),
    "dark":  dict(wall="#2A2530", wall2="#221E27", floor="#17141B", trim="#1E1A22", light="#FFCF8A"),
    "green": dict(wall="#5E7A6B", wall2="#4D6658", floor="#3B302A", trim="#3E5246", light="#FFE7B5"),
}


def _grad_v(ctx, x, y, w, h, c0, c1, a=1.0):
    g = cairo.LinearGradient(0, y, 0, y + h)
    g.add_color_stop_rgba(0, *rgb(c0), a); g.add_color_stop_rgba(1, *rgb(c1), a)
    ctx.set_source(g); ctx.rectangle(x, y, w, h); ctx.fill()


def _glow(ctx, x, y, r, c, s=0.6):
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, *rgb(c), s); g.add_color_stop_rgba(1, *rgb(c), 0)
    ctx.set_source(g); ctx.arc(x, y, r, 0, 2 * math.pi); ctx.fill()


def _skyline(ctx, rnd, horizon, pal, layers=2, x0=0, x1=None, scale=1.0):
    x1 = DW if x1 is None else x1
    for li in range(layers):
        far = li == 0 and layers > 1
        c = pal["far"] if far else pal["mid"]
        x = x0 - rnd.uniform(0, 60)
        while x < x1:
            w = rnd.uniform(50, 140) * scale
            h = rnd.uniform(120, 330 if far else 260) * scale * (0.8 if far else 1.0)
            if not far:
                h *= 0.75
            top = horizon - h
            src(ctx, c); ctx.rectangle(x, top, w, horizon - top + 2); ctx.fill()
            r = rnd.random()
            if r < 0.12:
                ctx.arc(x + w / 2, top, w * 0.32, math.pi, 2 * math.pi); ctx.fill()
                ctx.rectangle(x + w / 2 - 3, top - w * 0.32 - 40 * scale, 6, 40 * scale); ctx.fill()
            elif r < 0.22:
                ctx.rectangle(x + w * 0.4, top - 70 * scale, w * 0.2, 70 * scale); ctx.fill()
            if not far or rnd.random() < 0.5:
                wc = pal["win"]
                for wy in np.arange(top + 14 * scale, horizon - 10, 22 * scale):
                    for wx in np.arange(x + 10 * scale, x + w - 12 * scale, 18 * scale):
                        if rnd.random() < (0.22 if not far else 0.08):
                            src(ctx, wc, rnd.uniform(0.35, 0.9) * (0.6 if far else 1.0))
                            ctx.rectangle(wx, wy, 7 * scale, 9 * scale); ctx.fill()
            x += w + rnd.uniform(-10, 20)


def draw_background(ctx, spec, W=None, H=None):
    """Static background (drawn once per scene, in design space)."""
    W = DW if W is None else W
    H = DH if H is None else H
    kind = spec.get("type", "skyline")
    rnd = random.Random(spec.get("seed", 7))
    pal = dict(PALETTES.get(spec.get("palette", "teal"), PALETTES["teal"]))
    pal.update(spec.get("colors", {}))
    if kind in ("skyline", "street", "rooftop"):
        _grad_v(ctx, 0, 0, W, H, *pal["sky"])
        sx, sy = spec.get("sun", [W * 0.55, H * 0.55])
        if spec.get("palette") in ("night", "storm", "midnight"):
            for _ in range(160):
                src(ctx, "#FFFFFF", rnd.uniform(0.2, 0.8)); ctx.arc(rnd.uniform(0, W), rnd.uniform(0, H * 0.6), rnd.uniform(0.6, 2.0), 0, 2 * math.pi); ctx.fill()
            if spec.get("palette") in ("night", "midnight"):
                _glow(ctx, W * 0.8, H * 0.18, 160, pal["sun"], 0.35)
                src(ctx, pal["sun"]); ctx.arc(W * 0.8, H * 0.18, 38, 0, 2 * math.pi); ctx.fill()
        else:
            _glow(ctx, sx, sy, 900, pal["sun"], 0.55)
            if spec.get("rays", True):
                ctx.save(); ctx.translate(sx, sy)
                for k in range(14):
                    ctx.rotate(2 * math.pi / 14 + rnd.uniform(-0.05, 0.05))
                    src(ctx, pal["sun"], 0.07)
                    ctx.move_to(0, 0); ctx.line_to(1400, -50); ctx.line_to(1400, 50); ctx.close_path(); ctx.fill()
                ctx.restore()
            for _ in range(4):  # soft clouds
                cy = rnd.uniform(H * 0.12, H * 0.4); cx = rnd.uniform(0, W)
                ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.12)
                ctx.arc(0, 0, rnd.uniform(160, 320), 0, 2 * math.pi); ctx.restore()
                src(ctx, shade(pal["sky"][0], 0.25), 0.35); ctx.fill()
        horizon = spec.get("horizon", H * (0.80 if W >= H else 0.60))
        _skyline(ctx, rnd, horizon, pal, layers=2)
        src(ctx, pal["ground"]); ctx.rectangle(0, horizon, W, H - horizon); ctx.fill()
        if kind == "street":
            src(ctx, "#2A2A30"); ctx.rectangle(0, horizon + 40, W, H - horizon - 40); ctx.fill()
            src(ctx, "#E8D9A8", 0.7)
            for k in range(0, W, 160):
                ctx.rectangle(k, horizon + 120, 80, 8); ctx.fill()
            for lx in range(120, W, 520):
                src(ctx, "#1A1A1E"); ctx.rectangle(lx, horizon - 260, 8, 300); ctx.fill()
                ctx.rectangle(lx, horizon - 262, 46, 8); ctx.fill()
                _glow(ctx, lx + 40, horizon - 250, 140, "#FFD58A", 0.5)
        if kind == "rooftop":
            src(ctx, "#2B2228"); ctx.rectangle(0, horizon - 10, W, H); ctx.fill()
            src(ctx, "#3C3036"); ctx.rectangle(0, horizon - 10, W, 14); ctx.fill()
    elif kind in ("room", "kitchen", "classroom", "bedroom", "office", "basement", "living"):
        rp = dict(ROOMS.get(spec.get("room_palette", "sand" if kind != "basement" else "dark"), ROOMS["sand"]))
        rp.update(spec.get("colors", {}))
        floor_y = spec.get("floor", H * (0.80 if W >= H else 0.62))
        _grad_v(ctx, 0, 0, W, floor_y, shade(rp["wall"], -0.15), rp["wall"])
        src(ctx, rp["wall2"]); ctx.rectangle(0, floor_y - 150, W, 150); ctx.fill()
        src(ctx, rp["trim"]); ctx.rectangle(0, floor_y - 156, W, 8); ctx.fill()
        _grad_v(ctx, 0, floor_y, W, H - floor_y, rp["floor"], shade(rp["floor"], -0.35))
        # windows
        nwin = spec.get("windows", 2 if kind != "basement" else 0)
        x_lo = W * 0.48 if kind == "kitchen" else 0
        for k in range(nwin):
            wx = x_lo + (W - x_lo) * (k + 1) / (nwin + 1) - 130
            if kind == "classroom":
                wx = [W * 0.05, W * 0.81, W * 0.2, W * 0.66][k % 4]
            wy = H * 0.18
            ww, wh = 260, 300
            src(ctx, rp["trim"]); ctx.rectangle(wx - 12, wy - 12, ww + 24, wh + 24); ctx.fill()
            ctx.save(); ctx.rectangle(wx, wy, ww, wh); ctx.clip()
            _grad_v(ctx, wx, wy, ww, wh, *pal["sky"])
            _glow(ctx, wx + ww * 0.5, wy + wh * 0.8, 260, pal["sun"], 0.5)
            ctx.translate(0, 0)
            _skyline(ctx, rnd, wy + wh, pal, layers=1, x0=wx, x1=wx + ww, scale=0.35)
            ctx.restore()
            src(ctx, rp["trim"]); ctx.rectangle(wx + ww / 2 - 5, wy, 10, wh); ctx.fill(); ctx.rectangle(wx, wy + wh / 2 - 5, ww, 10); ctx.fill()
        if kind == "kitchen":
            src(ctx, "#E9E4DA", 0.9); ctx.rectangle(0, floor_y - 330, W * 0.45, 170); ctx.fill()
            src(ctx, "#C9C2B6", 0.8); ctx.set_line_width(2)
            for gx in range(0, int(W * 0.45), 36):
                ctx.move_to(gx, floor_y - 330); ctx.line_to(gx, floor_y - 160); ctx.stroke()
            for gy in range(int(floor_y - 330), int(floor_y - 160), 36):
                ctx.move_to(0, gy); ctx.line_to(W * 0.45, gy); ctx.stroke()
            cab = spec.get("cabinet", "#5C6E62")
            src(ctx, cab); ctx.rectangle(0, floor_y - 160, W * 0.45, 160); ctx.fill()
            ctx.rectangle(0, floor_y - 560, W * 0.45, 150); ctx.fill()
            src(ctx, shade(cab, -0.25)); ctx.set_line_width(3)
            for cx_ in range(0, int(W * 0.45), 145):
                ctx.rectangle(cx_ + 8, floor_y - 150, 129, 140); ctx.rectangle(cx_ + 8, floor_y - 552, 129, 134); ctx.stroke()
            src(ctx, "#C8C0B0"); ctx.rectangle(0, floor_y - 172, W * 0.45, 14); ctx.fill()
        elif kind == "classroom":
            src(ctx, "#20324A"); ctx.rectangle(W * 0.3, H * 0.2, W * 0.4, 260); ctx.fill()
            src(ctx, "#6B4A3A"); ctx.rectangle(W * 0.3 - 10, H * 0.2 + 255, W * 0.4 + 20, 12); ctx.fill()
            for dx in range(140, W, 380):
                src(ctx, "#6B4A3A", 0.9); ctx.rectangle(dx, floor_y - 95, 200, 14); ctx.fill()
                ctx.rectangle(dx + 10, floor_y - 95, 10, 95); ctx.fill(); ctx.rectangle(dx + 180, floor_y - 95, 10, 95); ctx.fill()
        elif kind == "bedroom":
            src(ctx, "#4E5E7A"); ctx.rectangle(W * 0.62, floor_y - 120, 520, 120); ctx.fill()
            src(ctx, "#E8E2D6"); ctx.rectangle(W * 0.62, floor_y - 140, 140, 30); ctx.fill()
            for k in range(3):
                src(ctx, ["#D9A14A", "#6FB6E8", "#C9574A"][k], 0.8); ctx.rectangle(140 + k * 130, H * 0.25, 90, 120); ctx.fill()
        elif kind == "office":
            for dx in range(100, W, 460):
                src(ctx, "#5A4A40"); ctx.rectangle(dx, floor_y - 110, 280, 14); ctx.fill()
                src(ctx, "#1B1C22"); ctx.rectangle(dx + 90, floor_y - 210, 110, 80); ctx.fill()
                src(ctx, "#6FB6E8", 0.6); ctx.rectangle(dx + 96, floor_y - 204, 98, 66); ctx.fill()
        elif kind == "basement":
            src(ctx, "#3A3A42"); ctx.set_line_width(14)
            ctx.move_to(0, 120); ctx.line_to(W, 120); ctx.stroke(); ctx.move_to(0, 160); ctx.line_to(W, 160); ctx.stroke()
            for dx in range(200, W - 200, 70):
                for dy in (floor_y - 200, floor_y - 260):
                    src(ctx, "#1A1A20"); ctx.rectangle(dx, dy, 34, 56); ctx.fill()
                    src(ctx, "#7AD0FF", rnd.uniform(0.3, 0.8)); ctx.rectangle(dx + 4, dy + 5, 26, 44); ctx.fill()
        elif kind == "living":
            src(ctx, "#7A4E44"); _rounded_rect(ctx, W * 0.55, floor_y - 160, 560, 160, 30); ctx.fill()
            src(ctx, "#1B1C22"); ctx.rectangle(W * 0.12, floor_y - 330, 380, 210); ctx.fill()
        if spec.get("lamp", True):
            lx = spec.get("lamp_x", W * 0.5)
            src(ctx, "#1E1A1A"); ctx.rectangle(lx - 2, 0, 4, 120); ctx.fill()
            ctx.move_to(lx - 60, 150); ctx.line_to(lx + 60, 150); ctx.line_to(lx + 25, 112); ctx.line_to(lx - 25, 112); ctx.close_path()
            src(ctx, rp["light"]); ctx.fill()
            src(ctx, rp["light"], 0.08)
            ctx.move_to(lx - 60, 150); ctx.line_to(lx + 60, 150); ctx.line_to(lx + 420, floor_y); ctx.line_to(lx - 420, floor_y); ctx.close_path(); ctx.fill()
            _glow(ctx, lx, 160, 380, rp["light"], 0.45)
    elif kind == "stadium":
        _grad_v(ctx, 0, 0, W, H, "#0B0E1E", "#263052")
        for lx in (W * 0.12, W * 0.88):
            src(ctx, "#0A0C14"); ctx.rectangle(lx - 6, 60, 12, 380); ctx.fill()
            src(ctx, "#F4F6FF"); ctx.rectangle(lx - 60, 60, 120, 40); ctx.fill()
            _glow(ctx, lx, 80, 520, "#DDE6FF", 0.45)
        top, bot = H * 0.38, H * 0.62
        _grad_v(ctx, 0, top, W, bot - top, "#151A2C", "#20263C")
        for _ in range(2600):
            src(ctx, rnd.choice(["#E0443A", "#F2C94C", "#FFFFFF", "#4C7DD9", "#2A2F45", "#2A2F45"]), rnd.uniform(0.35, 0.8))
            ctx.arc(rnd.uniform(0, W), rnd.uniform(top + 6, bot - 6), rnd.uniform(2, 3.6), 0, 2 * math.pi); ctx.fill()
        src(ctx, "#1A1E2E"); ctx.rectangle(0, bot, W, 24); ctx.fill()
        for k in range(10):
            src(ctx, "#3E8A4E" if k % 2 == 0 else "#367C46"); ctx.rectangle(0, bot + 24 + k * (H - bot) / 10, W, (H - bot) / 10 + 1); ctx.fill()
    elif kind == "space":
        _grad_v(ctx, 0, 0, W, H, "#05060F", "#1B1438")
        for _ in range(400):
            src(ctx, "#FFFFFF", rnd.uniform(0.2, 0.9)); ctx.arc(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(0.5, 2.2), 0, 2 * math.pi); ctx.fill()
        px, py, pr = spec.get("planet", [W * 0.75, H * 0.35, 180])
        _glow(ctx, px, py, pr * 1.8, "#8C7BFF", 0.25)
        g = cairo.LinearGradient(px - pr, py - pr, px + pr, py + pr)
        g.add_color_stop_rgb(0, *rgb("#C9B6FF")); g.add_color_stop_rgb(1, *rgb("#3B2A7A"))
        ctx.set_source(g); ctx.arc(px, py, pr, 0, 2 * math.pi); ctx.fill()
    elif kind == "void":
        c = spec.get("color", "#1F4652")
        g = cairo.RadialGradient(W / 2, H * 0.55, 50, W / 2, H * 0.55, W * 0.7)
        g.add_color_stop_rgb(0, *rgb(c)); g.add_color_stop_rgb(1, *rgb(shade(c, -0.85)))
        ctx.set_source(g); ctx.rectangle(0, 0, W, H); ctx.fill()
        if spec.get("spot", True):
            ctx.save(); ctx.translate(W / 2, H * 0.82); ctx.scale(1, 0.16)
            _glow(ctx, 0, 0, 420, spec.get("spot_color", "#FFE1B0"), 0.35); ctx.restore()
    elif kind == "flat":
        _grad_v(ctx, 0, 0, W, H, *spec.get("colors_v", ["#2A2238", "#120E18"]))
    elif kind == "image":
        img = Image.open(spec["path"]).convert("RGBA").resize((W, H))
        a = np.asarray(img)
        bgra = np.concatenate([a[..., 2::-1], a[..., 3:4]], axis=2)
        ctx.set_source_surface(np_to_surface(bgra), 0, 0); ctx.paint()
