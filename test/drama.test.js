const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../src/dramaVisuals');
const { validateVisuals } = require('../src/graphics');

const read = (f) => fs.readFileSync(path.join(__dirname, '../src/remotion', f), 'utf8');

const cast = [
  { id: 'sumaiya', kind: 'girl', name: 'সুমাইয়া', skin: '2', color: 'pink' },
  { id: 'ma', kind: 'mother', name: 'মা', skin: '2', color: 'green' },
];
const narration = 'পাঁচ মাস একসাথে পড়লাম, বান্ধবী মেডিকেলে আর আমি নাই!';

test('every shot kind the checker accepts has a case in the drama renderer', () => {
  const src = read('drama/index.jsx');
  const cases = [...src.matchAll(/case '(\w+)':/g)].map((m) => m[1]).sort();
  assert.deepEqual(cases, [...D.SHOT_KINDS, ...require('../src/mathStory').MATH_KINDS, ...require('../src/whatIf').WHATIF_KINDS].sort());
});

test('every place is drawn and every kind of person has clothes and hair', () => {
  const places = read('drama/Places.jsx');
  for (const p of D.PLACES.filter((x) => x !== 'plain')) assert.match(places, new RegExp(`'${p}'`), `place ${p}`);
  const people = read('drama/People.jsx');
  for (const k of D.KINDS) assert.match(people, new RegExp(`'${k}'`), `kind ${k}`);
  for (const pose of D.POSES) assert.match(people, new RegExp(`\\b${pose}: \\[`), `pose ${pose}`);
});

test('every outfit is drawn, the two outfit lists agree, and every mood changes the face', () => {
  const people = read('drama/People.jsx');
  const list = people.match(/export const OUTFITS = \[([^\]]*)\]/)[1].match(/'(\w+)'/g).map((x) => x.slice(1, -1));
  assert.deepEqual(list, D.OUTFITS);
  const body = people.slice(people.indexOf('const Body = ('), people.indexOf('/* ---------- one person'));
  for (const o of D.OUTFITS.filter((x) => x !== 'shirt')) assert.match(body, new RegExp(`case '${o}':`), `outfit ${o}`); // shirt is the default branch
  const mouths = people.slice(people.indexOf('function mouthShape'), people.indexOf('const Mouth ='));
  for (const m of D.MOODS.filter((x) => x !== 'neutral')) assert.match(mouths, new RegExp(`\\b${m}:`), `mood ${m}`);
});

test('a cast member keeps their outfit; an unknown outfit is dropped (their usual clothes)', () => {
  const c = D.checkCast([{ id: 'a', kind: 'man', name: 'ক', outfit: 'lungi' }, { id: 'b', kind: 'girl', name: 'খ', outfit: 'spacesuit' }]);
  assert.equal(c[0].outfit, 'lungi');
  assert.equal('outfit' in c[1], false);
  const v = D.checkDramaVisual({ type: 'drama', shots: [{ kind: 'person', who: 'a', pose: 'sit', mood: 'laugh' }] }, { cast: c, narration });
  assert.equal(v.shots[0].a.outfit, 'lungi');
  assert.equal(v.shots[0].a.pose, 'sit');
  assert.equal(v.shots[0].a.mood, 'laugh');
});

test('the drama theme exists, is never picked at random and never offered to other videos', () => {
  const themes = require('../src/remotion/themes.json');
  assert.equal(themes['drama-bd'].family, 'drama');
  const { resolveStyle, themeMenu, modeTheme } = require('../src/style');
  assert.equal(modeTheme('drama'), 'drama-bd');
  assert.equal(modeTheme('story'), 'vox-story');
  assert.ok(!themeMenu().includes('drama-bd'));
  for (let i = 0; i < 40; i++) assert.notEqual(resolveStyle({}, { seed: i }).theme.id, 'drama-bd');
  assert.notEqual(resolveStyle({ theme: 'drama-bd' }, { seed: 1 }).theme.id, 'drama-bd');
  assert.equal(resolveStyle({}, { seed: 1, forceTheme: 'drama-bd' }).theme.id, 'drama-bd');
});

test('the cast is copied into each shot; an unknown id falls back to the first person', () => {
  const v = D.checkDramaVisual(
    { type: 'drama', shots: [{ kind: 'two', who: 'ma', with: 'sumaiya', mood: 'sad', withMood: 'cry', withPose: 'face', say: 'কাঁদিস না', sayBy: 'with' }] },
    { cast, narration }
  );
  const s = v.shots[0];
  assert.equal(s.kind, 'two');
  assert.deepEqual(s.a, { kind: 'mother', name: 'মা', skin: '2', color: 'green', mood: 'sad', pose: 'stand' });
  assert.deepEqual(s.b, { kind: 'girl', name: 'সুমাইয়া', skin: '2', color: 'pink', mood: 'cry', pose: 'face' });
  assert.equal(s.sayBy, 'b');
  const lost = D.checkDramaVisual({ type: 'drama', shots: [{ kind: 'person', who: 'nobody' }] }, { cast, narration });
  assert.equal(lost.shots[0].a.name, 'সুমাইয়া');
});

test('cues become word indexes; a missing cue sits between its neighbours; shots stay in order', () => {
  const words = narration.split(/\s+/);
  const v = D.checkDramaVisual(
    {
      type: 'drama',
      shots: [
        { kind: 'text', text: 'এক' },
        { kind: 'text', text: 'দুই', cue: 'বান্ধবী' },
        { kind: 'text', text: 'তিন', cue: 'নেই-এমন-শব্দ' },
        { kind: 'text', text: 'চার', cue: 'নাই!' },
      ],
    },
    { cast, narration }
  );
  const ats = v.shots.map((s) => s.at);
  assert.equal(ats[0], 0);
  assert.equal(words[ats[1]], 'বান্ধবী');
  assert.equal(words[ats[3]], 'নাই!');
  assert.ok(ats[1] < ats[2] && ats[2] < ats[3], JSON.stringify(ats));
});

test('a cue never lands on a short word it merely starts with (মা, না)', () => {
  const words = 'মা বললেন না নাদিয়ার মায়ের কথা'.split(' ');
  assert.equal(D.cueIndex(words, 'নাদিয়ার', 0), 3);
  assert.equal(D.cueIndex(words, 'মায়ের', 0), 4);
  assert.equal(D.cueIndex(words, 'মা', 0), 4); // after the cut at 0: the next word that starts with মা
  assert.equal(D.cueIndex(words, 'কথাটা', 0), 5); // a small ending on the cue still finds its word
  assert.equal(D.cueIndex(words, 'নেই', 0), -1);
});

test('a cue that comes back before the previous cut is not allowed to run backwards', () => {
  const v = D.checkDramaVisual(
    { type: 'drama', shots: [{ kind: 'text', text: 'ক' }, { kind: 'text', text: 'খ', cue: 'আমি' }, { kind: 'text', text: 'গ', cue: 'পাঁচ' }] },
    { cast, narration }
  );
  const ats = v.shots.map((s) => s.at);
  for (let i = 1; i < ats.length; i++) assert.ok(ats[i] > ats[i - 1], JSON.stringify(ats));
});

test('bad shots are dropped and an empty scene still shows the main person', () => {
  const v = D.checkDramaVisual({ type: 'drama', shots: [{ kind: 'chat', messages: [] }, { kind: 'laser' }, 'x'] }, { cast, narration });
  assert.equal(v.shots.length, 1);
  assert.equal(v.shots[0].kind, 'person');
  assert.equal(v.shots[0].a.name, 'সুমাইয়া');
});

test('screen shots keep their text clipped and their numbers checked', () => {
  const chat = D.SHOT.chat({ who: 'sumaiya', messages: [{ me: true, text: 'ক'.repeat(200) }, { text: '' }] }, D.checkCast(cast));
  assert.equal(chat.messages.length, 1);
  assert.ok(chat.messages[0].text.length <= D.LIMIT.msg);
  assert.equal(D.SHOT.clock({ time: '25:00' }), null);
  assert.equal(D.SHOT.clock({ time: '23:05' }).time, '23:05');
  const cal = D.SHOT.calendar({ month: 'অক্টোবর', marks: [0, 4, 40, '7', 5.5] });
  assert.deepEqual(cal.marks, [4, 7]);
  const res = D.SHOT.results({ header: 'ফলাফল', rows: [{ name: 'ক' }, { name: 'খ', ok: false }], mark: 9 });
  assert.equal(res.mark, -1);
  assert.equal(res.rows[1].ok, false);
});

test('validateVisuals hands each drama scene the script cast and its own narration', () => {
  const script = {
    cast,
    scenes: [{ narration, headline: 'x', visual: { type: 'drama', shots: [{ kind: 'person', who: 'ma' }, { kind: 'person', who: 'sumaiya', cue: 'আমি' }] } }],
  };
  const out = validateVisuals(script, {});
  const shots = out.scenes[0].visual.shots;
  assert.equal(shots[0].a.kind, 'mother');
  assert.equal(narration.split(/\s+/)[shots[1].at], 'আমি');
});

test('checking a checked scene again changes nothing (render:test, redo and re-renders re-check stored scripts)', () => {
  const script = {
    cast,
    scenes: [{ narration, headline: 'x', visual: { type: 'drama', shots: [
      { kind: 'two', who: 'ma', with: 'sumaiya', mood: 'angry', withMood: 'cry', pose: 'point', withPose: 'face', say: 'কেন?', sayBy: 'with', tag: true },
      { kind: 'person', who: 'sumaiya', mood: 'shocked', pose: 'hold', hold: 'book', frame: 'close', cue: 'আমি' },
      { kind: 'chat', who: 'ma', messages: [{ me: true, text: 'হ্যালো' }] },
      { kind: 'split', who: 'ma', with: 'sumaiya', withMood: 'sleep', label: 'মা', withLabel: 'ঘুমে' },
    ] } }],
  };
  const once = validateVisuals(script, {});
  const twice = validateVisuals(once, {});
  assert.deepEqual(twice.scenes, once.scenes);
});

test('the drama prompt names every kind, colour, mood, pose, place and shot', () => {
  const p = D.dramaPrompt('Bangla');
  for (const w of [...D.KINDS, ...D.COLORS, ...D.OUTFITS, ...D.MOODS, ...D.POSES, ...D.PLACES, ...D.SHOT_KINDS]) assert.ok(p.includes(w), w);
});

test('the server pipeline forces the mode theme like the CLI', () => {
  const src = fs.readFileSync(path.join(__dirname, '../server/pipeline.js'), 'utf8');
  assert.match(src, /modeTheme = require\('\.\.\/src\/style'\)\.modeTheme\(cfg\.scriptMode\)/);
  assert.match(src, /resolveStyle\(script\.style \|\| \{\}, \{ forceTheme: modeTheme \}\)/);
});

test('every gallery sample shows the people it names (a cast past the limit would swap them), and every kind and job outfit has one', () => {
  const samples = require('../src/gallerySamples').filter((s) => s.visual.type === 'drama');
  const seen = new Set();
  for (const s of samples) {
    const ids = D.checkCast(s.cast).map((c) => c.id);
    for (const shot of s.visual.shots) for (const id of [shot.who, shot.with].filter(Boolean)) {
      assert.ok(ids.includes(id), `${s.name}: ${id}`);
      const c = s.cast.find((x) => x.id === id);
      seen.add(c.kind).add(c.outfit);
    }
  }
  for (const x of [...D.KINDS, 'teacher', 'doctor', 'police', 'shopkeeper']) assert.ok(seen.has(x), x);
});

test('a held baby is carried in both arms, by the first person of a two shot, the same when checked again', () => {
  for (const shot of [{ kind: 'person', who: 'ma', pose: 'stand', hold: 'baby' }, { kind: 'two', who: 'ma', with: 'sumaiya', hold: 'baby', withPose: 'wave' }]) {
    const once = D.checkDramaVisual({ type: 'drama', shots: [shot] }, { cast, narration });
    assert.equal(once.shots[0].a.pose, 'hold');
    assert.equal(once.shots[0].hold, 'baby');
    if (once.shots[0].b) assert.equal(once.shots[0].b.pose, 'wave');
    assert.deepEqual(D.checkDramaVisual(once, { cast, narration }), once);
  }
});
