const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const O = require('../src/dramaObjects');
const D = require('../src/dramaVisuals');
const A = require('../src/dramaAssets');
const { validateVisuals } = require('../src/graphics');
const SAMPLES = require('../src/gallerySamples');

const src = fs.readFileSync(path.join(__dirname, '../src/remotion/drama/Objects.jsx'), 'utf8');
const cast = [{ id: 'rafi', kind: 'boy', name: 'রাফি', skin: '2', color: 'blue' }, { id: 'ma', kind: 'mother', name: 'মা', skin: '2', color: 'green' }];
const check = (shot) => D.checkDramaVisual({ type: 'drama', shots: [shot] }, { cast, narration: 'ক খ গ' }).shots[0];

test('every object is drawn, stands in the same kind of spot in both files, is in the prompt and in the gallery', () => {
  const cases = [...src.matchAll(/case '(\w+)':/g)].map((m) => m[1]).sort();
  assert.deepEqual(cases, [...O.OBJECT_NAMES].sort());
  const kinds = src.slice(src.indexOf('const KIND = {'), src.indexOf('const WIDTH'));
  const drawn = Object.fromEntries([...kinds.matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]));
  for (const n of O.OBJECT_NAMES) assert.equal(drawn[n] || 'big', O.OBJECTS[n], n);
  const prompt = D.dramaPrompt('Bangla');
  const shown = new Set(SAMPLES.flatMap((s) => (s.visual.shots || []).flatMap((x) => (x.objects || []).map((o) => o.name))));
  for (const n of O.OBJECT_NAMES.filter((x) => x !== 'table')) {
    assert.ok(prompt.includes(n), `prompt: ${n}`);
    assert.ok(shown.has(n), `gallery: ${n}`);
  }
});

test('nameless and repeated objects are dropped, at most three are kept, two never share a spot', () => {
  assert.deepEqual(O.checkObjects([{ name: '!!' }, { name: 7 }, null, { name: 'frog', at: 'left' }, { name: 'frog', at: 'right' }]), [{ name: 'frog', at: 'left' }]);
  assert.equal(O.checkObjects(['frog', 'bird', 'cat', 'dog']).length, 3);
  assert.deepEqual(O.checkObjects([{ name: 'cat', at: 'left' }, { name: 'dog', at: 'left' }]).map((o) => o.at), ['left', 'right']);
  assert.notEqual(O.checkObjects([{ name: 'cat', at: 'center' }])[0].at, 'center', 'not hidden behind a single person');
  assert.equal(O.checkObjects([{ name: 'cat', at: 'center' }], { two: true })[0].at, 'center');
});

test('things for a table always have one, in the same spot; checking again changes nothing', () => {
  for (const two of [false, true]) {
    for (const list of [['snacks'], ['cat', 'dog', 'tea'], [{ name: 'tea', at: 'left' }, { name: 'table', at: 'right' }], ['snacks', 'tea', 'pencil'], ['chair', 'goat', 'hen']]) {
      const once = O.checkObjects(list, { two });
      const table = once.find((o) => o.name === 'table');
      for (const o of once.filter((x) => O.OBJECTS[x.name] === 'top')) assert.equal(o.at, table && table.at, JSON.stringify(once));
      assert.deepEqual(O.checkObjects(once, { two }), once);
    }
  }
});

test('a shot with things on the ground shows the ground; a close shot keeps only what flies', () => {
  assert.equal(check({ kind: 'person', who: 'rafi', frame: 'mid', objects: [{ name: 'frog' }] }).frame, 'full');
  assert.equal(check({ kind: 'person', who: 'rafi', frame: 'mid', objects: [{ name: 'crow' }] }).frame, 'mid');
  const close = check({ kind: 'person', who: 'rafi', frame: 'close', objects: [{ name: 'frog' }, { name: 'flyingBat', at: 'left' }] });
  assert.equal(close.frame, 'close');
  assert.deepEqual(close.objects, [{ name: 'flyingBat', at: 'left' }]);
  assert.equal('objects' in check({ kind: 'person', who: 'rafi' }), false);
});

test('objects survive a second validation and the scenery pass, which leaves their side free', async () => {
  const s = { cast, scenes: [{ narration: 'ক খ গ', headline: 'x', visual: { type: 'drama', shots: [{ kind: 'two', who: 'rafi', with: 'ma', objects: [{ name: 'goat', at: 'left' }, { name: 'bird', at: 'right' }] }] } }] };
  const once = validateVisuals(s, {});
  assert.deepEqual(validateVisuals(once, {}).scenes, once.scenes);
  const objects = structuredClone(once.scenes[0].visual.shots[0].objects);
  let prompt = '';
  const svg = '<rect x="0" y="0" width="50" height="40" fill="#fff"/>';
  const out = await A.withAssets(once, { ask: async (q) => { prompt = q.prompt; return { assets: [{ id: 'hut', svg }], placements: [{ scene: 0, shot: 0, items: [{ asset: 'hut', at: 'far-left' }, { asset: 'hut', at: 'right' }] }] }; } });
  const shot = out.scenes[0].visual.shots[0];
  assert.deepEqual(shot.objects, objects);
  assert.deepEqual(shot.items.map((i) => i.at), ['right']);
  assert.match(prompt, /already has goat \(left\)/);
});

const SVG = '<rect x="100" y="180" width="200" height="200" fill="#d9483c"/>';
const story = (...shots) => validateVisuals({ cast, title: 't', scenes: [{ narration: 'ক খ গ ঘ ঙ', headline: 'x', visual: { type: 'drama', shots } }] }, {});

test('a library object is found however it is spelt; anything else is kept to be drawn, with where it belongs', () => {
  assert.equal(O.nameOf('Cricket Bat'), 'cricketBat');
  assert.equal(O.nameOf('flying-bat'), 'flyingBat');
  assert.deepEqual(O.checkObjects([{ name: 'Clay  Pot!', at: 'left', where: 'low' }, { name: 'রিকশা', at: 'right' }]), [{ name: 'clay pot', at: 'left', where: 'low' }, { name: 'রিকশা', at: 'right', where: 'big' }]);
  assert.equal(check({ kind: 'person', who: 'rafi', objects: [{ name: 'drone', where: 'air' }] }).frame, 'mid');
});

test('every missing object is drawn once, retried when it fails, and put in each shot that names it', async () => {
  const s = story({ kind: 'person', who: 'rafi', objects: [{ name: 'rickshaw', at: 'left' }, { name: 'frog' }] }, { kind: 'two', who: 'rafi', with: 'ma', objects: [{ name: 'Rickshaw' }, { name: 'jug', where: 'top' }] });
  const asked = [];
  const ask = async ({ name, prompt }) => {
    if (name === 'set') return { assets: [], placements: [] };
    asked.push([...prompt.matchAll(/^- "(.+?)":/gm)].map((m) => m[1]));
    return { objects: [{ name: 'Rickshaw', svg: SVG, tall: 900 }, { name: 'jug', svg: asked.length === 1 ? '<script/>' : SVG, tall: 9 }, { name: 'never asked', svg: SVG, tall: 9 }] };
  };
  const out = await A.withAssets(s, { ask });
  assert.deepEqual(asked, [['rickshaw', 'jug'], ['jug']]);
  const [a, b] = out.scenes[0].visual.shots;
  const cart = a.objects.find((o) => o.name === 'rickshaw');
  assert.equal(cart.tall, O.TALL.big[2], 'held to a sane size');
  assert.deepEqual(cart.box, [100, 180, 300, 380]);
  assert.ok(b.objects.find((o) => o.name === 'rickshaw').tree && b.objects.find((o) => o.name === 'jug').tree);
  assert.ok(b.objects.some((o) => o.name === 'table'));
  assert.deepEqual(validateVisuals(out, {}).scenes, out.scenes);
});

test('what the narration names and no shot has is added and drawn; what cannot be drawn is taken out, never thrown', async () => {
  const ask = async ({ name, prompt }) => name === 'set'
    ? { assets: [], placements: [], missing: [{ scene: 0, shot: 0, name: 'clay pot', at: 'left', where: 'low' }, { scene: 0, shot: 0, name: 'goat', at: 'right', where: 'big' }, { scene: 9, shot: 0, name: 'x', where: 'low' }] }
    : { objects: prompt.includes('"clay pot"') ? [{ name: 'clay pot', svg: SVG, tall: 12 }] : [] };
  const shot = (await A.withAssets(story({ kind: 'person', who: 'rafi' }), { ask })).scenes[0].visual.shots[0];
  assert.deepEqual(shot.objects.map((o) => o.name), ['clay pot', 'goat']);
  assert.ok(shot.objects[0].tree);
  assert.equal(shot.frame, 'full');
  const bad = await A.withAssets(story({ kind: 'person', who: 'rafi', objects: [{ name: 'rickshaw' }] }), { ask: async () => { throw new Error('boom'); } });
  assert.equal('objects' in bad.scenes[0].visual.shots[0], false);
});

test('no drawing call is made when the library has everything', async () => {
  const calls = [];
  await A.withAssets(story({ kind: 'person', who: 'rafi', objects: [{ name: 'frog' }] }), { ask: async ({ name }) => { calls.push(name); return { assets: [], placements: [] }; } });
  assert.deepEqual(calls, ['set']);
});

test('a small prop drawn as scenery becomes an object, so a crowded shot cannot leave it out', async () => {
  const ask = async () => ({ assets: [{ id: 'kolsi', name: 'Clay pitcher', svg: SVG }], placements: [{ scene: 0, shot: 0, items: [{ asset: 'kolsi', at: 'far-left', size: 'small' }, { asset: 'kolsi', at: 'right', size: 'large' }] }] });
  const shot = (await A.withAssets(story({ kind: 'two', who: 'rafi', with: 'ma' }), { ask })).scenes[0].visual.shots[0];
  assert.deepEqual(shot.objects.map((o) => [o.name, o.at, o.tall]), [['clay pitcher', 'left', 24]]);
  assert.deepEqual(shot.items.map((i) => i.size), ['large']);
});
