---
name: whatif-stickman-video
description: Make faceless "What If" stickman animated films (6–9 min) and vertical YouTube Shorts end to end, covering premise, script, storyboard JSON, voiceover, render, captions, thumbnail, title, description and chapters.
---

# What-If stickman films

This skill makes 6–9 minute YouTube films in the "What If" stickman genre
(e.g. *What If Your Reaction Time Was 10x Faster?*: 4.7M views). The **story formula**
comes from studying that genre. The **look is the skill's own signature style**, deliberately
unlike the reference channel: skin-tone characters with hair, real eyes and a bold ink
outline; automatic unique colours for every character; teal and coral palettes; full
16:9 framing; and its own label, card and thumbnail design. The narration is
second-person and present tense. Each film builds from a real number to a moral choice and ends on a cliffhanger.
Everything is drawn in code, so a full film renders in a few minutes on a laptop.

Read these before starting. Each one is short:
- `references/story-formula.md`: premise test, the 10-beat structure, line rules (**always**)
- `references/visual-style.md`: the signature look (and what not to copy), characters, palettes, thumbnails
- `references/storyboard-format.md`: the JSON the renderer reads (**before writing it**)
- `references/packaging.md`: what performs, topic bank, titles, description template
- `references/shorts.md`: vertical 9:16 Shorts (formula, safe zones, captions) (**for any Short**)

## Setup (once)

```bash
pip install cairocffi opencv-python-headless numpy pillow   # add --break-system-packages if pip asks
pip install piper-tts        # only for the free offline voice
# ffmpeg and ffprobe must be on PATH
```

## Long film or Short?

- **Long film (default):** 6–9 min, 16:9, chapters, thumbnail. Follow the workflow below.
- **Short:** 30–55 s, 9:16. Set `"format": "short"` and follow `references/shorts.md`
  (same workflow, shorter script, no thumbnail or chapters; captions are burned in).
  Starting point: `examples/sample_short.json`. A good habit is one Short per long film,
  used as its teaser.

## Workflow

1. **Premise.** Run the five-point premise test in `story-formula.md`. Look up
   the real baseline numbers (web search) and note them for the description's
   science notes. If the person gave only a vague idea, offer 3 titles from the
   topic bank pattern and pick the strongest.
2. **Script.** Write the beat table (Scene / Chapter / Who / Line / On screen)
   following the 10 beats and the line rules: 900–1,250 words, 25–45 scenes,
   cold open first, number reveal by 0:45, the choice at around 5:00,
   cliffhanger and comment CTA at the end. Show the script to the person before
   building. It is the cheapest place to change the story. (If they're away,
   go ahead and say so.)
3. **Storyboard.** Copy `examples/sample_storyboard.json` and turn each row into a
   scene: `lines` from the script, then `bg`, `items` (cast + props), `hud`,
   `camera`, `fx`. Tie every action to line times (`"L1+0.4"`), not seconds.
   Keep one `cast` entry per recurring character so they look the same throughout.
   Fix the hero's colours and hair explicitly. Leave side characters empty (`{}`)
   so each one gets its own automatic colours.
   Check it: `python3 scripts/render.py sb.json --out out --timeline`.
4. **Voice.**
   - Best: ElevenLabs (the person's own voice clone, if they have one):
     `ELEVENLABS_API_KEY=... python3 scripts/tts.py sb.json --engine elevenlabs`
     with voice ids in the storyboard's `voices` map.
   - Free and offline: `python3 scripts/tts.py sb.json --engine piper`
     (default narrator `en_US-ryan-high`, downloaded once to ~/.cache).
   - Use the `say` field for spelling the voice should read differently from the captions
     ("a hundred and sixty kilometers per hour" vs "160 km/h").
5. **Check stills before the full render.** Render the 4–6 busiest moments
   (`--stills s03@L1+1.2,s12@L0e,...`), look at every PNG, and fix overlaps, off-screen
   props, faces hidden by arms, unreadable labels.
6. **Render once:** `python3 scripts/render.py sb.json --out out --jobs 2`.
   About 3–5 min for an 8-minute film at 1080p. To fix one scene, use
   `--only s07` (re-encodes that scene and rejoins).
7. **Thumbnail:** copy `examples/sample_thumbnail.json`, set the 2–3 word headline,
   `python3 scripts/thumbnail.py thumb.json`. Look at it at small size.
8. **Package:** title, description (template in `packaging.md`, chapters from
   `out/chapters.txt`), `out/captions.srt` for upload, pinned-comment question,
   and the Part 2 title if it's a series.

Deliver `video.mp4`, `thumbnail.png`, `captions.srt` and the description text.

## Retention checklist (run it on the script and on the stills)

- First 5 seconds: the power is *shown*, not explained. No logo, no intro.
- A visible number (counter, scoreboard, gauge, label) at least once a minute.
- A new image every 4–8 s; a new place every 20–40 s; no static shot longer than one line.
- Every 60–90 s an escalation or a reversal ("But there's a cost.").
- One callback planted early and paid off at the end.
- The last 30 s open a new question (cliffhanger), then the CTA. No long outro.
- Fonts: Anton (condensed) for labels, numbers, cards and thumbnails; Archivo Black for props. Both are bundled. Keep labels 1–3 words.

## Rules

- Make original stories, characters and titles. Learn the *formula* from other
  channels, never their scripts, characters' names, twists, channel art or thumbnails.
- Keep the signature look. Don't switch back to black heads, red hoodies, rim-lit
  silhouettes, 2:1 letterbox or white/yellow thumbnail text: that is the reference channel's identity.
- Keep it suitable for 13+: no gore, no real people or brands as villains.
- Never animate existing film, comic, game or TV characters, or recreate their trailers or posters
  (e.g. Marvel or DC heroes and villains). Make an original team, villain and title in the signature look instead.
- Science numbers must be real and checkable. Put them in the description's science notes.
- Bengali: labels, cards, captions and thumbnails switch to a Bangla font by themselves
  (Nirmala UI on Windows; Noto Sans Bengali Bold on Linux if it is at one of the paths in
  `BANGLA_FONTS` in `ifv_draw.py`, otherwise set `"font"`). Voice it with ElevenLabs:
  `tts.py ... --engine elevenlabs --model eleven_v3` (Piper has no Bengali voice).
- Other non-Latin scripts: set `"font"` to a font file that covers the script.

## Files

- `scripts/render.py`: storyboard → scenes → film, audio mix, captions, chapters
- `scripts/ifv_draw.py`: characters, poses, expressions, props, backgrounds (extend here)
- `scripts/tts.py`: ElevenLabs or Piper voiceover, writes `audio` into the storyboard
- `scripts/thumbnail.py`: 1280x720 thumbnail
- `scripts/score.py`: licence-free synthesised music (trailer, tense or calm), timed to the scenes
- `examples/`: a 4-scene long film, a 6-scene Short, a 48-second original superhero trailer
  (`sample_trailer.json`: title cards, hero intros, a villain with glowing eyes, capes, masks, score), and a thumbnail spec
- `assets/fonts/`: Archivo Black and Anton (SIL Open Font License)
