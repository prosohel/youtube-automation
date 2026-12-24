const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cfg = require('../src/config');
const { VOICES, STORY_KIND, MOOD_TAG, deliveryOf, splitScene, planCast } = require('../src/characterVoices');
const { KINDS, MOODS } = require('../src/dramaVisuals');
const { CHARACTERS } = require('../src/storyVisuals');
const { pickProvider, castVoices, synthScene } = require('../src/voice');

const two = (say, sayBy = 'a', more = {}) => ({ kind: 'two', a: { kind: 'mother', mood: 'sad' }, b: { kind: 'boy', mood: 'angry' }, say, sayBy, ...more });
const drama = (narration, ...shots) => ({ narration, visual: { type: 'drama', shots } });
const brief = (parts) => parts.map((p) => [p.kind, p.text]);

test('every drama character but the baby has a voice, every story character maps to one, tags name real moods', () => {
  const kinds = VOICES.map((v) => v.kind);
  assert.deepEqual([...kinds].sort(), KINDS.filter((k) => k !== 'baby').sort());
  for (const c of CHARACTERS) assert.ok(kinds.includes(STORY_KIND[c]), c);
  for (const m of Object.keys(MOOD_TAG)) assert.ok(MOODS.includes(m), m);
  const { DESIGN, playsOf } = require('../src/design-voices');
  assert.deepEqual(Object.keys(DESIGN).flatMap(playsOf).sort(), [...kinds].sort(), 'one designed voice for each');
  for (const [kind, [, line]] of Object.entries(DESIGN)) assert.ok(line.length >= 100, kind); // ElevenLabs needs 100+
});

test('a quote goes to the one who says it in the bubble; the rest is the narrator, and nothing is lost', () => {
  const s = drama('মা বললেন, "কাঁদিস না বাবা।" রাফি চিৎকার করল, “আমি পারব না!”। সবাই চুপ।', two('কাঁদিস না বাবা', 'a', { at: 0 }), two('আমি পারব না', 'b', { at: 5 }));
  const parts = splitScene(s);
  assert.deepEqual(parts.map((p) => p.kind), ['', 'mother', '', 'boy', '']);
  assert.equal(parts.map((p) => p.text).join(''), s.narration);
  assert.equal(parts[1].mood, 'sad');
  assert.equal(parts[3].mood, 'angry');
});

test('a bubble cut short still matches; other words use the talking shot on screen; no talking shot = narrator', () => {
  assert.equal(splitScene(drama('সে বলল, "তুমি আমাকে একবার শুধু বিশ্বাস করো মা"', two('তুমি আমাকে একবার শুধু…', 'b')))[1].kind, 'boy');
  assert.equal(splitScene(drama('সে বলল, "যাও এখান থেকে"', two('দূর হও', 'b', { at: 0 })))[1].kind, 'boy');
  assert.deepEqual(brief(splitScene(drama('খাতায় লেখা "ফেল" শব্দটা', { kind: 'person', a: { kind: 'boy' } }))), [['', 'খাতায় লেখা "ফেল" শব্দটা']]);
});

test('every feeling is heard, and old or tired people speak slowly unless the feeling is quick', () => {
  for (const m of MOODS.filter((x) => x !== 'neutral')) assert.ok(MOOD_TAG[m], m);
  assert.equal(deliveryOf({ kind: 'boy', mood: 'neutral' }), '');
  assert.equal(deliveryOf({ kind: 'boy', mood: 'angry' }), '[angry]');
  assert.equal(deliveryOf({ kind: 'grandma', mood: 'neutral' }), '[slowly]');
  assert.equal(deliveryOf({ kind: 'grandpa', mood: 'love' }), '[warmly] [slowly]');
  assert.equal(deliveryOf({ kind: 'grandpa', mood: 'angry' }), '[angry]');
  assert.equal(deliveryOf({ kind: 'man', mood: 'tired' }), '[tired] [slowly]');
});

test('a character without a voice is read by the narrator, and no voiced character means no cast', () => {
  const s = drama('মা বললেন, "এসো।"', two('এসো'));
  assert.equal(planCast([s], { boy: 'x' }), null);
  const plan = planCast([s, { narration: 'শেষ।' }], { mother: 'M' });
  assert.deepEqual(plan.voices, { mother: 'M' });
  assert.equal(plan.scenes.length, 2);
  assert.notEqual(plan.id, planCast([s], { mother: 'M2' }).id);
  assert.equal(plan.id, planCast([s], { mother: 'M', boy: 'unused' }).id);
});

test('story mode: quotes go to the speaker; a whole scene in their own words needs no quotes', () => {
  const v = { type: 'scene', character: 'elder', line: 'সৎ থাকো বাবা', speaker: 'main' };
  assert.deepEqual(splitScene({ narration: 'দাদু বললেন, "সৎ থাকো বাবা।"', visual: v }).map((p) => p.kind), ['', 'grandpa']);
  assert.deepEqual(splitScene({ narration: 'সৎ থাকো বাবা।', visual: v }).map((p) => p.kind), ['grandpa']);
  assert.deepEqual(splitScene({ narration: 'সৎ থাকো বাবা।', visual: { ...v, speaker: undefined } }).map((p) => p.kind), ['']);
});

test('ElevenLabs: one dialogue request per scene, word times across voices, an unknown voice left to the narrator', async (t) => {
  const keep = { ttsProvider: cfg.ttsProvider, elevenKey: cfg.elevenKey, elevenVoiceId: cfg.elevenVoiceId, elevenModel: cfg.elevenModel, elevenStyleTags: cfg.elevenStyleTags, characterVoices: cfg.characterVoices };
  const realFetch = global.fetch;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-'));
  t.after(() => {
    Object.assign(cfg, keep);
    global.fetch = realFetch;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  Object.assign(cfg, { ttsProvider: 'elevenlabs', elevenKey: 'k', elevenVoiceId: 'N', elevenModel: 'eleven_v3', elevenStyleTags: '[confident]', characterVoices: { mother: 'M', boy: 'GONE' } });
  const { elevenStability, elevenSimilarity } = cfg;
  const sent = [];
  global.fetch = async (url, opts = {}) => {
    if (/\/voices\//.test(url)) return { status: /GONE/.test(url) ? 404 : 200 };
    const body = JSON.parse(opts.body);
    sent.push({ url, body });
    const characters = [...body.inputs.map((i) => i.text).join('')];
    return { ok: true, json: async () => ({ audio_base64: 'AAAA', alignment: { characters, character_start_times_seconds: characters.map((_, i) => i / 10) } }) };
  };
  const scenes = [drama('মা বললেন, "এসো বাবা।"সে গেল', two('এসো বাবা')), drama('সে বলল, "না"', two('না', 'b'))];
  const provider = pickProvider();
  const logs = [];
  const cast = await castVoices(provider, scenes, (m) => logs.push(m));
  assert.deepEqual(cast.kinds, ['mother']);
  assert.match(logs[0], /boy/);
  const { wordTimes } = await synthScene(provider, scenes[0].narration, path.join(dir, 'a.mp3'), dir, 0, { respell: false, cast });
  assert.match(sent[0].url, /text-to-dialogue\/with-timestamps/);
  assert.deepEqual(sent[0].body.inputs, [{ text: '[confident] মা বললেন, ', voice_id: 'N' }, { text: '[sad] "এসো বাবা।"', voice_id: 'M' }, { text: '[confident] সে গেল', voice_id: 'N' }]);
  assert.deepEqual(sent[0].body.settings, { stability: elevenStability, similarity: elevenSimilarity }); // the brand's own voice settings stay
  assert.equal(wordTimes.length, scenes[0].narration.split(/\s+/).length);
  assert.equal(wordTimes[0], 1.2); // the tag is not a word

  cfg.elevenModel = 'eleven_multilingual_v2'; // cannot do dialogue: one voice
  assert.equal(await castVoices(pickProvider(), scenes), null);
});
