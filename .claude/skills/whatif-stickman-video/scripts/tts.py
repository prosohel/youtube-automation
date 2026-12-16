#!/usr/bin/env python3
"""Voice every line of a storyboard and write the audio paths back into it.

usage:
  tts.py storyboard.json --engine elevenlabs     # needs ELEVENLABS_API_KEY
  tts.py storyboard.json --engine piper          # free, offline, downloads a voice once
  tts.py storyboard.json --engine piper --only s03,s04 --force

Voices come from the storyboard's "voices" map, keyed by a line's "who":
  "voices": {
    "narrator": {"elevenlabs": "<voice_id>", "piper": "en_US-ryan-high"},
    "mom":      {"elevenlabs": "<voice_id>", "piper": "en_US-lessac-high"}
  }
A line whose "who" is missing from the map uses "narrator".
Audio goes to <storyboard dir>/vo/<scene>_<n>.(mp3|wav); the storyboard is
rewritten with an "audio" field on each line (a .bak copy is kept).
"""
import argparse, json, os, shutil, subprocess, sys, urllib.request

PIPER_BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main"
VOICE_CACHE = os.path.expanduser("~/.cache/whatif-voices")


def voice_for(sb, who, engine):
    vm = sb.get("voices", {})
    v = vm.get(who) or vm.get("narrator") or {}
    if isinstance(v, str):
        return v
    return v.get(engine)


def piper_model(name):
    """Download a Piper voice like en_US-ryan-high once, return the .onnx path."""
    os.makedirs(VOICE_CACHE, exist_ok=True)
    onnx = os.path.join(VOICE_CACHE, name + ".onnx")
    if not os.path.exists(onnx):
        lang_region, speaker, quality = name.split("-")
        lang = lang_region.split("_")[0]
        url = f"{PIPER_BASE}/{lang}/{lang_region}/{speaker}/{quality}/{name}.onnx"
        for suffix in ("", ".json"):
            print("downloading", url + suffix, flush=True)
            urllib.request.urlretrieve(url + suffix, onnx + suffix + ".part")
            os.replace(onnx + suffix + ".part", onnx + suffix)
    return onnx


def say_piper(text, voice, out, speed=1.0):
    model = piper_model(voice or "en_US-ryan-high")
    p = subprocess.run([sys.executable, "-m", "piper", "-m", model, "-f", out,
                        "--length-scale", str(round(1.0 / speed, 3)), "--sentence-silence", "0.25"],
                       input=text.encode(), capture_output=True)
    if p.returncode != 0:
        raise SystemExit(p.stderr.decode()[-800:])


def say_elevenlabs(text, voice, out, prev_text=None, next_text=None, model="eleven_multilingual_v2", settings=None):
    key = os.environ.get("ELEVENLABS_API_KEY")
    if not key:
        raise SystemExit("set ELEVENLABS_API_KEY")
    if not voice:
        raise SystemExit("no ElevenLabs voice id for this speaker in the storyboard's voices map")
    body = {"text": text, "model_id": model,
            "voice_settings": settings or {"stability": 0.45, "similarity_boost": 0.8, "style": 0.3, "use_speaker_boost": True}}
    if not model.startswith("eleven_v3"):  # v3 rejects neighbouring text with a 400
        if prev_text:
            body["previous_text"] = prev_text
        if next_text:
            body["next_text"] = next_text
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128",
        data=json.dumps(body).encode(), method="POST",
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"})
    with urllib.request.urlopen(req, timeout=120) as r, open(out + ".part", "wb") as f:
        shutil.copyfileobj(r, f)
    os.replace(out + ".part", out)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("storyboard")
    ap.add_argument("--engine", choices=["elevenlabs", "piper"], default="piper")
    ap.add_argument("--only", default="")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--speed", type=float, default=0.95, help="piper only; <1 is slower, more dramatic")
    ap.add_argument("--model", default="eleven_multilingual_v2", help="elevenlabs model id")
    a = ap.parse_args()

    path = os.path.abspath(a.storyboard)
    base = os.path.dirname(path)
    sb = json.load(open(path, encoding="utf-8"))
    vo = os.path.join(base, "vo"); os.makedirs(vo, exist_ok=True)
    only = set(filter(None, a.only.split(",")))
    ext = "mp3" if a.engine == "elevenlabs" else "wav"
    narr = [ln for sc in sb["scenes"] for ln in sc.get("lines", []) if ln.get("who", "narrator") == "narrator"]
    n_done = 0
    for i, sc in enumerate(sb["scenes"]):
        sid = sc.get("id", f"s{i + 1:02d}")
        if only and sid not in only:
            continue
        for j, ln in enumerate(sc.get("lines", [])):
            text = ln.get("say", ln.get("text", "")).strip()  # "say" = spelling for the voice, "text" = captions
            if not text:
                continue
            rel = f"vo/{sid}_{j:02d}.{ext}"
            out = os.path.join(base, rel)
            if os.path.exists(out) and not a.force and ln.get("audio") == rel:
                continue
            who = ln.get("who", "narrator")
            voice = voice_for(sb, who, a.engine)
            if a.engine == "piper":
                say_piper(text, voice, out, a.speed * float(ln.get("speed", 1.0)))
            else:
                k = narr.index(ln) if ln in narr else -1
                prev_t = narr[k - 1]["text"] if k > 0 else None
                next_t = narr[k + 1]["text"] if 0 <= k < len(narr) - 1 else None
                say_elevenlabs(text, voice, out, prev_t, next_t, a.model)
            ln["audio"] = rel
            n_done += 1
            print(f"  {rel}  [{who}] {text[:60]}", flush=True)
    shutil.copy(path, path + ".bak")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(sb, f, indent=2, ensure_ascii=False)
    print(f"voiced {n_done} lines; storyboard updated ({path})")


if __name__ == "__main__":
    main()
