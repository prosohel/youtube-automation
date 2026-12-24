const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const cfg = require('../src/config');
const history = require('../src/history');

// Only the call to Claude is replaced: scripted answers, one per call.
let answers = [];
const asked = [];
require.cache[require.resolve('../src/llm')] = { exports: { askJson: async (req) => { asked.push(req); return answers.shift(); } } };
const M = require('../src/mathStory');
const D = require('../src/dramaVisuals');
const { writeScript, SCRIPT_SCHEMA } = require('../src/script');
const { modeTheme, resolveStyle, themeMenu, LINE_THEMES } = require('../src/style');
const THEMES = require('../src/remotion/themes.json');

const cast = [{ id: 'dadi', kind: 'grandma', name: 'দাদি', skin: '2', color: 'black' }];
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', 'remotion', 'drama', f), 'utf8');
const draft = (...lines) => ({ title: 't', description: 'd', tags: [], cast, style: {}, scenes: [{ narration: 'ছয়টি আমের দাম কত', headline: 'h', visual: { type: 'drama', shots: [{ kind: 'sum', lines }] } }] });

test.beforeEach(() => {
  answers = [];
  asked.length = 0;
  history.setHistoryBackend({ load: () => [], save: () => {} });
  cfg.applySettings({ scriptMode: 'mathstory', theme: '' });
});
test.after(() => {
  cfg.applySettings({ scriptMode: 'idea' });
  history.setHistoryBackend(null);
});

test('a false equation is caught; true ones, unit facts and rounded answers are not', () => {
  for (const bad of ['৬ × ২০ = ১৩০ টাকা', '$\\frac{৩}{৪} \\times ২০ = ১৬$', '৫০০ × ২০% = ১২০', '১,২০০ − ৩০০ = ১০০০', '(২ + ৩) × ৪ = ১৪', '১০ ÷ ৩ = ৩.৪']) assert.ok(M.wrongSum(bad), bad);
  for (const ok of ['৬টি আম = ৬ × ২০ = ১২০ টাকা', '১ ডজন = ১২টি', '২ ডজন = ২ × ১২ = ২৪', '$\\frac{৩}{৪} \\times ২০ = ১৫$', '১০ ÷ ৩ = ৩.৩৩', '১,০০,০০০ ÷ ৪ = ২৫,০০০', '৫০০ − ২০% = ৪০০', '৬ × ৮ = ?', 'দাম: ৬ × ২০ = ১২০ টাকা', 'ক্ষেত্রফল = দৈর্ঘ্য × প্রস্থ']) assert.equal(M.wrongSum(ok), null, ok);
});

test('a sum carried on to the next line is checked too, and a script with no sum is refused', () => {
  assert.deepEqual(M.sumProblems(draft('৬টি আম = ৬ × ২০', '= ১২০ টাকা')), []);
  assert.match(M.sumProblems(draft('৬টি আম = ৬ × ২০', '= ১৪০ টাকা'))[0], /scene 1: .*120, not 140/);
  const none = draft('x');
  none.scenes[0].visual.shots = [{ kind: 'text', text: 'ক' }];
  assert.match(M.sumProblems(none)[0], /no "sum" shot/);
});

test('the writer gets its mistakes back and writes again; a clean draft costs one review', async () => {
  answers = [draft('৬ × ২০ = ১৩০'), draft('৬ × ২০ = ১২০'), { solution: '120', problems: [] }];
  const script = await writeScript({ topic: 'ঐকিক নিয়ম' });
  assert.equal(script.scenes[0].visual.shots[0].lines[0], '৬ × ২০ = ১২০');
  assert.equal(asked.length, 3);
  assert.match(asked[1].prompt, /PREVIOUS DRAFT HAD MISTAKES[\s\S]*120, not 130/);
  assert.match(asked[2].prompt, /First solve the story's problem yourself/);
});

test('a script whose maths stays wrong is never used', async () => {
  const wrong = { solution: '120', problems: [{ scene: 1, wrong: 'the voice says 130', right: '120' }] };
  answers = [draft('৬ × ২০ = ১২০'), wrong, draft('৬ × ২০ = ১২০'), wrong, draft('৬ × ২০ = ১২০'), wrong];
  await assert.rejects(() => writeScript({ topic: 'x' }), /still wrong after two rewrites/);
});

test('the maths shots are offered in this mode only, and the rules teach', async () => {
  answers = [draft('২ + ২ = ৪'), { solution: '4', problems: [] }, draft('২ + ২ = ৪')];
  await writeScript({ topic: 'x' });
  assert.match(asked[0].prompt, /MATHS STORY MODE/);
  assert.doesNotMatch(asked[0].prompt, /- DRAMA MODE\./);
  for (const k of M.MATH_KINDS) assert.ok(asked[0].prompt.includes(`{"kind":"${k}"`), k);
  assert.match(asked[0].prompt, /"\$\\\\frac\{৩\}\{৪\}\$"/, 'TeX is shown as it must be written inside JSON');
  cfg.applySettings({ scriptMode: 'drama' });
  await writeScript({ topic: 'x' });
  assert.match(asked[2].prompt, /- DRAMA MODE\./);
  assert.ok(!asked[2].prompt.includes('{"kind":"sum"'));
});

test('maths shots are checked, keep who explains them, and checking twice changes nothing', () => {
  const samples = require('../src/gallerySamples').filter((s) => s.name.startsWith('math-'));
  const kinds = new Set();
  for (const { name, cast: c, narration, visual } of samples) {
    const once = D.checkDramaVisual(visual, { cast: c, narration });
    assert.equal(once.shots[0].kind, visual.shots[0].kind, name);
    assert.equal(Boolean(once.shots[0].a), Boolean(visual.shots[0].who), name);
    assert.deepEqual(D.checkDramaVisual(once, { cast: c, narration }), once, name);
    kinds.add(once.shots[0].kind);
  }
  for (const k of M.MATH_KINDS) assert.ok(kinds.has(k), k);
  const bad = [{ kind: 'sum', lines: ['ক'.repeat(60)] }, { kind: 'count', groups: [{ n: 99 }] }, { kind: 'parts', parts: [{ total: 4, shaded: 5 }] }, { kind: 'figure', shape: 'star', sides: ['১'] }];
  for (const s of bad) assert.equal(M.MATH_SHOT[s.kind](s), null, s.kind);
});

test('everything the prompt offers is drawn, and the schema lets it through', () => {
  const shots = read('MathShots.jsx');
  for (const t of M.THINGS.filter((x) => x !== 'ball')) assert.ok(shots.includes(`case '${t}':`), t);
  for (const f of M.FIGURES) assert.match(shots, new RegExp(`${f}: \\(\\) =>`), f);
  for (const k of M.MATH_KINDS) assert.ok(read('index.jsx').includes(`case '${k}':`), k);
  const props = SCRIPT_SCHEMA.properties.scenes.items.properties.visual.properties.shots.items.properties;
  for (const p of ['lines', 'thing', 'groups', 'take', 'answer', 'shape', 'parts', 'sides']) assert.ok(props[p], p);
});

test('a maths story takes turns between the line looks, keeps a picked one, and no other mode gets them', () => {
  assert.deepEqual([...LINE_THEMES].sort(), ['line-color', 'line-green', 'line-yellow']);
  for (const id of LINE_THEMES) assert.equal(THEMES[id].family, 'drama');
  history.setHistoryBackend({ load: () => [{ theme: 'line-green' }, { theme: 'line-yellow' }], save: () => {} });
  assert.equal(modeTheme('mathstory'), 'line-color');
  history.setHistoryBackend({ load: () => [{ theme: 'line-color' }, { theme: 'line-green' }, { theme: 'line-yellow' }], save: () => {} });
  assert.equal(modeTheme('mathstory'), 'line-color', 'the one unused for longest');
  cfg.applySettings({ theme: 'line-green' });
  assert.equal(modeTheme('mathstory'), 'line-green');
  cfg.applySettings({ theme: 'neon' });
  assert.ok(LINE_THEMES.includes(modeTheme('mathstory')), 'a pinned theme that cannot draw the shots is not used');
  cfg.applySettings({ theme: '' });
  assert.equal(modeTheme('drama'), 'drama-bd');
  for (const id of LINE_THEMES) assert.ok(!themeMenu().includes(id));
  for (let i = 0; i < 40; i++) assert.ok(!THEMES[resolveStyle({}, { seed: i }).theme.id].line);
});
