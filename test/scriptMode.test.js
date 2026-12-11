const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cfg = require('../src/config');
const M = require('../src/scriptMode');
const S = require('../server/settings');
const { freshRedis, closeAll } = require('./helpers/redis');
const { fakeDeps } = require('./helpers/fakeDeps');
const store = require('../server/store');
const { runVideoJob } = require('../server/pipeline');

test.after(closeAll);
const tmpOut = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mode-'));

/** Runs fn with cfg fields set, then puts them back. */
async function withCfg(patch, fn) {
  const before = Object.fromEntries(Object.keys(patch).map((k) => [k, cfg[k]]));
  Object.assign(cfg, patch);
  try {
    return await fn();
  } finally {
    Object.assign(cfg, before);
  }
}

test('auto is a Script mode option with a readable label', () => {
  const spec = S.SETTINGS_SCHEMA.find((s) => s.key === 'SCRIPT_MODE');
  assert.ok(spec.options.includes('auto'));
  assert.equal(spec.optionLabels.auto, 'Auto (Claude picks)');
  assert.equal(S.videoOverrides({ SCRIPT_MODE: 'auto' }).SCRIPT_MODE, 'auto', 'one video can ask for it too');
  assert.ok(!M.MODES.includes('auto'));
});

test('essay is only offered to a video of 5 minutes or more', async () => {
  assert.deepEqual(M.allowedModes(3), ['idea', 'story', 'drama']);
  assert.deepEqual(M.allowedModes(7), ['idea', 'story', 'drama', 'essay']);
  await withCfg({ targetMinutes: 3 }, async () => {
    const out = await M.pickScriptMode({}, { ask: async () => ({ mode: 'essay', why: 'x' }), phone: async () => null });
    assert.equal(out, 'idea', 'a 3-minute video cannot be an essay');
  });
});

test('tutorial is offered only while a phone is connected', async () => {
  assert.deepEqual(M.allowedModes(3, true), ['idea', 'story', 'drama', 'tutorial']);
  const ask = async () => ({ mode: 'tutorial', why: 'a phone how-to' });
  assert.equal(await M.pickScriptMode({}, { ask, phone: async () => 'emulator-5554' }), 'tutorial');
  assert.equal(await M.pickScriptMode({}, { ask, phone: async () => null }), 'idea', 'no phone: not allowed');
  assert.equal(await M.pickScriptMode({}, { ask, phone: async () => { throw new Error('no adb'); } }), 'idea', 'a broken check is no phone');
  const seen = [];
  await M.pickScriptMode({ topic: 'Turn on dark theme' }, { ask: async (a) => (seen.push(a.prompt), { mode: 'idea' }), phone: async () => 'x' });
  assert.match(seen[0], /- tutorial:/);
  assert.match(seen[0], /goal a person does on an Android phone/);
});

test('the pick is one of the modes whatever Claude answers, and a failed call gives idea', async () => {
  assert.equal(await M.pickScriptMode({}, { ask: async () => ({ mode: ' Drama ', why: 'a school story' }), phone: async () => null }), 'drama');
  assert.equal(await M.pickScriptMode({}, { ask: async () => ({ mode: 'auto' }), phone: async () => null }), 'idea');
  assert.equal(await M.pickScriptMode({}, { ask: async () => null, phone: async () => null }), 'idea');
  assert.equal(await M.pickScriptMode({}, { ask: async () => { throw new Error('boom'); }, phone: async () => null }), 'idea');
});

test('the prompt carries the topic, the recent modes and only the allowed modes', async () => {
  await withCfg({ targetMinutes: 3 }, async () => {
    const p = M.modePrompt({ topic: 'Dark mode', recent: ['drama', 'idea'], allowed: M.allowedModes() });
    assert.match(p, /Dark mode/);
    assert.match(p, /drama, idea/);
    assert.ok(!p.includes('- essay:') && !p.includes('- tutorial:'));
    assert.match(M.modePrompt({ topic: '', recent: [], allowed: M.MODES }), /pick the mode first/);
  });
});

test('auto: Claude picks the mode before the topic, the pick is saved, and a Retry keeps it', async () => {
  await withCfg({ scriptMode: 'auto' }, async () => {
    const r = await freshRedis();
    const outDir = tmpOut();
    const calls = [];
    const seen = [];
    const deps = fakeDeps(calls, { outDir });
    deps.pickScriptMode = async (input) => {
      calls.push('pick');
      seen.push(input);
      return 'drama';
    };
    const find = deps.findTopic;
    deps.findTopic = async (c) => {
      calls.push(`modeAtTopic:${cfg.scriptMode}`);
      return find(c);
    };
    const v = await store.createVideo(r, {});
    const done = await runVideoJob(v.id, { redis: r, deps, outDir });
    assert.equal(done.status, 'ready');
    assert.equal(done.scriptMode, 'drama');
    assert.ok(calls.indexOf('pick') < calls.indexOf('modeAtTopic:drama'), 'the mode is known when the topic is found');
    assert.deepEqual(seen[0], { topic: '', recent: [] });
    assert.match(done.log.join('\n'), /Script mode: drama/);

    // a later run of the same video (a fresh config, as the worker sets one per job) keeps the pick and never asks again
    cfg.scriptMode = 'auto';
    const again = [];
    const deps2 = fakeDeps(again, { outDir });
    deps2.pickScriptMode = async () => { again.push('pick'); return 'story'; };
    await store.updateVideo(r, v.id, { done: { topic: true }, status: 'queued' });
    await runVideoJob(v.id, { redis: r, deps: deps2, outDir });
    assert.ok(!again.includes('pick'));
    assert.equal(cfg.scriptMode, 'drama');
  });
});

test('auto with a given topic picks the mode from that topic, and recent modes of the brand are passed on', async () => {
  await withCfg({ scriptMode: 'auto' }, async () => {
    const r = await freshRedis();
    const outDir = tmpOut();
    const older = await store.createVideo(r, { topic: 'a' });
    await store.updateVideo(r, older.id, { scriptMode: 'story', done: { topic: true } });
    const seen = [];
    const deps = fakeDeps([], { outDir });
    deps.pickScriptMode = async (input) => { seen.push(input); return 'idea'; };
    const v = await store.createVideo(r, { topic: 'নিজের টপিক' });
    await runVideoJob(v.id, { redis: r, deps, outDir });
    assert.equal(seen[0].topic, 'নিজের টপিক');
    assert.deepEqual(seen[0].recent, ['story']);
  });
});

test('a fixed mode is never changed or asked about', async () => {
  await withCfg({ scriptMode: 'story' }, async () => {
    const r = await freshRedis();
    const outDir = tmpOut();
    const deps = fakeDeps([], { outDir });
    deps.pickScriptMode = async () => { throw new Error('must not be called'); };
    const v = await store.createVideo(r, {});
    const done = await runVideoJob(v.id, { redis: r, deps, outDir });
    assert.equal(done.status, 'ready');
    assert.equal(done.scriptMode, undefined);
    assert.equal(cfg.scriptMode, 'story');
  });
});

test('auto picks tutorial: the topic is found as a phone how-to and the goal is recorded on the emulator', async () => {
  await withCfg({ scriptMode: 'auto' }, async () => {
    const r = await freshRedis();
    const outDir = tmpOut();
    const calls = [];
    const deps = fakeDeps(calls, { outDir });
    deps.pickScriptMode = async () => 'tutorial';
    const find = deps.findTopic;
    deps.findTopic = async (c) => (calls.push(`modeAtTopic:${cfg.scriptMode}`), find(c));
    const v = await store.createVideo(r, {});
    const done = await runVideoJob(v.id, { redis: r, deps, outDir });
    assert.equal(done.scriptMode, 'tutorial');
    assert.ok(calls.includes('modeAtTopic:tutorial'), 'topics are proposed as phone how-tos');
    assert.ok(done.emulator && done.emulator.goal === done.topicInfo.topic, 'the topic is the goal recorded on the phone');
  });
});
