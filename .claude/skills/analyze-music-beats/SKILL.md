---
name: analyze-music-beats
description: Use when adding or refreshing tracks in ./music for MUSIC=folder, or when working on beat, downbeat or hit alignment of supplied (non-synth) music in the yt-automation pipeline. Covers the librosa sidecar (<track>.beats.json), the Python 3.12 throwaway container, the confidence gate and how a beat grid reaches prepMusic and the renderer. Not for MUSIC=synth (its grid is exact already) and not for loudness or ducking (ffmpeg).
---

# Analyze music beats (MUSIC=folder)

Dev-time skill. Runtime Claude never sees it. Status: **the analysis script and `gridFromBeats` are not written yet** (see "Build it" below). Until they exist, `MUSIC=folder` plays a random track with no beat grid, and cuts and SFX are not on the beat.

## What exists today (verified 2026-12-12)

- `MUSIC` is read in [src/config.js](../../../src/config.js) (`none` default, `synth`, `folder`). `MUSIC_VOLUME` default 0.12.
- `MUSIC=synth`: [src/music.js](../../../src/music.js) `musicPlan` picks a tempo, `beatGrid(bpm, fps)` returns `{bpm, beat, half, bar}` in frames, and `snapUp` / `snapNear` snap scene lengths, intro, outro and SFX to it. The grid is exact because the code made the audio.
- `MUSIC=folder`: `prepMusic` in [src/render.js](../../../src/render.js) picks a file from `./music` with `Math.random` and copies it to `music.<ext>`. `grid` stays `null`, so `inputProps.beat` is `null` and nothing snaps. Nothing is reproducible by seed.
- The grid is built at render.js around line 323 (`const grid = plan ? beatGrid(plan.bpm, fps) : null`) before scenes are timed. A folder grid has to exist at that point too, so the track must be picked **before** timing, not after.

## Build it (when MUSIC=folder is actually used)

Do not build this speculatively. The owner treats music as optional ([bg-music-optional]) and synth is the default.

1. **Sidecar script** `scripts/analyze-music.py`: reads one audio file, writes `<track>.beats.json` next to it:
   `{ "bpm": 118.0, "offset": 0.31, "beats": [..seconds..], "downbeat_phase": 0, "confidence": 0.0-1.0 }`.
   Use `librosa.beat.beat_track` (and `librosa.beat.plp` for a confidence figure). Do not import the kit's `docs/motion-reel-kit/.claude/skills/motion-reel/scripts/beats.py` wholesale: it needs a `timeline.json` and scipy.
2. **Run it in a throwaway container**, never in the worker image. librosa 1.0 needs Python >= 3.12 and the worker image is bookworm with Python 3.11:
   ```bash
   docker run --rm -v "%cd%/music:/music" python:3.12-slim sh -c "pip install -q librosa==<pinned> soundfile && python /music/../scripts/analyze-music.py /music/<file>"
   ```
   Pin the librosa version; mount `scripts/` too. If the F: drive mount fails, see the memory note on the Docker mount.
3. **Sanity rules in the script**, because beat trackers fail in predictable ways:
   - tempo octave errors: fold `bpm` into 70..160 by halving or doubling (and keep `beats` consistent with the folded value);
   - wrong downbeat phase: report it, but only snap **cuts** to beats and SFX to half-beats, as synth does, so a phase error costs little;
   - confidence under about 0.5, or a missing sidecar: **no grid** (`grid = null`), exactly today's behaviour.
4. **`prepMusic`**: choose with the seeded `mulberry32` from music.js (seed from the topic or video id) so a re-render picks the same track; read the sidecar; return `{ name, grid }`.
5. **`gridFromBeats(sidecar, fps)`** in music.js: return the same `{bpm, beat, half, bar}` shape as `beatGrid`, using the **median** inter-beat interval in frames (the drift over a 60 s Short is then under a frame). Keep `snapUp` and `snapNear` unchanged; do not introduce per-beat lists unless tempo is audibly non-constant.
6. **Render order**: move the track pick before the grid line in render.js so `introSeconds`, `outroSeconds` and scene frames can snap. Keep the [src/video.js](../../../src/video.js) ffmpeg fallback working with no grid.
7. **Tests**: a pure test for `gridFromBeats` (fold, median, low confidence returns null) and one that `prepMusic` is deterministic for a seed. Do not require Python or Docker in `npm test`.

## Do not

- Do not add librosa, numpy or Python to the worker or app images.
- Do not do loudness or ducking here. That is ffmpeg ([src/loudness.js](../../../src/loudness.js)).
- Do not commit audio you do not have the licence for. `./music` is for royalty-free tracks; keep credits in the video description if the licence needs it.
- Do not trust a single `beat_track` run on a track with a slow intro: analyse from the first loud section and set `offset` accordingly.
