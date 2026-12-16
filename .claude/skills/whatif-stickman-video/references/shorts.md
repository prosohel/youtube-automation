# YouTube Shorts (vertical 9:16)

Set `"format": "short"` at the top of the storyboard. The renderer then switches
to a 1080x1920 design space (all x/y are in that space), puts floors and horizons at
about 62% of the height, and burns in word-by-word captions. `examples/sample_short.json`
is a working 6-scene Short.

## Length and formula (30–55 s, 90–140 spoken words)

| Time | Beat | Rule |
|------|------|------|
| 0–2 s | **Hook** | The power happens on screen in the very first frame, mid-action. No intro, no title card. The first line is a situation, not a question. |
| 2–8 s | **The number** | "You see five seconds into the future. Everyone else? Zero." Big HUD counter. |
| 8–35 s | **3 escalating proofs** | 5–8 s each: everyday → social/game → big stage. Each ends on a visible result (47:0, a dodge, a save). |
| 35–48 s | **Twist** | The power breaks, someone notices, or a cost appears. Cut on the open question. |
| last 3 s | **Loop / CTA** | "Part two on the channel." Better still: make the last line lead back into the first (loops boost rewatches). |

- Every sentence must earn its second. Cut any line that only explains.
- A new image at least every 2–3 seconds (camera push, pose change, prop move, HUD pop).
- Side characters can have one line (e.g. a rival shouting "Rock, paper, scissors!").
- A Short can be a **teaser for a long film**: reuse the long film's cold open and best
  escalation beat, end on its cliffhanger and say "Full story on the channel."
  Link the long film as the Short's related video when uploading.

## Layout (safe zones)

- Top 12% (y < 230) and bottom 20% (y > 1536) sit under YouTube's buttons and title. Keep faces, numbers and captions out of them.
- Characters: feet around y 1150–1260, scale 1.6–2.4 (close-ups 3–4). One or two characters per shot.
- HUD numbers and labels: y 250–480, above the heads.
- Captions sit at y ≈ 1363 (71%), between the feet and the bottom UI.
- Put backgrounds' `floor` / `horizon` at the characters' feet (e.g. `"floor": 1180`).

## Captions

`"captions": true` or `{"words": 3, "size": 104, "y": 1363, "active": "#FFC23C", "color": "#FFFFFF", "upper": true}`.
They're on by default for Shorts and off for long films (set `"captions": true` to add them to a long film).
Three words at a time; the word being spoken is highlighted in sunshine yellow. Per line,
`"caption": false` hides it. Captions are timed from the line's audio, so voice the Short before the final render.

## Commands

```bash
python3 scripts/tts.py short.json --engine elevenlabs        # or --engine piper
python3 scripts/render.py short.json --out out_short --stills h1@L1,h4@L1+0.5
python3 scripts/render.py short.json --out out_short --jobs 2
```
Output is `out_short/video.mp4` (1080x1920). Title: the hook + `#shorts`. Use the
same hero and palette as the long films so the channel looks like one brand.
