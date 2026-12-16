#!/usr/bin/env python3
"""Make a 1280x720 thumbnail in the what-if stickman style.

usage: thumbnail.py thumb.json [--out thumb.png]

thumb.json (see examples/sample_thumbnail.json):
{
  "bg": {"type": "void", "color": "#1F4652", "spot": false}, "dof": 0,
  "burst": [1330, 560, "#5CF2D6"],                  # ray burst behind the hero
  "glow": [1330, 560, 560, "#FFC23C"],
  "character_style": "signature",
  "cast": {"you": {"outfit": "hoodie", "color": "#1E9E96", "hair": "tuft"}},
  "chars": [{"cast": "you", "x": 1330, "y": 1500, "scale": 3.6, "front": true,
             "pose": "arms_crossed", "expr": "smug"}],
  "props_front": [{"type": "sparkle", "x": 1450, "y": 470, "r": 46}],
  "text": ["5 SECONDS", "AHEAD."], "text_xy": [70, 40], "text_size": 230, "tilt": -4,
  "box_colors": ["#FFC23C", "#FF6B4A"],             # tape boxes behind lines 2, 3
  "badge": "EP 1", "badge_xy": [1760, 930]
}
Coordinates are in the 1920x1080 design space (the output is scaled down).
"""
import argparse, json, math, os, sys

import cairocffi as cairo
import cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ifv_draw as D  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--out", default=None)
    a = ap.parse_args()
    spec = json.load(open(a.spec, encoding="utf-8"))
    out = a.out or os.path.splitext(a.spec)[0] + ".png"
    W, H = D.DW, D.DH

    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(surf)
    D.draw_background(ctx, spec.get("bg", {"type": "void"}))
    dof = spec.get("dof", 8)
    if dof:
        arr = D.surface_to_np(surf)
        small = cv2.GaussianBlur(cv2.resize(arr, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), dof / 4)
        surf = D.np_to_surface(cv2.resize(small, (W, H)))
        ctx = cairo.Context(surf)
    if spec.get("burst"):  # signature: soft radial stripes behind the hero
        bx, by, colr = spec["burst"]
        ctx.save(); ctx.translate(bx, by)
        for k in range(18):
            ctx.rotate(2 * math.pi / 18)
            D.src(ctx, colr, 0.10); ctx.move_to(0, 0); ctx.line_to(2400, -150); ctx.line_to(2400, 150); ctx.close_path(); ctx.fill()
        ctx.restore()
    if spec.get("glow"):
        gx, gy, gr, gc = spec["glow"]
        D._glow(ctx, gx, gy, gr, gc, 0.55)
    for p in spec.get("props", []):
        D.draw_prop(ctx, p, 0.0)
    cast = spec.get("cast", {})
    D.style_cast(cast, spec.get("character_style", "signature"))
    rim = spec.get("rim")
    for c in spec.get("chars", []):
        ch = dict(cast.get(c.get("cast"), {})); ch.update(c)
        if "cast" not in c:
            D.style_cast({"_": ch}, spec.get("character_style", "signature"))
        ch["_expr"] = ch.get("expr", "smug")
        ch.setdefault("outline_width", 4.0)
        pose = D.pose_dict(ch.get("pose", "stand"))
        D.draw_character(ctx, ch, pose, 0.0, rim=ch.get("rim", rim), rim_side=ch.get("rim_side", -1))
    for p in spec.get("props_front", []):
        D.draw_prop(ctx, p, 0.0)
    g = cairo.RadialGradient(W * 0.6, H * 0.5, H * 0.35, W * 0.6, H * 0.5, W * 0.8)
    g.add_color_stop_rgba(0, 0, 0, 0, 0); g.add_color_stop_rgba(1, 0, 0, 0, 0.45)
    ctx.set_source(g); ctx.paint()
    # headline (signature): condensed caps, tilted; line 1 white with ink outline,
    # later lines ink-on-accent "tape" boxes
    x, y = spec.get("text_xy", [80, 70])
    size = spec.get("text_size", 230)
    accents = spec.get("box_colors", [D.ACCENT["sun"], D.ACCENT["coral"]])
    ctx.save(); ctx.translate(x, y); ctx.rotate(math.radians(spec.get("tilt", -4)))
    yy = 0
    for i, line in enumerate(spec.get("text", [])):
        if i == 0:
            s_, w, h = D.text_surface(line, size, "#FFFFFF", "condensed", 0.01, int(size * 0.06), D.ACCENT["ink"], 0)
            ctx.set_source_surface(s_, 0, yy); ctx.paint()
        else:
            s_, w, h = D.text_surface(line, size, D.ACCENT["ink"], "condensed", 0.01)
            ctx.rectangle(size * 0.05, yy + size * 0.12, w - size * 0.1, h - size * 0.18)
            D.src(ctx, accents[(i - 1) % len(accents)]); ctx.fill()
            ctx.set_source_surface(s_, 0, yy); ctx.paint()
        yy += h * 0.92
    ctx.restore()
    if spec.get("badge"):
        bx, by = spec.get("badge_xy", [W - 170, 150])
        s_, w, h = D.text_surface(spec["badge"], spec.get("badge_size", 64), "#FFFFFF", "condensed", 0.04)
        r = max(w, h) * 0.62
        ctx.arc(bx, by, r, 0, 2 * math.pi); D.src(ctx, spec.get("badge_color", D.ACCENT["teal"])); ctx.fill_preserve()
        D.src(ctx, "#FFFFFF"); ctx.set_line_width(8); ctx.stroke()
        ctx.set_source_surface(s_, bx - w / 2, by - h / 2); ctx.paint()
    arr = D.surface_to_np(surf)
    small = cv2.resize(arr, tuple(spec.get("size", [1280, 720])), interpolation=cv2.INTER_AREA)
    cv2.imwrite(out, small[..., :3])
    print("thumbnail:", out)


if __name__ == "__main__":
    main()
