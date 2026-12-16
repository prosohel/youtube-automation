# Visual style guide: the signature look

The story formula is learned from the genre. **The look is our own** and is
deliberately different from the reference channel (IfverseTales). Viewers
should never mistake one of these films for theirs.

| | Reference channel (don't copy) | Signature look (this skill's default) |
|---|---|---|
| Heads | Black round heads, cream dot eyes | Skin-tone heads (or candy colours), white eyes with pupils, brows, cheeks |
| Hair | Mostly none | Every character has a hairstyle and hair colour |
| Edge light | Warm or cool rim-light offset | Bold dark-ink cartoon outline, plus a soft contact shadow |
| Hero | Red hoodie | Teal hoodie `#1E9E96`, brown tuft hair (change it to your own) |
| Side cast | Hand-picked outfits | Every character automatically gets its own outfit, colours and hair |
| Palette | Purple and peach dusk | Teal and coral evening, sand interiors, midnight blues |
| Frame | 2:1 letterbox, heavy blur, dust motes | Full 16:9, light blur, no motes |
| Labels | Small white tracked caps | Condensed caps in a coral pill |
| Number reveals | Yellow heavy font | Condensed sunshine-yellow numbers with a teal label pill |
| Time skips | Black card, cream text | Coral wipe, ink text |
| Thumbnails | White and yellow heavy text, red PART badge | Tilted condensed text with a yellow tape box behind line 2, ray burst, teal circular EP badge |

`scripts/ifv_draw.py` draws all of this by default. This page says how to use it well.

## Frame

- 1920x1080, 30 fps, full 16:9 (`"letterbox": false` is the default; don't add bars).
- Light vignette (0.32) and a light background blur (`dof` 2–3) keep the characters in front.

## Characters

- `character_style` at the top of the storyboard:
  - `signature` (default): skin tones, hair, outlines.
  - `vivid`: candy-coloured heads, no hair. Good for kids or abstract topics.
  - `silhouette`: dark heads, dot eyes. Avoid it: it's close to the reference look.
- **Automatic colours:** any cast member or inline character without colours gets its own
  outfit type, outfit colour, pants, skin tone, hairstyle and hair colour, so no two
  characters in a film match. Set any of these yourself to override.
- Keep the hero identical in every scene and episode (define them once in `cast`).
  Pick your channel's signature hero colour and hair and never change them.
- Expressions (`expr`): `neutral`, `smug` (lidded eyes, half smile: the hero's
  "I've got this" look), `happy`, `shock`, `sad`, `worried`, `angry`/`determined`, `closed`.
  Blinks and lip-flap are automatic.
- Hair: `tuft short long ponytail bun grey curly spiky cap` (none = bald).
  Outfits: `hoodie jacket tee cardigan suit shirt`. Extras: `glasses`, `eyes: "dot"`.
- `outline` (colour) and `outline_width` (default 3.4) per character. Use thicker for close-ups.
  An optional `rim` colour adds a glow edge outside the outline for power moments.
- Scale: 1.0 for wide shots, 1.4–2 for medium, 3–6 for close-ups.

## Shot grammar

| Moment | Shot |
|--------|------|
| Line introduces a place | Wide, slow push-in (`zoom` 1.0 → 1.1 over the line) |
| Power activates | Close-up → `smug`; `rings` from the object; `rim` `#5CF2D6` on the hero |
| Fast action | `speed` lines + `anim` with `"ease": "out"`; `shake` on impact; `flash` on a hit |
| Number reveal | HUD `counter`, `scoreboard` or `gauge` |
| Emotional beat | `midnight` / `teal` room, `sad` or `sit_hug` pose, slow zoom |
| Time skip | `card` (coral wipe): "TWO YEARS LATER..." |
| Cliffhanger | `street` with `midnight` palette, black `car` or glowing `monitor`, `fade_out` 0.8 |

Labels: 1–3 words ("BRAIN", "0.025 S"). No burned-in subtitles.

## Palettes

Skies (`bg.palette`): `teal` (default), `coral`, `mint` (daytime), `midnight`,
plus `dusk`, `golden`, `day`, `night`, `storm`.
Rooms (`bg.room_palette`): `sand` (default), `teal`, `blush`, `cool`, `warm`, `beige`, `dark`, `green`.
Accent colours for HUD and thumbnails: teal `#1E9E96`, coral `#FF6B4A`,
sun `#FFC23C`, ink `#1B1530`, mint `#5CF2D6`.

## Background presets (`bg.type`)

`skyline`, `street`, `rooftop`, `kitchen`, `classroom`, `bedroom`, `office`,
`living`, `basement`, `room`, `stadium`, `space`, `void` (spotlight, for
explanations), `flat`, `image` (your own PNG).

## Thumbnails (`scripts/thumbnail.py`)

- The hero, huge (scale 3–4), front-facing, `smug`, a sparkle on one eye.
- `burst` rays and a `glow` behind the head.
- Headline: 2–3 words, condensed caps, tilted −4°. Line 1 is white with an ink outline;
  line 2 is ink on a sunshine-yellow tape box (line 3 would be coral).
- Teal circular `EP 2` badge for series. One supporting object if it helps (gauge, clock).
- Check it at 320x180: the words and the face must still read.
