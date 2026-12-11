const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Dir = require('../src/director');
const { resolveDirection, TRANSITIONS, CAMERAS } = require('../src/direction');

const opts = { directTransitions: true, directCamera: true, directSfx: true, sfx: true, format: 'shorts' };
const script = () => ({
  title: 'টাইটেল',
  kicker: null,
  scenes: [
    { narration: 'এক', headline: 'এক', visual: { type: 'icon', icon: 'Star' }, transition: 'fade', camera: 'still', sfx: [{ sound: 'pop', at: 'enter' }] },
    { narration: 'দুই', headline: 'দুই', visual: { type: 'bigNumber', value: '৫', label: 'ক' }, transition: 'fade', camera: 'still', emoji: 'fire' },
    { narration: 'তিন', headline: 'তিন', visual: { type: 'icon', icon: 'Star' }, broll: true },
  ],
});

test('the director keeps the writer\'s text and visuals and changes only transition, camera and sound cues', () => {
  const s = script();
  const res = {
    plan: 'strong open, then calm',
    scenes: [
      { transition: 'zoomThrough', camera: 'push', sfx: [{ sound: 'impact', at: 'enter' }] },
      { transition: 'fade', camera: 'drift', sfx: [] },
      { transition: 'wipe', camera: 'pan', sfx: [{ sound: 'ding', at: 'exit' }] },
    ],
  };
  const m = Dir.mergeDirection(s, res);
  assert.equal(m.script.scenes[0].transition, 'zoomThrough');
  assert.equal(m.script.scenes[0].camera, 'push');
  assert.deepEqual(m.script.scenes[0].sfx, [{ sound: 'impact', at: 'enter' }]);
  assert.deepEqual(m.script.scenes[1].sfx, []); // a quiet scene is a choice
  for (let i = 0; i < 3; i++) {
    assert.equal(m.script.scenes[i].narration, s.scenes[i].narration);
    assert.deepEqual(m.script.scenes[i].visual, s.scenes[i].visual);
  }
  assert.ok(m.changed >= 6);
  // and the result still passes the checker that the pipeline runs afterwards
  const d = resolveDirection(m.script, opts);
  assert.equal(d.scenes[0].transition, 'zoomThrough');
});

test('unknown names and unusable cues leave the writer\'s pick in place; a wrong scene count is refused', () => {
  const s = script();
  const m = Dir.mergeDirection(s, { scenes: [{ transition: 'spin', camera: 'wobble', sfx: [{ sound: 'meme', at: 'enter' }] }, null, {}] });
  assert.equal(m.script.scenes[0].transition, 'fade');
  assert.equal(m.script.scenes[0].camera, 'still');
  assert.deepEqual(m.script.scenes[0].sfx, [{ sound: 'pop', at: 'enter' }]);
  assert.equal(m.changed, 0);
  assert.equal(Dir.mergeDirection(s, { scenes: [{}] }), null);
  assert.equal(Dir.mergeDirection(s, { scenes: 'x' }), null);
  assert.equal(Dir.mergeDirection(s, null), null);
});

test('withDirection returns the script untouched when the call fails, answers rubbish, or there is nothing to direct', async () => {
  const before = JSON.stringify(script());
  assert.equal(JSON.stringify(await Dir.withDirection(script(), opts, { ask: async () => { throw new Error('boom'); } })), before);
  assert.equal(JSON.stringify(await Dir.withDirection(script(), opts, { ask: async () => ({ scenes: [] }) })), before);
  let asked = 0;
  const off = { directTransitions: false, directCamera: false, directSfx: false, sfx: false };
  assert.equal(JSON.stringify(await Dir.withDirection(script(), off, { ask: async () => { asked++; return {}; } })), before);
  const two = { ...script(), scenes: script().scenes.slice(0, 2) };
  assert.equal(await Dir.withDirection(two, opts, { ask: async () => { asked++; return {}; } }), two);
  assert.equal(asked, 0);
});

test('the prompt shows every scene with what the writer picked, the vocabulary, and the rules of rhythm', () => {
  const p = Dir.directorPrompt(script(), opts, {});
  for (const w of ['0. [icon]', '1. [bigNumber, has an emoji]', '2. [footage]', 'now: transition fade; camera still; sfx pop@enter', 'exactly 3 objects', 'vertical Short', 'hook']) assert.ok(p.includes(w), w);
  for (const t of TRANSITIONS) assert.ok(p.includes(t), t);
  for (const c of CAMERAS) assert.ok(p.includes(c), c);
});

test('the pass is wired into both pipelines and the settings, and is off by default', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  assert.match(read('server/pipeline.js'), /cfg\.directorPass && deps\.directScript/);
  assert.match(read('src/index.js'), /cfg\.directorPass/);
  assert.match(read('src/config.js'), /directorPass: \(process\.env\.DIRECTOR_PASS \|\| 'false'\)/);
  assert.match(read('server/settings.js'), /key: 'DIRECTOR_PASS'[^\n]*default: false/);
  assert.match(read('.env.example'), /^DIRECTOR_PASS=false$/m);
});
