// "What if?" science Shorts (SCRIPT_MODE=whatif, "যদি এমন হতো?"): one impossible (or barely possible) thing has already
// happened and "you" live through it. Claude does all of it: the topic, the script, the people, the scenes, the pictures.
//
// It is told with the drama's machinery (cast, shots that cut on the voice, src/dramaVisuals.js) in a paper-cut look
// (theme paper-whatif). This file holds what the drama does not have: the sky-to-seabed world shots with faces on the sun and
// the moon, the giant number, the countdown and the closing question; the big thing each story needs, drawn to order; the
// story rules (from the owner's bangla-whatif-short skill); and the fact check: a script with a false fact is not made.

const WHATIF_KINDS = ['world', 'big', 'timer', 'ask'];
const WORLDS = ['space', 'sky', 'night', 'sea', 'deepsea', 'ice', 'desert', 'lava', 'city', 'village', 'dark'];
const BODIES = ['sun', 'moon', 'earth', 'mars', 'jupiter', 'saturn', 'venus', 'star', 'blackhole'];
const FACES = ['smile', 'shocked', 'sad', 'dead', 'none'];
const SIZES = ['small', 'medium', 'large', 'huge'];
const SIDES = ['left', 'center', 'right'];
const MOVES = ['float', 'still', 'rise', 'fall', 'near', 'cross', 'shake', 'spin'];
const EFFECTS = ['none', 'snow', 'rain', 'bubbles', 'embers', 'dust'];
const TONES = ['cold', 'hot', 'dark', 'bright', 'gold'];
const LIMIT = { value: 12, label: 26, text: 36, item: 12, items: 3, bodies: 3, hero: 60, note: 24, seconds: 86400 };
const LABEL_FITS = 38; // what a sign still holds (its letters shrink): a label a little over the limit asked for is never cut
const MAX_HEROES = 8; // different big things drawn for one video
const PER_CALL = 3; // drawn by one call; the calls run side by side

const log = (...a) => require('./util').log(...a);
const clip = (v, max) => require('./graphics').clip(typeof v === 'number' ? String(v) : v, max); // lazily: graphics.js requires dramaVisuals.js
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);

/* ---------- the shots ---------- */

/** The big thing of a world shot: { name, at, size, move } and, once drawn, its checked { tree, box }. */
function checkHero(h) {
  if (!h || typeof h !== 'object' || typeof h.name !== 'string') return null;
  const name = h.name.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, LIMIT.hero).trim();
  if (!name) return null;
  const d = h.tree ? require('./dramaAssets').drawing(h.tree) : null;
  return { name, at: oneOf(h.at, SIDES, 'center'), size: oneOf(h.size, SIZES, 'large'), move: oneOf(h.move, MOVES, 'float'), ...(d || {}) };
}

function checkBodies(list) {
  const out = [];
  for (const b of Array.isArray(list) ? list : []) {
    if (!b || typeof b !== 'object' || !BODIES.includes(b.name) || out.length >= LIMIT.bodies) continue;
    out.push({ name: b.name, at: oneOf(b.at, SIDES, 'center'), size: oneOf(b.size, SIZES, 'medium'), face: oneOf(b.face, FACES, 'none'), ...(b.off === true ? { off: true } : {}) });
  }
  return out;
}

/** The what-if shots, cleaned (null: dropped). src/dramaVisuals.js adds the person of a world shot. */
const WHATIF_SHOT = {
  world(s) {
    const out = { kind: 'world', place: oneOf(s.place, WORLDS, 'space'), effect: oneOf(s.effect, EFFECTS, 'none') };
    const bodies = checkBodies(s.bodies);
    if (bodies.length) out.bodies = bodies;
    const hero = checkHero(s.hero);
    if (hero) out.hero = hero;
    const label = clip(s.label, LABEL_FITS);
    if (label) out.label = label;
    return out;
  },
  big(s) {
    const value = clip(s.value, LIMIT.value);
    return value ? { kind: 'big', value, label: clip(s.label, LABEL_FITS), tone: oneOf(s.tone, TONES, 'dark') } : null;
  },
  timer(s) {
    if (!Number.isInteger(s.seconds) || s.seconds < 1 || s.seconds > LIMIT.seconds) return null;
    return { kind: 'timer', seconds: s.seconds, label: clip(s.label, LABEL_FITS), tone: oneOf(s.tone, TONES, 'gold') };
  },
  ask(s) {
    const text = clip(s.text, LIMIT.text);
    const items = (Array.isArray(s.items) ? s.items : []).map((t) => clip(t, LIMIT.item)).filter(Boolean).slice(0, LIMIT.items);
    return text ? { kind: 'ask', text, items, tone: oneOf(s.tone, TONES, 'gold') } : null;
  },
};

const isBangla = (language) => /bangla|bengali|বাংলা/i.test(language || '');

/** The small sign on the first picture that says the situation is imagined; a premise that can really happen has none. */
function markPremise(script, language) {
  const first = script.scenes && script.scenes[0];
  if (script.premise === 'possible' || !first || !first.visual || typeof first.visual !== 'object') return script;
  const note = isBangla(language) ? 'কাল্পনিক পরিস্থিতি' : 'Imagined situation';
  return { ...script, scenes: [{ ...first, visual: { ...first.visual, note } }, ...script.scenes.slice(1)] };
}

/* ---------- the big things, drawn to order ---------- */

const HERO_SCHEMA = {
  type: 'object',
  properties: { pictures: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, svg: { type: 'string' } }, required: ['name', 'svg'] } } },
  required: ['pictures'],
};

const heroPrompt = (script, names) => `You are the paper-cut artist of a short animated "What if?" science film. Draw each of these ${names.length} things, every one of them: each is the main picture of its shot, seen big on a phone.

FILM: ${script.title || ''}
THINGS:
${names.map((n) => `- "${n}"`).join('\n')}

For each return: name (exactly as above) and svg (SVG markup, no <svg> wrapper needed):
- A 400 x 400 box, the thing as big as fits, its lowest point at y=380 and centred at x=200, in its real proportions. Only the thing itself: no ground, sky, shadow or background rectangle, no letters or digits. An animal or a vehicle faces RIGHT.
- Layered cut paper: big flat shapes over each other, a lighter and a darker piece of the same colour for depth, clear strong colours. Main shapes have the outline stroke="#101F33" stroke-width="4" stroke-linejoin="round".
- Use ONLY these elements: g, rect, circle, ellipse, path, polygon, polyline, line. Colours as hex in fill / stroke attributes. NOT allowed (they are dropped): gradients, filters, defs, style, text, image, use, animation, class, url(...).
- 12 to 60 elements: recognisable at a glance and true to how the thing really looks. Nothing thinner than about 8 units. Suitable for a 13 year old: no blood, no gore.`;

const worldShots = (script) => ((script && script.scenes) || []).flatMap((s) => (s && s.visual && Array.isArray(s.visual.shots) ? s.visual.shots : [])).filter((sh) => sh && sh.kind === 'world' && sh.hero);

/** Draws the hero of every world shot, once per name; what failed is asked for once more, then left out. Never throws (except "Stop"). */
async function drawHeroes(script, askJson) {
  const shots = worldShots(script);
  const wanted = [...new Set(shots.filter((sh) => !sh.hero.tree).map((sh) => sh.hero.name))].slice(0, MAX_HEROES);
  const done = new Map();
  for (let round = 0; round < 2 && done.size < wanted.length; round++) {
    const left = wanted.filter((n) => !done.has(n));
    const parts = [];
    for (let i = 0; i < left.length; i += PER_CALL) parts.push(left.slice(i, i + PER_CALL));
    await Promise.all(parts.map(async (part) => {
      try {
        const res = await askJson({ prompt: heroPrompt(script, part), schema: HERO_SCHEMA, name: 'pictures', description: 'The drawn main pictures of a what-if film', maxTokens: 16000, timeoutSec: 300 });
        for (const p of Array.isArray(res && res.pictures) ? res.pictures : []) {
          const name = String((p && p.name) || '').trim().toLowerCase();
          const d = part.includes(name) ? require('./dramaAssets').drawing(p.svg) : null;
          if (d) done.set(name, d);
        }
      } catch (e) {
        require('./cancel').throwIfStopped?.();
        log(`What if: a drawing call failed: ${e.message}`);
      }
    }));
  }
  for (const sh of shots) {
    if (done.has(sh.hero.name) && !sh.hero.tree) sh.hero = { ...sh.hero, ...done.get(sh.hero.name) };
    else if (!sh.hero.tree) delete sh.hero;
  }
  if (wanted.length) {
    const lost = wanted.filter((n) => !done.has(n));
    log(`What if: drew ${[...done.keys()].join(', ') || 'none'}${lost.length ? `; could not draw ${lost.join(', ')}` : ''}`);
  }
  return script;
}

/* ---------- are the facts right? ---------- */

const REVIEW_SCHEMA = {
  type: 'object',
  properties: { problems: { type: 'array', items: { type: 'object', properties: { scene: { type: 'integer' }, wrong: { type: 'string' }, right: { type: 'string' } }, required: ['scene', 'wrong', 'right'] } } },
  required: ['problems'],
};

/** What a shot says on screen, for the reviewer: words and numbers only. */
const onScreen = (s) => ((s.visual && s.visual.shots) || []).filter(Boolean).map(({ kind, value, label, seconds, text, items, bodies, hero, place }) => ({ kind, place, value, label, seconds, text, items, bodies: Array.isArray(bodies) ? bodies.map((b) => b && b.name) : undefined, hero: hero && hero.name }));

const reviewPrompt = (script, search) => `You check the science of a short "What if?" video before it is published. The premise itself is imagined ("the Sun went out", "you fell into Jupiter") and is allowed; the CONSEQUENCES and every number, time, temperature, distance, name and cause must be what science says would follow.
${search ? 'Search the web for every number and every surprising claim, and trust space agencies, universities, encyclopaedias and textbooks.\n' : ''}List in "problems" ONLY things that are definitely wrong, or a number that good sources clearly contradict or that has no source at all: scene, wrong (what is said), right (the corrected fact, or "say it without a number" when sources disagree). A sensible rounding ("about eight minutes"), a joke, a feeling, the closing question and simplified wording are not problems. Also list anything a child could copy and get hurt by. No problems: an empty list.

TITLE: ${script.title || ''}
DESCRIPTION: ${script.description || ''}
${(script.scenes || []).map((s, i) => `Scene ${i + 1}\nvoice: ${s.narration}\nscreen: ${JSON.stringify(onScreen(s))}`).join('\n')}`;

/**
 * What is false in a what-if script, [] when nothing. Through Claude Code the reviewer searches the web; on an API key
 * (no search there), or when the search run fails, it answers from what it knows. When that fails too, the stage fails.
 */
async function factProblems(script, askJson, { search = require('./config').llmProvider !== 'api' } = {}) {
  const ask = (web) => askJson({ prompt: reviewPrompt(script, web), schema: REVIEW_SCHEMA, name: 'submit_review', description: 'Submit the fact check.', maxTokens: 4000, ...(web ? { tools: ['WebSearch'], timeoutSec: 420 } : {}) });
  let res;
  if (search) {
    try {
      res = await ask(true);
    } catch (e) {
      require('./cancel').throwIfStopped?.();
      log(`Fact check: the web search failed (${e.message.slice(0, 160)}); checking without it`);
    }
  }
  const searched = Boolean(res);
  if (!res) res = await ask(false);
  const problems = (Array.isArray(res && res.problems) ? res.problems : []).filter((p) => p && p.wrong).map((p) => `scene ${p.scene}: ${p.wrong}. Right: ${p.right}`);
  log(`Fact check (${searched ? 'with web search' : 'without web search'}): ${problems.length ? `${problems.length} problem${problems.length === 1 ? '' : 's'}` : 'nothing wrong'}`);
  return problems;
}

/* ---------- the prompts ---------- */

// Topics that suit the format, best first (the owner's topic bank). Claude may take one or find one like them.
const TOPIC_BANK = [
  'পাঁচ সেকেন্ডের জন্য অক্সিজেন চলে গেলে', 'আজ রাতে চাঁদটা না উঠলে', 'আপনি বৃহস্পতি গ্রহে পড়ে গেলে', 'আপনি ব্ল্যাক হোলে পড়ে গেলে',
  'পৃথিবীর মাধ্যাকর্ষণ পাঁচ সেকেন্ড বন্ধ থাকলে', 'চোরাবালিতে পা আটকে গেলে', 'বঙ্গোপসাগরে মেগালোডন ফিরে এলে', 'আপনি পৃথিবীর শেষ মানুষ হলে',
  'কক্সবাজারের সাগর এক ঘণ্টা শুকিয়ে গেলে', 'বাংলাদেশে এক দিন তুষারপাত হলে', 'দেশের সব মশা আজ রাতে উধাও হলে', 'সুন্দরবন না থাকলে ঘূর্ণিঝড়ে কী হতো', 'ঢাকার সবাই একসাথে লাফ দিলে', 'বর্ষা এক বছর না এলে',
  'শনির মতো পৃথিবীরও বলয় থাকলে', 'আকাশে দুটো সূর্য থাকলে', 'মঙ্গলে আপনার জন্ম হলে', 'শুক্র গ্রহে পাঁচ সেকেন্ড দাঁড়ালে', 'পৃথিবী উল্টো দিকে ঘুরলে', 'এক দিন চব্বিশ ঘণ্টার বদলে ছয় ঘণ্টা হলে',
  'আপনি আর কখনো না ঘুমালে', 'শরীরের সব হাড় এক মিনিট না থাকলে', 'চোখের পলক না পড়লে', 'আপনার ছায়া না থাকলে',
  'বরফ গরম হলে', 'প্লেনের সব যাত্রী একসাথে লাফ দিলে', 'সাগরের পানি মিঠা হয়ে গেলে', 'পৃথিবী থেকে সব শব্দ হারিয়ে গেলে', 'গাছেরা হাঁটতে পারলে', 'মানুষ মাত্র এক দিন বাঁচলে',
];

const topicRules = () => `This channel makes short "What if?" science films ("যদি এমন হতো?"): ONE absurd change to ONE familiar thing, and what science says would follow, told as if it is happening to the viewer right now. Propose 8 distinct topics: topic = the event in a few words, in the audience language; angle = the surprise nobody expects near the end (true science); hook = the first spoken sentence: the thing has ALREADY happened, present tense (e.g. "এই মুহূর্তে সূর্যটা নিভে গেছে।"); searchQuery = what a curious viewer would type.
What works best: YOU are in it; a clock (five seconds, one day); the Sun, planets, black holes, giant animals; a place nobody survives; a premise a child understands in one line; a Bangladeshi setting nobody else has. Weakest: technology and AI. Each needs at least three consequences that are established science and can be DRAWN.
Topics that fit, best first (take an unused one or find one in the same spirit, in your own words): ${TOPIC_BANK.join('; ')}.
Never: war, politics, religion, real people, disease or medical advice, anything a child could copy and get hurt. The idea of "what if" is free, but never follow another channel's script or title.`;

/** The shots only this mode has, for the script prompt and the scene check. */
const whatIfShots = () => `  WHAT-IF SHOTS (kinds only this mode has; use them in most scenes, they are the show). Shot fields:
  - {"kind":"world","place":"space","bodies":[{"name":"sun","at":"left","size":"large","face":"shocked","off":true}],"hero":{"name":"megalodon shark with open mouth","at":"right","size":"huge","move":"near"},"who":"apni","mood":"scared","pose":"head","effect":"snow","label":"১ সপ্তাহ পর"}: a paper-cut picture of anywhere from space to the sea floor. Everything but "place" is optional: use only what the sentence needs, and never an empty place.
    place: ${WORLDS.join('|')} (sky: open day sky over fields; night: the same under stars; sea: the surface, waves; deepsea: under water; ice: a frozen world; lava: a burning world; city / village: Bangladesh by day; dark: total darkness).
    bodies (max ${LIMIT.bodies}): name ${BODIES.join('|')}; face ${FACES.join('|')} (the sun, the moon and planets have feelings: use it); size ${SIZES.join('|')}; at ${SIDES.join('|')}; "off": true makes it go dark during the shot.
    hero: the ONE big thing the sentence is about that is not a body or a cast member (a giant shark, an oxygen molecule, a cracked bridge, a frozen ship, a human skeleton, a volcano on the sea floor). It is drawn for this video from "name": plain English, max ${LIMIT.hero} characters, exactly what must be seen. The same name gives the same picture. move: ${MOVES.join('|')} (near: comes at the viewer; cross: moves across). Never a landscape, a sea, waves, a sky or a street: the place already draws that. At most ${MAX_HEROES} different heroes in the video.
    who + mood + pose: a cast member in the picture (in space and under water they float). effect: ${EFFECTS.join('|')}. label: a short sign (max ${LIMIT.label} characters): a time, a place or a name.
  - {"kind":"big","value":"−৭৩°","label":"ভূপৃষ্ঠের গড় তাপমাত্রা","tone":"cold"}: one giant number or one or two giant words (value max ${LIMIT.value} characters), for the blow that must land ("সব শেষ?", "না!"). tone: ${TONES.join('|')}.
  - {"kind":"timer","seconds":5,"label":"অক্সিজেন ফিরবে","tone":"hot"}: a big clock counting down from "seconds" (whole seconds) while the voice speaks.
  - {"kind":"ask","text":"কাকে ফোন করবেন?","items":["মা","বন্ধু","???"],"tone":"gold"}: the closing question with 2-3 answers as cards (text max ${LIMIT.text}, each item max ${LIMIT.item} characters).`;

const whatIfRules = (language, castAndShots, brand = '') => `- WHAT-IF MODE ("যদি এমন হতো?"). A paper-cut science film: one impossible thing has already happened and the viewer lives through it. Hold them from the first second to the last. The beats:
  1. 0-3 s: the thing HAS happened, now, present tense: "এই মুহূর্তে সূর্যটা নিভে গেছে।" No greeting, no "in today's video", no channel name.
  2. An odd gap: you do not know yet, nothing seems wrong.
  3. The first blow.
  4. Three steps, each worse than the last, each with a time or a checked number ("এক সপ্তাহ পর...", "এক বছর পর...").
  5. A false ending: "সব শেষ? না।" (two "big" shots). It ENDS its scene: the next sentence starts a new scene, so the word has time to land. The same for any shot that covers only one or two words: put it last in its scene.
  6. The surprise nobody expects, true and a little hopeful.
  7. A question the viewer answers with a person or a choice (an "ask" shot), "কমেন্টে লিখুন।", then one short line asking them to subscribe${brand ? ` and the channel's name, "${brand}", written as it is spoken` : ''}.
- LINES: 2 to 7 words each, spoken ${isBangla(language) ? 'Bangla, "আপনি", present tense' : 'language, "you", present tense'}. A scene is 2 to 4 such lines. Every line must be something you can draw: if you cannot picture it, cut it. Numbers are said in words; digits go on screen. No "..." inside a line. The narrator tells it: quote nobody unless one short line of dialogue truly helps.${isBangla(language) ? ' The phrase is always "যদি এমন হতো", never "যদি হতো".' : ''}
- FACTS: the premise is imagined, everything that follows from it is real science. Use a number only when you are sure of it and sources agree; otherwise say it without one. Keep cause and effect right (with no Sun the Moon goes dark too). It is checked afterwards. Suitable for a 13 year old: no gore, nothing a child could copy and get hurt. No war, politics, religion, real people or medical advice.
- Give a top-level "premise": "imagined" when it cannot really happen, "possible" when it can (quicksand).
- CAST for this mode: only 1-3 people, whatever the drama rules below say: the first is "you" ({"id":"apni","kind":"man" or "woman",...}), then at most two the story needs (a mother, a friend, a small child).
- PICTURES: a new picture every 2-3 seconds, with a new place or colour each time: day, night, ice, sea, fire. No empty shot, no picture twice. What the voice says is what is seen, at that word.
${castAndShots}
${whatIfShots()}
`;

/** The digits a shot puts on screen ("−৭৩°" -> 73), for the guard below. */
const numbersOn = (shots) => (shots || []).flatMap((s) => (s ? [s.value, s.seconds, s.label, s.text, ...(Array.isArray(s.items) ? s.items : [])] : []))
  .flatMap((v) => String(v ?? '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).match(/\d+(?:[.,]\d+)*/g) || []);
/** Whether a rewrite of a scene's shots shows a number the fact-checked shots did not have. */
const addsNumbers = (was, now) => {
  const known = new Set(numbersOn(was));
  return numbersOn(now).some((n) => !known.has(n));
};

/** Added to the instant design prompt (src/design.js): the look and the limits of a what-if film. */
const designRules = (isShort) => `
THIS IS A "WHAT IF?" SCIENCE FILM in layered cut paper, not a room drama. These rules come before the drama rules where they differ:
- The look: flat paper pieces over each other, each with ONE offset darker copy as its shadow, torn-paper edges for ground and sky, the brief's theme colours (ink #101F33, cream #F6EBD3, gold #F7C948, red #D9483C, green #7DB56C, teal #2E7E8C). Suns, moons and planets may have a simple face. No gradients, no blur, no photo-realism. ref/remotion/drama/WhatIfShots.jsx is the house style: read it first.
- Design the scenes whose stock shots are "world": the event itself, a chain of cause and effect, a camera that travels (from the sky to the sea floor, from space to one street). Each is "full": true. Leave scenes whose shots are mostly "big", "timer" or "ask" alone.
- The facts are checked: show no number, unit, name or claim that the narration or the stock shots do not have. Cause and effect stay right (no Sun: no light on the Moon either).
- ${isShort ? 'Keep y=90 to y=190 free of anything important in scene 0' : 'Keep the top 90 px of scene 0 free'}: the pipeline draws the "imagined situation" sign there.
`;

/** Added to the script prompt when a draft had a false fact. */
const fixPrompt = (script, problems) => `

YOUR PREVIOUS DRAFT HAD FALSE FACTS. Write the whole script again, keeping what was good, with every one of these put right in the voice, on screen, in the title and in the description (when in doubt, say it without a number):
${problems.map((p) => `- ${p}`).join('\n')}
The previous draft:
${JSON.stringify({ title: script.title, premise: script.premise, cast: script.cast, scenes: (script.scenes || []).map((s) => ({ narration: s.narration, visual: s.visual })) })}`;

module.exports = {
  WHATIF_KINDS, WHATIF_SHOT, WORLDS, BODIES, FACES, SIZES, SIDES, MOVES, EFFECTS, TONES, LIMIT, TOPIC_BANK,
  markPremise, drawHeroes, heroPrompt, factProblems, reviewPrompt, fixPrompt, topicRules, whatIfShots, whatIfRules, addsNumbers, designRules,
};
