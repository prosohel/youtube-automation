const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const cfg = require('../src/config');
const history = require('../src/history');

// Only the call to Claude is replaced: scripted answers, one per call (an Error is thrown).
let answers = [];
const asked = [];
const askJson = async (req) => {
  asked.push(req);
  const a = answers.shift();
  if (a instanceof Error) throw a;
  return a;
};
require.cache[require.resolve('../src/llm')] = { exports: { askJson } };
const M = require('../src/whatIf');
const D = require('../src/dramaVisuals');
const { writeScript, DRAMA_SHOT } = require('../src/script');
const { modeTheme, resolveStyle, themeMenu } = require('../src/style');
const { matchScenes } = require('../src/dramaMatch');
const { withAssets } = require('../src/dramaAssets');
const { findTopic } = require('../src/topics');

const SVG = '<circle cx="200" cy="200" r="150" fill="#D9483C" stroke="#101F33"/>';
const cast = [{ id: 'apni', kind: 'man', name: 'আপনি', skin: '2', color: 'teal' }];
const narration = 'এই মুহূর্তে সূর্যটা নিভে গেছে। আপনি জানেন না।';
const sunOut = { kind: 'world', place: 'space', bodies: [{ name: 'sun', size: 'huge', face: 'shocked', off: true }] };
const draft = (over = {}) => ({ title: 't', description: 'd', tags: [], cast, style: {}, scenes: [{ narration, headline: 'h', visual: { type: 'drama', shots: [sunOut] } }], ...over });
const ok = { problems: [] };
const before = { scriptMode: cfg.scriptMode, theme: cfg.theme, language: cfg.language, llmProvider: cfg.llmProvider, brandName: cfg.brandName };

test.beforeEach(() => {
  answers = [];
  asked.length = 0;
  history.setHistoryBackend({ load: () => [], save: () => {} });
  Object.assign(cfg, { scriptMode: 'whatif', theme: '', language: 'Bangla', llmProvider: 'claude-code', brandName: '' });
});
test.after(() => {
  Object.assign(cfg, before);
  history.setHistoryBackend(null);
});

test('the shots are checked, keep their person, and checking twice changes nothing', () => {
  const kinds = new Set();
  for (const { name, cast: c, narration: n, visual } of require('../src/gallerySamples').filter((s) => s.name.startsWith('whatif-'))) {
    const once = D.checkDramaVisual(visual, { cast: c, narration: n });
    assert.equal(once.shots[0].kind, visual.shots[0].kind, name);
    assert.equal(Boolean(once.shots[0].a), Boolean(visual.shots[0].who), name);
    assert.equal(once.note, visual.note, name);
    assert.equal(Boolean(once.shots[0].hero && once.shots[0].hero.tree), Boolean(visual.shots[0].hero), name);
    assert.deepEqual(D.checkDramaVisual(once, { cast: c, narration: n }), once, name);
    kinds.add(once.shots[0].kind);
  }
  assert.deepEqual([...kinds].sort(), [...M.WHATIF_KINDS].sort());
});

test('what cannot be drawn is dropped, and unknown words become safe ones', () => {
  for (const s of [{ kind: 'big' }, { kind: 'timer', seconds: 0 }, { kind: 'timer', seconds: '5' }, { kind: 'ask', items: ['ক'] }]) assert.equal(M.WHATIF_SHOT[s.kind](s), null, JSON.stringify(s));
  assert.equal(M.WHATIF_SHOT.world({ label: 'ভূত্বকের প্রায় ৪৬% অক্সিজেন ভরা' }).label, 'ভূত্বকের প্রায় ৪৬% অক্সিজেন ভরা', 'half a number is a wrong number');
  const w = M.WHATIF_SHOT.world({ place: 'narnia', effect: 'lasers', bodies: [{ name: 'pluto' }, { name: 'moon', at: 'up', face: 'evil' }], hero: { name: '  ' } });
  assert.deepEqual(w, { kind: 'world', place: 'space', effect: 'none', bodies: [{ name: 'moon', at: 'center', size: 'medium', face: 'none' }] });
});

test('everything the prompt offers is drawn, and the schema lets it through', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/remotion/drama/WhatIfShots.jsx'), 'utf8');
  const table = (name) => src.slice(src.indexOf(`const ${name} = {`), src.indexOf('};', src.indexOf(`const ${name} = {`)));
  for (const p of M.WORLDS) assert.match(table('SKY'), new RegExp(`\\b${p}: \\[`), p);
  for (const t of M.TONES) assert.match(table('TONE'), new RegExp(`\\b${t}: \\[`), t);
  for (const s of M.SIZES) for (const t of ['RADIUS', 'HERO_H', 'HERO_W']) assert.match(table(t), new RegExp(`\\b${s}:`), `${t} ${s}`);
  for (const b of M.BODIES) assert.ok(src.includes(`'${b}'`) || new RegExp(`\\b${b}: \\[`).test(table('PLANET')), b);
  for (const f of M.FACES) assert.ok(src.includes(`face === '${f}'`), f);
  for (const m of M.MOVES.filter((x) => x !== 'float')) assert.ok(src.includes(`case '${m}':`), m); // float is the default branch
  for (const e of M.EFFECTS) assert.ok(src.includes(`'${e}'`) || new RegExp(`\\b${e}:`).test(src), e);
  for (const p of ['bodies', 'hero', 'effect', 'value', 'tone', 'seconds']) assert.ok(DRAMA_SHOT.properties[p], p);
});

test('the prompt has the what-if rules and not the family drama ones; other modes do not get the shots', async () => {
  cfg.brandName = 'Factorium World';
  answers = [draft(), ok];
  await writeScript({ topic: 'সূর্য নিভে গেলে' });
  const p = asked[0].prompt;
  assert.match(p, /WHAT-IF MODE/);
  assert.doesNotMatch(p, /- DRAMA MODE\.|MATHS STORY MODE|The story is fiction/);
  for (const k of M.WHATIF_KINDS) assert.ok(p.includes(`{"kind":"${k}"`), k);
  assert.ok(p.includes('"Factorium World"'), 'the channel signs off with its own name');
  cfg.scriptMode = 'drama';
  answers = [draft()];
  await writeScript({ topic: 'x' });
  assert.match(asked[2].prompt, /- DRAMA MODE\./);
  assert.ok(!asked[2].prompt.includes('{"kind":"world"'));
});

test('an imagined premise is marked on the first picture; a possible one is not', async () => {
  answers = [draft(), ok];
  assert.equal((await writeScript({ topic: 'x' })).scenes[0].visual.note, 'কাল্পনিক পরিস্থিতি');
  answers = [draft({ premise: 'possible' }), ok];
  assert.equal((await writeScript({ topic: 'x' })).scenes[0].visual.note, undefined);
});

test('a false fact is rewritten; one that stays false is refused', async () => {
  const wrong = { problems: [{ scene: 1, wrong: 'light takes 20 minutes', right: 'about 8 minutes' }] };
  answers = [draft({ title: 'first' }), wrong, draft({ title: 'second' }), ok];
  assert.equal((await writeScript({ topic: 'x' })).title, 'second');
  assert.match(asked[2].prompt, /light takes 20 minutes\. Right: about 8 minutes/);
  answers = [draft(), wrong, draft(), wrong, draft(), wrong];
  await assert.rejects(writeScript({ topic: 'x' }), /false fact after two rewrites/);
});

test('the fact check searches the web through Claude Code, falls back without it, and never passes unchecked', async () => {
  answers = [ok];
  await M.factProblems(draft(), askJson);
  assert.deepEqual(asked[0].tools, ['WebSearch']);
  answers = [new Error('no search'), ok];
  assert.deepEqual(await M.factProblems(draft(), askJson), []);
  assert.equal(asked[2].tools, undefined);
  cfg.llmProvider = 'api';
  answers = [ok];
  await M.factProblems(draft(), askJson);
  assert.equal(asked[3].tools, undefined);
  answers = [new Error('down')];
  await assert.rejects(M.factProblems(draft(), askJson), /down/);
});

test('the big things are drawn once per name; one that cannot be drawn leaves the rest of the shot', async () => {
  const hero = (name) => ({ kind: 'world', place: 'sea', label: 'ক', hero: { name } });
  const script = { title: 't', cast, scenes: [{ narration, visual: D.checkDramaVisual({ type: 'drama', shots: [hero('Giant Shark'), hero('ghost')] }, { cast, narration }) }, { narration, visual: D.checkDramaVisual({ type: 'drama', shots: [hero('giant shark')] }, { cast, narration }) }] };
  await withAssets(script, { ask: async (req) => (asked.push(req), req.name === 'pictures' ? { pictures: [{ name: 'giant shark', svg: SVG }, { name: 'ghost', svg: '<script>x</script>' }] } : {}) });
  assert.ok(script.scenes[0].visual.shots[0].hero.tree);
  assert.deepEqual(script.scenes[1].visual.shots[0].hero.tree, script.scenes[0].visual.shots[0].hero.tree);
  assert.equal(script.scenes[0].visual.shots[1].hero, undefined);
  assert.equal(script.scenes[0].visual.shots[1].label, 'ক');
  assert.match(asked[0].prompt, /"giant shark"/);
});

test('the scene check knows the what-if shots and keeps the "imagined" sign when it rewrites', async () => {
  const script = { title: 't', cast, scenes: [{ narration, visual: { ...D.checkDramaVisual({ type: 'drama', shots: [{ kind: 'person', who: 'apni', place: 'home' }] }, { cast, narration }), note: 'কাল্পনিক পরিস্থিতি' } }] };
  await matchScenes(script, { ask: async (req) => (asked.push(req), asked.length === 1 ? { scenes: [{ scene: 0, problem: 'the sun is not shown', shots: [sunOut] }] } : { scenes: [] }) });
  assert.match(asked[0].prompt, /WHAT-IF SHOTS/);
  assert.equal(script.scenes[0].visual.shots[0].kind, 'world');
  assert.equal(script.scenes[0].visual.note, 'কাল্পনিক পরিস্থিতি');
});

test('its own topics and its own look, which no other mode gets', async () => {
  answers = [{ candidates: [], best: { topic: 'x' } }];
  await findTopic();
  assert.match(asked[0].prompt, /What if\?/);
  assert.ok(asked[0].prompt.includes(M.TOPIC_BANK[0]));
  assert.equal(modeTheme('whatif'), 'paper-whatif');
  assert.ok(!themeMenu().includes('paper-whatif'));
  for (let i = 0; i < 40; i++) assert.notEqual(resolveStyle({}, { seed: i }).theme.id, 'paper-whatif');
  assert.ok(D.isDramaMode('whatif'));
});

test('the scene check cannot bring in a number after the facts were checked', async () => {
  const make = () => ({ title: 't', cast, scenes: [{ narration, visual: D.checkDramaVisual({ type: 'drama', shots: [{ kind: 'big', value: '−৭৩°' }] }, { cast, narration }) }] });
  const run = async (value) => {
    const script = make();
    let n = 0;
    await matchScenes(script, { ask: async () => (n++ ? { scenes: [] } : { scenes: [{ scene: 0, problem: 'x', shots: [{ kind: 'big', value, tone: 'cold' }] }] }) });
    return script.scenes[0].visual.shots[0];
  };
  assert.equal((await run('−১০০°')).value, '−৭৩°');
  assert.equal((await run('−73°')).tone, 'cold', 'the same number in other digits is no new number');
});

test('instant design is told the film is cut paper, and the "imagined" sign is drawn over bespoke scenes too', () => {
  const { designPrompt } = require('../src/design');
  const base = { dir: 'd', isShort: true, fps: 30, sceneCount: 8, language: 'Bangla', drama: true };
  assert.match(designPrompt({ ...base, whatIf: true }), /"WHAT IF\?" SCIENCE FILM in layered cut paper/);
  assert.doesNotMatch(designPrompt(base), /cut paper/);
  const visuals = fs.readFileSync(path.join(__dirname, '../src/remotion/Visuals.jsx'), 'utf8');
  assert.match(visuals, /<PremiseNote text=\{visual\.note\}/);
});
