# Story formula: the "What If" film

Distilled from the top uploads of the faceless what-if stickman genre (the
10x-reaction-time film at 4.7M views, the 500-IQ trilogy at 1.4M / 563K / 254K,
the time-perception trilogy at 709K / 397K). All of them follow the same pattern.
Write original stories on this pattern. Never reuse another channel's script, characters' names or plot twists.

## The premise test (do this before writing anything)

A premise works when all five are true:

1. **One personal upgrade, with a number.** "Reaction time 10x faster",
   "500 IQ", "one second feels like ten", "power level 1". The viewer imagines
   *themselves* with it. World-physics premises ("what if sound were visible",
   "what if light moved at 30 mph") and game-money premises flopped (13K–144K)
   next to personal ones.
2. **A real baseline you can state in one line.** e.g. a normal person reacts
   in about 0.25 s, most IQ tests stop at about 160, a 160 km/h pitch takes
   0.4 s to arrive. Research it, and put it in the description's "science notes".
3. **A built-in limit.** The power has a rule that makes it interesting:
   the brain got faster but the muscles didn't, the genius has to hide it, the
   slowed-down world is boring.
4. **An everyday arena and a big arena.** Small wins at home or school first,
   then a stage where everybody is watching (a final, an exam, a heist, a rescue).
5. **A moral fork.** At the climax the power gives *only you* time or
   knowledge to choose between glory and a person.

If the premise passes, it is also a series: Part 2 = "What If You Used [power]
to [goal]?", Part 3 = the final part, with a cliffhanger at the end of each.

## Beat sheet (6–9 minutes ≈ 900–1,250 spoken words)

| # | Beat | Time | What happens |
|---|------|------|--------------|
| 1 | **Cold open** | 0:00–0:30 | 2–3 quick demonstrations of the power in everyday life, *before* naming it. A bystander reacts with a single line ("How did you do that?"). |
| 2 | **The number** | 0:20–0:45 | Normal-human baseline (real stat) → "You? [absurd number]." → "So what if [title]? Here's how it works." |
| 3 | **Rules** | 0:45–1:15 | How it works in three short beats, then the limit. One measurable test that *shows* it (a ruler drop, an IQ gauge breaking, a stopwatch). |
| 4 | **Escalation montage** | 1:15–3:30 | Everyday → games → sports/systems. Each beat 8–15 s: setup with a real figure → the power → a result shown as a number on screen (21–0, 30 wins in a row, 9/10 saves). Side characters get one line each ("They think I'm cheating."). |
| 5 | **Fame and the catch** | 3:30–4:45 | People notice, test you, ban you (a real rule if one exists). Then the cost: "And there's a cost." Boredom, headaches, loneliness, having to hide it. The 500-IQ film turns this into a running "Plus: … Minus: …" list. |
| 6 | **The heart** | 4:00–5:00 | One loved person (mom, little sister, best friend, a kid in the crowd). Show a small detail that makes them real (walks home to save bus fare, keeps every drawing). |
| 7 | **The climax and the choice** | 5:00–6:15 | The biggest moment of the story, and in the same instant something only you can see. Half a second. "The trophy... or the boy." You choose the person. You lose the prize. |
| 8 | **The turn** | 6:00–6:30 | Silence → the replay / the truth comes out → the crowd stands and claps. "You lost the final. You won something bigger." |
| 9 | **Cliffhanger** | last 30–45 s | "Three days later..." A black car, a message on your screen, a door that knocks back: someone who is one step ahead of you for the first time. |
| 10 | **CTA** | last 10 s | "So what would you do with [power]? Tell us in the comments. And if you'd have [made the same choice]... hit like, and subscribe for Part Two." |

Mark chapters at beats 1, 2/3, 4, 6, 7, 9 with short, curiosity-led names
("The fly and the coffee cup", "Mom", "The call", "Three days later...").

## Line rules (how the narration sounds)

- **Second person, present tense.** "You don't even think. You just... catch it."
- **Short.** 4–14 words per sentence. Fragments are fine. One idea per sentence.
- **Ellipses are beats.** Use "..." where the voice should pause and the
  picture should land. Roughly one per 2–3 lines; more at the climax.
- **Numbers make it real.** One concrete figure per escalation beat. Spell numbers out in the
  `say` field so the voice reads them right ("a hundred and sixty kilometers").
- **Contrast pairs.** "Amazing. And awful." / "Your brain got faster. Your muscles did not."
  / "There's a World Cup every four years. There's only one of that kid."
- **Side characters speak, they don't explain.** Max one line each, usually a
  reaction or a joke. The narrator carries the story.
- **Callbacks.** Plant something early (laughing a beat late, "nothing surprises you")
  and pay it off in the last minute ("...and for the first time, you laughed right on time").
- **No lecture voice.** Science is one clause, then straight back to the story.
- **Clean.** No gore, no slurs, no real brands as villains; the audience skews 13–24.

## Pacing

- A new picture every 4–8 seconds, a new *place* every 20–40 seconds.
- Each `lines` entry in the storyboard = one or two narration sentences = one
  visual beat. A 7-minute film is about 70–110 lines across 25–45 scenes.
- Speed: about 145–160 words per minute including pauses (ElevenLabs default pace).

## Script deliverable format

Write the script as a table before building the storyboard:

| Scene | Chapter | Who | Line (captions) | On screen |
|------|---------|-----|-----------------|-----------|
| s01 | The coffee that never fell | narrator | Your friend reaches for the sugar... and his elbow hits the cup. | Kitchen, two at a table, the mug tips |

The "On screen" column then becomes `items`, `hud` and `fx` in the storyboard.
