#!/usr/bin/env python3
"""Render a what-if stickman film from a storyboard JSON.

usage:
  render.py storyboard.json --out OUT                 # full film -> OUT/video.mp4
  render.py storyboard.json --out OUT --scale 0.5     # quick 960x540 draft
  render.py storyboard.json --out OUT --stills s03@2.5,s05@L2   # PNG checks only
  render.py storyboard.json --out OUT --only s03,s04  # re-render some scenes, rejoin
  render.py storyboard.json --out OUT --timeline      # just print timings/chapters

See ../references/storyboard-format.md for the JSON format.
"""
import argparse, json, math, os, re, shutil, subprocess, sys
from concurrent.futures import ProcessPoolExecutor

import cairocffi as cairo
import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ifv_draw as D  # noqa: E402

WPS = 2.45  # narration words per second used when there is no audio yet

# ------------------------------------------------------------ media helpers

def probe_duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "default=nw=1:nk=1", path], capture_output=True, text=True)
    try:
        return float(out.stdout.strip())
    except ValueError:
        raise SystemExit(f"cannot read duration of {path}")


def estimate_duration(text):
    words = len(re.findall(r"[\w'’]+", text))
    pauses = text.count("...") + text.count("…")
    return max(0.8, words / WPS + 0.35 * pauses + 0.25)

# ---------------------------------------------------------------- timeline

def build_timeline(sb, base_dir):
    """Resolve line timings and scene durations. Returns list of scene dicts."""
    scenes = []
    clock = 0.0
    for i, sc in enumerate(sb["scenes"]):
        sc = dict(sc)
        sc.setdefault("id", f"s{i + 1:02d}")
        t = float(sc.get("lead", 0.35))
        lines = []
        for j, ln in enumerate(sc.get("lines", [])):
            ln = dict(ln)
            audio = ln.get("audio")
            if audio and not os.path.isabs(audio):
                audio = os.path.join(base_dir, audio)
            if audio and os.path.exists(audio):
                ln["_audio"] = audio
                dur = probe_duration(audio)
            else:
                ln["_audio"] = None
                dur = estimate_duration(ln.get("text", ""))
            if "at" in ln:
                t = resolve_t(ln["at"], lines, None)
            ln["_t0"], ln["_t1"] = t, t + dur
            lines.append(ln)
            t = ln["_t1"] + float(ln.get("gap", 0.22)) + float(ln.get("pause_after", 0))
        end = (lines[-1]["_t1"] if lines else 0) + float(sc.get("tail", 0.45))
        sc["_dur"] = max(float(sc.get("duration", 0)), end, 0.5)
        sc["_lines"] = lines
        sc["_start"] = clock
        clock += sc["_dur"]
        scenes.append(sc)
    return scenes


_T = re.compile(r"^\s*(L(\d+)(e)?|end|start)?\s*([+-]\s*[\d.]+)?\s*$")


def resolve_t(v, lines, dur):
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(v)
    except ValueError:
        pass
    m = _T.match(str(v))
    if not m:
        raise SystemExit(f"bad time expression: {v!r} (use 2.5, 'L2', 'L2e', 'L2+0.4', 'end-1')")
    base = 0.0
    if m.group(1):
        if m.group(1) == "end":
            base = dur or 0.0
        elif m.group(1) == "start":
            base = 0.0
        else:
            k = int(m.group(2))
            if k >= len(lines):
                raise SystemExit(f"time {v!r} refers to line {k}, but the scene has {len(lines)} lines (L0 is the first)")
            base = lines[k]["_t1" if m.group(3) else "_t0"]
    off = float(m.group(4).replace(" ", "")) if m.group(4) else 0.0
    return base + off

# ------------------------------------------------------------ evaluation

PROPS = ("x", "y", "scale", "rot", "alpha", "value", "open", "r", "facing")
PROP_DEFAULTS = {"x": 960, "y": 540, "scale": 1.0, "rot": 0.0, "alpha": 1.0, "value": 0.0, "open": 0.0, "r": 20, "facing": 1}


def compile_item(it, cast, sc):
    lines, dur = sc["_lines"], sc["_dur"]
    if "cast" in it:
        base = dict(cast.get(it["cast"], {}))
        base.update(it)
        base.setdefault("id", it["cast"])
        it = base
    it = dict(it)
    R = lambda v: resolve_t(v, lines, dur)
    anims = []
    for a in it.get("anim", []):
        t = a.get("t", [0, 0.5])
        t0, t1 = (R(t[0]), R(t[1])) if isinstance(t, list) else (R(t), R(t) + 0.5)
        anims.append(dict(p=a["p"], t0=t0, t1=max(t1, t0 + 1e-3), to=a["to"], frm=a.get("from"), ease=a.get("ease", "inOut")))
    it["_anims"] = sorted(anims, key=lambda a: a["t0"])
    for key in ("pose", "expr"):
        v = it.get(key)
        if v is None:
            v = "stand" if key == "pose" else "neutral"
        if isinstance(v, (str, dict)):
            v = [[0, v]]
        it["_" + key] = [[R(k[0]), k[1], (k[2] if len(k) > 2 else 0.3)] for k in v]
    for key in ("walk", "run", "talk", "wave_t"):
        it["_" + key] = [[R(a), R(b)] for a, b in it.get(key, [])]
    # auto lip-flap from lines spoken by this item
    for ln in lines:
        if ln.get("who") and ln["who"] == it.get("id"):
            it["_talk"].append([ln["_t0"], ln["_t1"]])
    show = it.get("show")
    it["_show"] = [R(show[0]), R(show[1])] if show else None
    return it


def prop_at(it, p, t, default):
    v = it.get(p, default)
    if v is None:
        v = PROP_DEFAULTS.get(p, 0.0)
    for a in it["_anims"]:
        if a["p"] != p:
            continue
        if t < a["t0"]:
            break
        start = a["frm"] if a["frm"] is not None else v
        if t >= a["t1"]:
            v = a["to"]
        else:
            return D.lerp(start, a["to"], D.ease(a["ease"], (t - a["t0"]) / (a["t1"] - a["t0"])))
    return v


def keyed(keys, t):
    cur = keys[0]
    prev = None
    for k in keys:
        if k[0] <= t:
            prev, cur = cur, k
        else:
            break
    return prev, cur


def in_ranges(ranges, t):
    for a, b in ranges:
        if a <= t <= b:
            return t - a
    return None


def eval_char(it, t):
    prev, cur = keyed(it["_pose"], t)
    pose = D.pose_dict(cur[1])
    if prev is not None and prev is not cur and cur[2] > 0:
        k = (t - cur[0]) / cur[2]
        if k < 1:
            pose = D.blend_pose(D.pose_dict(prev[1]), pose, D.ease("inOut", k))
    w = in_ranges(it["_walk"], t)
    r = in_ranges(it["_run"], t)
    if r is not None:
        pose = D.gait(pose, r * 2.6, 1.0, run=True)
    elif w is not None:
        pose = D.gait(pose, w * 1.7, 1.0)
    _, e = keyed(it["_expr"], t)
    talk = 0.0
    tk = in_ranges(it["_talk"], t)
    if tk is not None:
        talk = 0.25 + 0.75 * abs(math.sin(tk * 13.0)) * (0.6 + 0.4 * math.sin(tk * 3.1))
    seed = (sum(map(ord, str(it.get("id", "x")))) % 97) / 97 * 3.0
    blink = ((t + seed) % 3.6) < 0.11
    return pose, e[1], talk, blink


def eval_camera(cam, sc, t):
    lines, dur = sc["_lines"], sc["_dur"]

    def track(keys, default):
        if not keys:
            return default
        ks = [[resolve_t(k[0], lines, dur), k[1], (k[2] if len(k) > 2 else "inOut")] for k in keys]
        if t <= ks[0][0]:
            return ks[0][1]
        for a, b in zip(ks, ks[1:]):
            if a[0] <= t < b[0]:
                return D.lerp(a[1], b[1], D.ease(b[2], (t - a[0]) / (b[0] - a[0])))
        return ks[-1][1]
    z = max(1.0, float(track(cam.get("zoom"), 1.0)))
    c = track(cam.get("center"), [D.DW / 2, D.DH / 2])
    sx = sy = 0.0
    for sh in cam.get("shake", []):
        a, b = resolve_t(sh[0], lines, dur), resolve_t(sh[1], lines, dur)
        if a <= t <= b:
            amp = sh[2] if len(sh) > 2 else 10
            fall = 1 - (t - a) / max(1e-3, b - a)
            sx += math.sin(t * 61) * amp * fall
            sy += math.cos(t * 47) * amp * fall
    if sx or sy:
        z = max(z, 1.02)
    hw, hh = D.DW / 2 / z, D.DH / 2 / z
    cx = min(max(c[0] + sx, hw), D.DW - hw)
    cy = min(max(c[1] + sy, hh), D.DH - hh)
    return z, cx, cy

# ----------------------------------------------------------------- frames

class SceneRenderer:
    def __init__(self, sb, sc, W, H):
        self.sb, self.sc, self.W, self.H = sb, sc, W, H
        self.k = W / D.DW
        cast = sb.get("cast", {})
        self.items = [compile_item(it, cast, sc) for it in sc.get("items", [])]
        self.hud = [compile_item(it, {}, sc) for it in sc.get("hud", [])]
        self.rim = sc.get("rim", sb.get("rim"))
        self.rim_side = sc.get("rim_side", sb.get("rim_side", -1))
        self.bg = self._make_bg()
        self.vig = self._make_vignette(sc.get("fx", {}).get("vignette", sb.get("vignette", 0.32)))
        lb = sc.get("letterbox", sb.get("letterbox", False))
        self.bar = 0 if not lb else max(0, int(round((H - W / float(lb)) / 2)))
        fx = sc.get("fx", {})
        self.fx = fx
        R = lambda v: resolve_t(v, sc["_lines"], sc["_dur"])
        self.rings = [[R(r[0]), R(r[1])] + list(r[2:]) for r in fx.get("rings", [])]
        self.speed = [[R(r[0]), R(r[1])] + list(r[2:]) for r in fx.get("speed", [])]
        self.flashes = [R(v) for v in fx.get("flash", [])]
        rng = np.random.default_rng(sc.get("bg", {}).get("seed", 3))
        self.motes = rng.random((70, 4)) if fx.get("motes", sb.get("motes", False)) else None
        cap = sc.get("captions", sb.get("captions", sb.get("format") == "short"))
        self.caps = (cap if isinstance(cap, dict) else {}) if cap else None

    def _make_bg(self):
        surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, self.W, self.H)
        ctx = cairo.Context(surf)
        ctx.scale(self.k, self.k)
        D.draw_background(ctx, self.sc.get("bg", {"type": "skyline"}))
        dof = self.sc.get("dof", self.sb.get("dof", 2.5))
        if dof:
            a = D.surface_to_np(surf)
            small = cv2.resize(a, (self.W // 4, self.H // 4), interpolation=cv2.INTER_AREA)
            s = max(0.6, dof * self.k / 4)
            small = cv2.GaussianBlur(small, (0, 0), s)
            a = cv2.resize(small, (self.W, self.H), interpolation=cv2.INTER_LINEAR)
            return D.np_to_surface(a)
        return surf

    def _make_vignette(self, strength):
        if not strength:
            return None
        surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, self.W, self.H)
        ctx = cairo.Context(surf)
        g = cairo.RadialGradient(self.W / 2, self.H / 2, min(self.W, self.H) * 0.35, self.W / 2, self.H / 2, math.hypot(self.W, self.H) * 0.56)
        g.add_color_stop_rgba(0, 0, 0, 0, 0)
        g.add_color_stop_rgba(1, 0, 0, 0, strength)
        ctx.set_source(g); ctx.paint()
        return surf

    def frame(self, t, surf=None):
        W, H, k, sc = self.W, self.H, self.k, self.sc
        surf = surf or cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
        ctx = cairo.Context(surf)
        ctx.set_source_rgb(0, 0, 0); ctx.paint()
        ctx.scale(k, k)
        z, cx, cy = eval_camera(sc.get("camera", {}), sc, t)
        ctx.save()
        ctx.translate(D.DW / 2, D.DH / 2); ctx.scale(z, z); ctx.translate(-cx, -cy)
        ctx.save(); ctx.scale(1 / k, 1 / k); ctx.set_source_surface(self.bg, 0, 0)
        ctx.get_source().set_filter(cairo.FILTER_BILINEAR); ctx.paint(); ctx.restore()
        tint = self.fx.get("tint")
        for it in sorted(self.items, key=lambda i: i.get("z", 10 if "cast" in i or i.get("type") == "char" else 5)):
            self._draw_item(ctx, it, t)
        ctx.restore()
        if tint:
            D.src(ctx, tint[0], tint[1]); ctx.rectangle(0, 0, D.DW, D.DH); ctx.fill()
        self._fx(ctx, t)
        for it in self.hud:
            self._draw_hud(ctx, it, t)
        if self.caps is not None:
            self._captions(ctx, t)
        ctx.identity_matrix()
        if self.vig is not None:
            ctx.set_source_surface(self.vig, 0, 0); ctx.paint()
        if self.bar:
            ctx.set_source_rgb(0, 0, 0)
            ctx.rectangle(0, 0, W, self.bar); ctx.rectangle(0, H - self.bar, W, self.bar); ctx.fill()
        fade = 0.0
        fi, fo = float(sc.get("fade_in", 0)), float(sc.get("fade_out", 0))
        if fi and t < fi:
            fade = 1 - t / fi
        if fo and t > sc["_dur"] - fo:
            fade = max(fade, (t - (sc["_dur"] - fo)) / fo)
        if fade > 0:
            ctx.set_source_rgba(0, 0, 0, min(1, fade)); ctx.paint()
        for ft in self.flashes:
            if ft <= t < ft + 0.35:
                ctx.set_source_rgba(1, 1, 1, 0.85 * (1 - (t - ft) / 0.35)); ctx.paint()
        surf.flush()
        return surf

    def _visible(self, it, t):
        a = prop_at(it, "alpha", t, it.get("alpha", 1.0))
        if it["_show"]:
            s0, s1 = it["_show"]
            if t < s0 or t > s1:
                return 0.0
            a *= min(1, (t - s0) / 0.2, (s1 - t) / 0.2 if s1 - t < 0.2 else 1)
        return a

    def _draw_item(self, ctx, it, t):
        a = self._visible(it, t)
        if a <= 0:
            return
        cur = {p: prop_at(it, p, t, it.get(p)) for p in PROPS if it.get(p) is not None or any(x["p"] == p for x in it["_anims"])}
        if it.get("type", "char") == "char" or "cast" in it:
            ch = dict(it); ch.update(cur); ch["alpha"] = a
            pose, expr, talk, blink = eval_char(it, t)
            ch["_expr"] = expr
            ch["_wave"] = (isinstance(keyed(it["_pose"], t)[1][1], str) and keyed(it["_pose"], t)[1][1] == "wave")
            rot = ch.get("rot", 0)
            if rot:
                ctx.save(); ctx.translate(ch["x"], ch["y"]); ctx.rotate(math.radians(rot)); ctx.translate(-ch["x"], -ch["y"])
            D.draw_character(ctx, ch, pose, t, talk=talk, blink=blink,
                             rim=it.get("rim", self.rim), rim_side=it.get("rim_side", self.rim_side))
            if rot:
                ctx.restore()
        else:
            pr = dict(it); pr.update(cur); pr["alpha"] = a
            D.draw_prop(ctx, pr, t)

    def _draw_hud(self, ctx, it, t):
        a = self._visible(it, t)
        if a <= 0:
            return
        typ = it.get("type", "label")
        x, y = prop_at(it, "x", t, it.get("x", D.DW / 2)), prop_at(it, "y", t, it.get("y", 140))
        pop = 1.0
        if it["_show"] and it.get("pop", typ in ("bigtext", "counter")):
            pop = 0.6 + 0.4 * D.ease("back", (t - it["_show"][0]) / 0.35)
        ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop)
        if typ == "label":  # signature: condensed caps in a coral pill
            size = it.get("size", 42)
            surf, w, h = D.text_surface(str(it["text"]).upper(), int(size), it.get("color", "#FFFFFF"), it.get("font", "condensed"),
                                        float(it.get("tracking", 0.04)))
            if it.get("pill", True):
                room = size * 0.3 if D._needs_shaping(str(it["text"])) else 0
                D._rounded_rect(ctx, -w / 2 + size * 0.05 - room, -h / 2 + size * 0.12, w - size * 0.1 + room * 2, h - size * 0.24, (h - size * 0.24) / 2)
                D.src(ctx, it.get("bg", D.ACCENT["coral"]), a); ctx.fill()
            ctx.set_source_surface(surf, -w / 2, -h / 2); ctx.paint_with_alpha(a)
        elif typ == "bigtext":  # signature: condensed, white + accent, ink outline, slight tilt
            lines = it["lines"]; cols = it.get("colors", ["#FFFFFF", D.ACCENT["sun"]])
            size = it.get("size", 130); yy = 0
            ctx.rotate(math.radians(it.get("tilt", -3)))
            for i, ln in enumerate(lines):
                D.draw_text(ctx, ln, 0, yy, size, cols[i % len(cols)], it.get("font", "condensed"), anchor=it.get("anchor", "center"),
                            alpha=a, stroke=int(size * 0.06), stroke_color=D.ACCENT["ink"], shadow=0)
                yy += size * 1.08
        elif typ == "counter":
            t0, t1 = it["_show"] if it["_show"] else (0, 1)
            run = it.get("roll", [t0, t0 + 1.5])
            r0, r1 = resolve_t(run[0], self.sc["_lines"], self.sc["_dur"]), resolve_t(run[1], self.sc["_lines"], self.sc["_dur"])
            v = it["from"] + (it["to"] - it["from"]) * D.ease("out", (t - r0) / max(1e-3, r1 - r0))
            dec = it.get("decimals", 0)
            txt = f"{it.get('prefix', '')}{v:,.{dec}f}{it.get('suffix', '')}"
            size = it.get("size", 170)
            D.draw_text(ctx, txt, 0, 0, size, it.get("color", D.ACCENT["sun"]), it.get("font", "condensed"),
                        alpha=a, stroke=int(size * 0.05), stroke_color=D.ACCENT["ink"])
            if it.get("label"):
                lsize = size * 0.24
                surf, w, h = D.text_surface(str(it["label"]).upper(), int(lsize), "#FFFFFF", "condensed", 0.08)
                ly = size * 0.78
                room = lsize * 0.3 if D._needs_shaping(str(it["label"])) else 0
                D._rounded_rect(ctx, -w / 2 - room, ly - h / 2 + lsize * 0.1, w + room * 2, h - lsize * 0.2, (h - lsize * 0.2) / 2)
                D.src(ctx, D.ACCENT["teal"], a); ctx.fill()
                ctx.set_source_surface(surf, -w / 2, ly - h / 2); ctx.paint_with_alpha(a)
        elif typ == "card":  # signature time-skip card: coral wipe with ink text
            ctx.restore(); ctx.save()
            s0 = it["_show"][0] if it["_show"] else 0
            wipe = D.ease("snap", (t - s0) / 0.35)
            D.src(ctx, it.get("bg", D.ACCENT["coral"]), a * it.get("bg_alpha", 1.0))
            ctx.rectangle(0, 0, D.DW * wipe, D.DH); ctx.fill()
            D.draw_text(ctx, it["text"], D.DW / 2, D.DH / 2, it.get("size", 96), it.get("color", D.ACCENT["ink"]),
                        it.get("font", "condensed"), alpha=a * wipe, tracking=it.get("tracking", 0.06))
        elif typ == "badge":
            size = it.get("size", 44)
            surf, w, h = D.text_surface(it["text"], int(size), "#FFFFFF", "condensed", 0.06)
            r = max(w, h) * 0.62
            ctx.arc(0, 0, r, 0, 2 * math.pi); D.src(ctx, it.get("color", D.ACCENT["teal"]), a); ctx.fill_preserve()
            D.src(ctx, "#FFFFFF", a); ctx.set_line_width(5); ctx.stroke()
            ctx.set_source_surface(surf, -w / 2, -h / 2); ctx.paint_with_alpha(a)
        else:
            D.draw_prop(ctx, dict(it, x=0, y=0, alpha=a), t)
        ctx.restore()

    def _captions(self, ctx, t):
        """Word-by-word burned-in captions (Shorts style): 2-3 words at a time, the spoken word highlighted."""
        cfg = self.caps
        ln = next((l for l in self.sc["_lines"] if l["_t0"] - 0.05 <= t <= l["_t1"] + 0.12), None)
        if not ln or not ln.get("text") or ln.get("caption") is False:
            return
        words = ln["text"].split()
        wts = [len(w) + 3 for w in words]
        frac = min(0.999, max(0.0, (t - ln["_t0"]) / max(1e-3, ln["_t1"] - ln["_t0"])))
        acc, i = 0.0, 0
        for k, w in enumerate(wts):
            acc += w / sum(wts)
            if frac < acc:
                i = k
                break
        n = int(cfg.get("words", 3))
        c0 = (i // n) * n
        chunk = words[c0:c0 + n]
        short = D.DW < D.DH
        size = int(cfg.get("size", 104 if short else 64))
        upper = cfg.get("upper", True)
        surfs = []
        for k, w in enumerate(chunk):
            active = (c0 + k) == i
            col = cfg.get("active", D.ACCENT["sun"]) if active else cfg.get("color", "#FFFFFF")
            sz = int(size * (1.08 if active else 1.0))
            sf, sw, sh = D.text_surface(w.upper() if upper else w, sz, col, cfg.get("font", "condensed"), 0.02,
                                        int(size * 0.09), D.ACCENT["ink"], int(size * 0.04))
            surfs.append((sf, sw, sh))
        gap = -size * 0.05
        total = sum(s[1] for s in surfs) + gap * (len(surfs) - 1)
        k = min(1.0, D.DW * 0.92 / max(1, total))
        y = cfg.get("y", D.DH * (0.71 if short else 0.86))
        ctx.save(); ctx.translate(D.DW / 2, y); ctx.scale(k, k)
        x = -total / 2
        for sf, sw, sh in surfs:
            ctx.set_source_surface(sf, x, -sh / 2); ctx.paint()
            x += sw + gap
        ctx.restore()

    def _fx(self, ctx, t):
        if self.motes is not None:
            for m in self.motes:
                x = (m[0] * D.DW + math.sin(t * 0.4 + m[2] * 6) * 30) % D.DW
                y = (m[1] * D.DH - t * (8 + m[3] * 14)) % D.DH
                D.src(ctx, "#FFF1D6", 0.10 + 0.25 * m[2])
                ctx.arc(x, y, 1.2 + m[3] * 2.4, 0, 2 * math.pi); ctx.fill()
        for r in self.rings:  # time-ripple: [t0, t1, x, y, color]
            if r[0] <= t <= r[1]:
                x, y = (r[2], r[3]) if len(r) > 3 else (D.DW / 2, D.DH / 2)
                col = r[4] if len(r) > 4 else "#BFE3FF"
                for n in range(4):
                    ph = ((t - r[0]) * 0.6 + n / 4) % 1.0
                    ctx.set_line_width(3 + 6 * (1 - ph)); D.src(ctx, col, 0.45 * (1 - ph))
                    ctx.arc(x, y, 40 + ph * 900, 0, 2 * math.pi); ctx.stroke()
        for s in self.speed:  # [t0, t1, direction_deg]
            if s[0] <= t <= s[1]:
                ang = math.radians(s[2] if len(s) > 2 else 0)
                rng = np.random.default_rng(int(t * 30))
                ctx.save(); ctx.translate(D.DW / 2, D.DH / 2); ctx.rotate(ang)
                for _ in range(26):
                    yy = rng.uniform(-D.DH * 0.6, D.DH * 0.6); xx = rng.uniform(-D.DW * 0.7, D.DW * 0.5)
                    ctx.set_line_width(rng.uniform(1.5, 4)); D.src(ctx, "#FFFFFF", rng.uniform(0.15, 0.4))
                    ctx.move_to(xx, yy); ctx.line_to(xx + rng.uniform(200, 600), yy); ctx.stroke()
                ctx.restore()

# --------------------------------------------------------------- encoding

def design_of(sb):
    return (1080, 1920) if sb.get("format") == "short" else (1920, 1080)


def render_scene(args):
    sb, sc, W, H, fps, path = args
    D.set_design(*design_of(sb))
    r = SceneRenderer(sb, sc, W, H)
    n = int(round(sc["_dur"] * fps))
    tmp = path[:-4] + ".part.mp4"
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(fps),
           "-i", "-", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
           "-r", str(fps), tmp]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    for i in range(n):
        r.frame(i / fps, surf)
        p.stdin.write(bytes(surf.get_data()))
    p.stdin.close()
    if p.wait() != 0:
        raise SystemExit(f"ffmpeg failed on scene {sc['id']}")
    os.replace(tmp, path)
    return sc["id"], n


def scene_audio(sc, path, sr=48000):
    ins, filt, k = [], [], 0
    events = [(ln["_t0"], ln["_audio"], float(ln.get("vol", 1.0))) for ln in sc["_lines"] if ln["_audio"]]
    for s in sc.get("sfx", []):
        f = s["file"]
        if os.path.exists(f):
            events.append((resolve_t(s["at"], sc["_lines"], sc["_dur"]), f, float(s.get("vol", 0.7))))
    dur = sc["_dur"]
    if not events:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"anullsrc=r={sr}:cl=stereo",
                        "-t", f"{dur:.3f}", "-c:a", "pcm_s16le", path], check=True)
        return
    for (t0, f, vol) in events:
        ins += ["-i", f]
        ms = int(t0 * 1000)
        filt.append(f"[{k}:a]aresample={sr},aformat=channel_layouts=stereo,volume={vol},adelay={ms}|{ms}[a{k}]")
        k += 1
    mixin = "".join(f"[a{i}]" for i in range(k))
    filt.append(f"{mixin}amix=inputs={k}:normalize=0:dropout_transition=0,apad,atrim=0:{dur:.3f}[out]")
    subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(filt), "-map", "[out]",
                    "-c:a", "pcm_s16le", "-ar", str(sr), path], check=True)


def fmt_ts(t, srt=True):
    h, rem = divmod(t, 3600); m, s = divmod(rem, 60)
    if srt:
        return f"{int(h):02d}:{int(m):02d}:{int(s):02d},{int((s % 1) * 1000):03d}"
    return f"{int(h)}:{int(m):02d}:{int(s):02d}" if h else f"{int(m)}:{int(s):02d}"


def write_meta(scenes, out):
    with open(os.path.join(out, "captions.srt"), "w", encoding="utf-8") as f:
        n = 1
        for sc in scenes:
            for ln in sc["_lines"]:
                a, b = sc["_start"] + ln["_t0"], sc["_start"] + ln["_t1"]
                f.write(f"{n}\n{fmt_ts(a)} --> {fmt_ts(b)}\n{ln.get('text', '')}\n\n"); n += 1
    chapters = [(sc["_start"], sc["chapter"]) for sc in scenes if sc.get("chapter")]
    if chapters and chapters[0][0] > 0:
        chapters[0] = (0.0, chapters[0][1])
    with open(os.path.join(out, "chapters.txt"), "w", encoding="utf-8") as f:
        for t, name in chapters:
            f.write(f"{fmt_ts(t, False)} {name}\n")
    total = scenes[-1]["_start"] + scenes[-1]["_dur"] if scenes else 0
    with open(os.path.join(out, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump({"total": total, "scenes": [
            {"id": sc["id"], "start": round(sc["_start"], 2), "dur": round(sc["_dur"], 2),
             "lines": [[round(l["_t0"], 2), round(l["_t1"], 2), l.get("who", "narrator"), l.get("text", "")] for l in sc["_lines"]]}
            for sc in scenes]}, f, indent=1, ensure_ascii=False)
    return total, chapters


def apply_character_style(sb):
    """Every cast member and inline character gets its own colours unless already set."""
    style = sb.get("character_style", "signature")
    cast = sb.setdefault("cast", {})
    D.style_cast(cast, style)
    inline = {}
    for sc in sb.get("scenes", []):
        for it in sc.get("items", []):
            if it.get("type") == "char" and "cast" not in it:
                inline.setdefault(it.get("id", f"extra{len(inline)}"), []).append(it)
    for k, (cid, its) in enumerate(inline.items()):
        proto = {key: its[0][key] for key in its[0] if key in ("color", "pants", "skin", "hair", "hair_color", "eyes", "outline")}
        D.style_cast({cid: proto}, style, start=len(cast) + k)
        for it in its:
            for key, v in proto.items():
                it.setdefault(key, v)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("storyboard")
    ap.add_argument("--out", default="out")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--only", default="")
    ap.add_argument("--stills", default="")
    ap.add_argument("--jobs", type=int, default=1)
    ap.add_argument("--timeline", action="store_true")
    a = ap.parse_args()

    base = os.path.dirname(os.path.abspath(a.storyboard))
    sb = json.load(open(a.storyboard, encoding="utf-8"))
    apply_character_style(sb)
    fps = int(sb.get("fps", 30))
    D.set_design(*design_of(sb))
    W0, H0 = sb.get("size", list(design_of(sb)))
    W, H = int(W0 * a.scale) // 2 * 2, int(H0 * a.scale) // 2 * 2
    os.makedirs(a.out, exist_ok=True)
    scenes = build_timeline(sb, base)
    total, chapters = write_meta(scenes, a.out)
    print(f"{len(scenes)} scenes, {total:.1f}s ({fmt_ts(total, False)})")
    if a.timeline:
        for sc in scenes:
            print(f"  {sc['id']:>6} {fmt_ts(sc['_start'], False):>6}  {sc['_dur']:5.1f}s  {sc.get('chapter', '')}")
        return

    if a.stills:
        sd = os.path.join(a.out, "stills"); os.makedirs(sd, exist_ok=True)
        byid = {sc["id"]: sc for sc in scenes}
        for spec in a.stills.split(","):
            sid, ts = spec.split("@")
            sc = byid[sid]
            t = resolve_t(ts, sc["_lines"], sc["_dur"])
            surf = SceneRenderer(sb, sc, W, H).frame(t)
            p = os.path.join(sd, f"{sid}_{t:.2f}.png"); surf.write_to_png(p); print("still", p)
        return

    vd = os.path.join(a.out, "scenes"); os.makedirs(vd, exist_ok=True)
    only = set(filter(None, a.only.split(",")))
    jobs = []
    for sc in scenes:
        path = os.path.join(vd, f"{sc['id']}.mp4")
        if only and sc["id"] not in only and os.path.exists(path):
            continue
        jobs.append((sb, sc, W, H, fps, path))
    if a.jobs > 1:
        with ProcessPoolExecutor(a.jobs) as ex:
            for sid, n in ex.map(render_scene, jobs):
                print(f"  rendered {sid} ({n} frames)", flush=True)
    else:
        for j in jobs:
            sid, n = render_scene(j); print(f"  rendered {sid} ({n} frames)", flush=True)

    # audio per scene, then join everything
    ad = os.path.join(a.out, "audio"); os.makedirs(ad, exist_ok=True)
    with open(os.path.join(vd, "list.txt"), "w", encoding="utf-8") as fv, open(os.path.join(ad, "list.txt"), "w", encoding="utf-8") as fa:
        for sc in scenes:
            wav = os.path.join(ad, f"{sc['id']}.wav")
            scene_audio(sc, wav)
            fv.write(f"file '{sc['id']}.mp4'\n"); fa.write(f"file '{sc['id']}.wav'\n")
    vid = os.path.join(a.out, "video_noaudio.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(vd, "list.txt"),
                    "-c", "copy", vid], check=True)
    nar = os.path.join(ad, "narration.wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(ad, "list.txt"),
                    "-c", "copy", nar], check=True)
    final = os.path.join(a.out, "video.mp4")
    music = sb.get("music")
    if music and os.path.exists(os.path.join(base, music.get("file", ""))):
        mf = os.path.join(base, music["file"])
        vol = music.get("volume", 0.12)
        fc = (f"[1:a]asplit=2[v1][v2];[2:a]volume={vol},afade=t=out:st={max(0, total - 3):.2f}:d=3[m];"
              f"[m][v1]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[md];"
              f"[v2][md]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
        cmd = ["ffmpeg", "-y", "-v", "error", "-i", vid, "-i", nar, "-stream_loop", "-1", "-i", mf,
               "-filter_complex", fc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
               "-t", f"{total:.3f}", "-movflags", "+faststart", final + ".part.mp4"]
    else:
        cmd = ["ffmpeg", "-y", "-v", "error", "-i", vid, "-i", nar, "-filter_complex",
               "[1:a]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]", "-map", "0:v", "-map", "[a]", "-c:v", "copy",
               "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", final + ".part.mp4"]
    subprocess.run(cmd, check=True)
    os.replace(final + ".part.mp4", final)
    os.remove(vid)
    print("done:", final)
    if chapters:
        print("chapters:\n" + "\n".join(f"  {fmt_ts(t, False)} {n}" for t, n in chapters))


if __name__ == "__main__":
    main()
