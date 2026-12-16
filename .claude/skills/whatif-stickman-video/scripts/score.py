#!/usr/bin/env python3
"""Synthesise a licence-free music bed timed to a rendered storyboard.

usage:
  render.py sb.json --out out --timeline          # writes out/timeline.json
  score.py out/timeline.json --mood trailer --out music/score.wav
  then set "music": {"file": "music/score.wav", "volume": 0.5} in the storyboard and render.

moods:
  trailer  low drone, a heavy "braam" hit at every scene start (or only scenes listed
           with --hits), ticking pulse, a riser into the last scene and a final hit
  tense    drone + pulse, soft hits
  calm     warm pad only
"""
import argparse, json, wave

import numpy as np

SR = 44100


def env(n, a, d):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-3)) * np.exp(-np.maximum(0, t - a) / d)
    return e


def saw(freq, n, harm=18):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(1, harm + 1):
        if freq * k > 9000:
            break
        out += np.sin(2 * np.pi * freq * k * t) / k
    return out


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x); acc = 0.0
    # simple one-pole, vectorised in blocks via cumulative filter
    from scipy.signal import lfilter  # scipy is usually present; fallback below
    return lfilter([1 - a], [1, -a], x)


def lp(x, cutoff):
    try:
        return lowpass(x, cutoff)
    except Exception:
        k = max(1, int(SR / cutoff / 2))
        return np.convolve(x, np.ones(k) / k, mode="same")


def braam(dur=3.2, root=41.2, gain=1.0):
    n = int(dur * SR)
    s = sum(saw(root * m * (1 + d), n) for m, d in ((1, 0), (1, 0.006), (2, -0.004), (1.5, 0.003)))
    s = lp(s, 420) * env(n, 0.04, 1.1)
    t = np.arange(n) / SR
    sub = np.sin(2 * np.pi * (52 * np.exp(-t * 1.5) + 30) * t) * env(n, 0.005, 0.9)
    noise = lp(np.random.default_rng(1).standard_normal(n), 1800) * env(n, 0.002, 0.18) * 0.5
    x = 0.55 * s / (np.abs(s).max() + 1e-9) + 0.8 * sub + noise
    return x * gain


def tick(gain=0.35):
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1400 * t) * 0.3 + np.random.default_rng(2).standard_normal(n) * 0.2) * env(n, 0.001, 0.02) * gain


def riser(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 120 * (16 ** (t / dur))
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35
    noise = np.random.default_rng(3).standard_normal(n)
    noise = lp(noise, 3000) * 0.4
    return (tone + noise) * (t / dur) ** 2


def place(buf, x, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(x))
    buf[i:j] += x[: j - i]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("timeline")
    ap.add_argument("--out", default="score.wav")
    ap.add_argument("--mood", default="trailer", choices=["trailer", "tense", "calm"])
    ap.add_argument("--hits", default="", help="comma-separated scene ids to hit (default: every scene)")
    ap.add_argument("--root", type=float, default=41.2, help="root note in Hz (41.2 = E1)")
    a = ap.parse_args()
    tl = json.load(open(a.timeline, encoding="utf-8"))
    total = tl["total"] + 1.0
    n = int(total * SR)
    buf = np.zeros(n)
    t = np.arange(n) / SR
    root = a.root
    # drone / pad
    pad = (np.sin(2 * np.pi * root * 2 * t) + 0.6 * np.sin(2 * np.pi * root * 3 * t) + 0.4 * np.sin(2 * np.pi * root * 4.0 * t))
    pad *= 0.10 * (0.75 + 0.25 * np.sin(2 * np.pi * 0.07 * t))
    if a.mood == "calm":
        pad = (np.sin(2 * np.pi * root * 4 * t) + 0.5 * np.sin(2 * np.pi * root * 5 * t) + 0.5 * np.sin(2 * np.pi * root * 6 * t)) * 0.08
    buf += pad * np.minimum(1, t / 3)
    scenes = tl["scenes"]
    hits = set(filter(None, a.hits.split(",")))
    if a.mood in ("trailer", "tense"):
        for k, sc in enumerate(scenes):
            if (hits and sc["id"] not in hits) or (not hits and k == len(scenes) - 1):
                continue
            place(buf, braam(root=root, gain=1.0 if a.mood == "trailer" else 0.45), sc["start"])
        # pulse through the middle third, speeding up
        t0, t1 = total * 0.3, scenes[-1]["start"] - 0.2
        tt = t0
        while tt < t1:
            place(buf, tick(), tt)
            frac = (tt - t0) / max(1e-3, t1 - t0)
            tt += 0.5 - 0.28 * frac
    if a.mood == "trailer" and len(scenes) > 1:
        last = scenes[-1]["start"]
        place(buf, riser(min(4.0, last - 0.2)), max(0, last - min(4.0, last - 0.2)))
        place(buf, braam(4.5, root=root, gain=1.3), last)
    buf /= np.abs(buf).max() + 1e-9
    buf *= 0.9
    st = np.stack([buf, np.roll(buf, int(0.012 * SR))], axis=1)  # slight stereo width
    pcm = (st * 32767).astype(np.int16)
    with wave.open(a.out, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print("score:", a.out, f"{total:.1f}s")


if __name__ == "__main__":
    main()
