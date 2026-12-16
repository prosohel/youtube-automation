# Storyboard JSON format

`scripts/render.py` turns one JSON file into the film. A complete working
example is in `examples/sample_storyboard.json`. Copy it and edit it.

## Top level

```json
{
  "title": "What If ...?",
  "format": "long",            // "short" = vertical 1080x1920 Short (see shorts.md)
  "fps": 30, "size": [1920, 1080],   // output size; defaults to 1920x1080, or 1080x1920 for Shorts
  "captions": false,           // word-by-word burned-in captions (default on for Shorts)
  "character_style": "signature",     // signature (default) | vivid | silhouette
  "letterbox": false,          // default: full 16:9 (a number like 2.0 adds bars)
  "rim": null, "rim_side": -1, // optional glow edge colour for every character
  "dof": 2.5, "vignette": 0.32, "motes": false,  // defaults for every scene
  "voices": {"narrator": {"elevenlabs": "<id>", "piper": "en_US-ryan-high"}, "mom": {...}},
  "cast": {"you": {"outfit": "hoodie", "color": "#1E9E96", "skin": "#E3A57A", "hair": "tuft"}, "mom": {}},
                               // anything left out is filled with unique automatic colours
  "music": {"file": "music/bed.mp3", "volume": 0.12},   // optional, ducked under the voice
  "scenes": [ ... ]
}
```

## Scene

```json
{
  "id": "s07", "chapter": "The goalkeeper nobody can beat",   // chapter = starts a YouTube chapter
  "bg": {"type": "stadium", "seed": 11},
  "dof": 3, "rim": "#5CF2D6",
  "lead": 0.35, "tail": 0.45, "duration": 0,   // padding before first line / after last; minimum length
  "fade_in": 0.4, "fade_out": 0.4,             // to/from black, inside the scene
  "lines": [ ... ], "items": [ ... ], "hud": [ ... ],
  "camera": {...}, "fx": {...},
  "sfx": [{"at": "L1+0.9", "file": "sfx/whoosh.wav", "vol": 0.6}]
}
```

The scene lasts as long as its lines (from the audio length once voiced, or an
estimate of 2.45 words/s before that) plus `lead` and `tail`.

### Lines

```json
{"who": "narrator", "text": "A penalty reaches the goal in under half a second.",
 "say": "A penalty reaches the goal in under half a second.",   // optional spelling for the voice
 "gap": 0.22, "pause_after": 0, "at": "L0e+1.0", "speed": 1.0, "audio": "vo/s07_00.wav"}
```

- `who` = a key of `voices` and, if it matches an item's `id`/`cast`, that
  character's mouth moves while the line plays.
- `audio` is written by `tts.py`; you can also point it at your own recording.

### Time expressions (used everywhere a time is expected)

`2.5` seconds from scene start · `"L2"` start of line 2 (first line is L0) ·
`"L2e"` end of line 2 · `"L2+0.4"` / `"L2e-0.3"` offsets · `"end"`, `"end-1"`.
Tie actions to lines, not to seconds, so they stay in sync after re-voicing.

## Items (world space: they move with the camera)

All x/y are in the design space: 1920x1080 for long films, 1080x1920 for Shorts.

Characters: `{"cast": "you", ...overrides}` or `{"type": "char", "id": "waiter", ...}`.
Inline characters without colours get unique automatic ones (stable per `id`).

```json
{"cast": "you", "id": "keeper", "x": 960, "y": 930,     // x,y = FEET position (design space 1920x1080)
 "scale": 1.0, "facing": 1, "front": false, "z": 10,
 "outfit": "hoodie|jacket|tee|cardigan|suit|shirt", "color": "#1E9E96", "pants": "#26324A",
 "shirt": "#F2EEE6", "skin": "#E3A57A", "shoes": "#F2EEE6",
 "hair": "tuft|short|long|ponytail|bun|grey|curly|spiky|cap", "hair_color": "#2B1B16", "glasses": true,
 "eyes": "pupil|dot|glow", "eye_color": "#C9A2FF",      // glow = villain / power eyes
 "mask": "#1B1530", "cape": "#5CF2D6", "cape_wind": 30,    // superhero extras (cape sways; wind blows it back)
 "outline": "#1B1530", "outline_width": 3.4, "shadow": true,
 "rim": null, "rim_side": -1,
 "pose": [[0, "ready"], ["L1+0.9", "dive", 0.2]],   // [time, pose, blend seconds]
 "expr": [[0, "determined"], ["L1+1.2", "smug"]],
 "walk": [[0, 2.5]], "run": [["L2", "L2e"]], "talk": [[1, 2]],
 "show": ["L1", "end"],                              // only visible in this window (fades 0.2 s)
 "anim": [{"p": "x", "t": ["L1+0.9", "L1+1.3"], "to": 1210, "ease": "out"},
          {"p": "rot", "t": ["L1+0.9", "L1+1.3"], "to": 70}]}
```

Poses: `stand point point_up wave catch reach think cheer shrug sit sit_slump
sit_hug sad guard punch ready dive phone facepalm hands_up kick pocket arms_crossed`.
A pose can also be a dict that edits a preset:
`{"base": "sit", "fs": 80, "fe": -10, "lean": 14}`, where the joints are
`bs be fs fe` (back/front shoulder and elbow), `bh bk fh fk` (hips/knees),
`lean`, `tilt`, all in degrees: 0 = hanging down, + = toward the facing direction.

Animatable properties (`anim.p`): `x y scale rot alpha value open r facing`.
Eases: `inOut` (default) `linear in out back snap step`. Several anims on the
same property chain in time order (e.g. a ball's flight then its bounce).

Props (`type`): `ball` (kind soccer/basket/tennis/pingpong/baseball, r),
`mug` (hot), `phone` (screen, text), `ruler` (length), `table`/`desk` (w, h,
cloth), `chair` (back -1/1), `door` (open 0–1, glow), `car`, `monitor`
(text, screen), `scoreboard` (text "21:0"), `gauge` (value, min, max, label),
`goal`, `glow` (r, color, strength), `sparkle`, `box`, `plant`, `bullet`,
`label` (text, size), `rect`, `circle`, `poly` (points), `line` (points, width).
Every prop takes `x y scale rot alpha color flip z show anim`.

## HUD (screen space: does not move with the camera)

```json
{"type": "label", "text": "0.025 S", "x": 960, "y": 200, "size": 42, "show": ["L1", "L1e"]}   // coral pill
{"type": "bigtext", "lines": ["5 SECONDS", "AHEAD."], "x": 960, "y": 420, "size": 130, "tilt": -3, "show": [...]}
{"type": "counter", "from": 100, "to": 500, "roll": ["L1", "L1+1.5"], "suffix": "", "decimals": 0,
 "label": "IQ", "x": 1300, "y": 430, "size": 170, "show": ["L1", "end"]}
{"type": "card", "text": "TWO YEARS LATER...", "show": [0, 1.6]}       // coral wipe
{"type": "badge", "text": "EP 2", "x": 1760, "y": 140}                 // teal circle
```
Any prop type can also be put in `hud` (e.g. a `scoreboard` in the corner).

## Camera

```json
"camera": {"zoom": [[0, 1.0], ["L1", 1.2, "inOut"]],
           "center": [[0, [960, 540]], ["L1", [900, 600]]],
           "shake": [["L2+0.3", "L2+0.7", 14]]}
```
Zoom is always ≥ 1 (the picture never shows past the background edge).

## FX

```json
"fx": {"motes": false, "vignette": 0.32,
       "rings": [["L1", "L1e", 1010, 760, "#BFE3FF"]],   // time-ripple from a point
       "speed": [["L1+0.8", "L1+1.2", -35]],             // speed lines, angle in degrees
       "flash": ["L1+1.25"], "tint": ["#2A3A80", 0.12]}
```

## Music

`scripts/score.py` synthesises a licence-free bed timed to the scenes (no copyrighted music needed):
```bash
python3 scripts/render.py sb.json --out out --timeline                  # writes out/timeline.json
python3 scripts/score.py out/timeline.json --mood trailer --hits s02,s05 --out music/score.wav
```
Moods: `trailer` (drone, a hit at each listed scene, pulse, riser into the last scene), `tense`, `calm`.
Then set `"music": {"file": "music/score.wav", "volume": 0.5}`. The voice ducks it automatically.

## Commands

```bash
python3 scripts/render.py sb.json --out out --timeline             # timings + chapters only
python3 scripts/render.py sb.json --out out --stills s03@L1+1,s07@2 # PNG checks
python3 scripts/render.py sb.json --out out --scale 0.5 --jobs 2   # fast draft
python3 scripts/render.py sb.json --out out --jobs 2               # final 1080p
python3 scripts/render.py sb.json --out out --only s07 --jobs 2    # redo one scene, rejoin
```
Outputs: `out/video.mp4` (H.264 + AAC, loudness −14 LUFS), `out/captions.srt`,
`out/chapters.txt`, `out/timeline.json`, `out/scenes/*.mp4`.
