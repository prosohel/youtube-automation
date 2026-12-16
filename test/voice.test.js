const test = require('node:test');
const assert = require('node:assert/strict');
const cfg = require('../src/config');
const { applyPronunciation, synthScene } = require('../src/voice');

test('a pronunciation fix replaces the whole word only', () => {
  const fixes = ['বাগ = বাগ্'];
  assert.equal(applyPronunciation('ভেতরে বাগ বা ডিবাগিং, বাগানে বাগ।', fixes), 'ভেতরে বাগ্ বা ডিবাগিং, বাগানে বাগ্।');
});

test('several fixes apply, Latin words match whole words, and bad lines are ignored', () => {
  const fixes = ['গণিত = গণিত্', 'AI = এআই', 'no equals sign', ' = নাম ছাড়া', 'খালি = '];
  assert.equal(applyPronunciation('গণিত আর AI, কিন্তু AIR না', fixes), 'গণিত্ আর এআই, কিন্তু AIR না');
  assert.equal(applyPronunciation('খালি থাকে', fixes), 'খালি থাকে');
});

test('no fixes leave the text unchanged', () => {
  assert.equal(applyPronunciation('গণিত', []), 'গণিত');
  assert.equal(applyPronunciation('গণিত', undefined), 'গণিত');
});

test('the voice receives the fixed text, while the scene narration stays as written', async () => {
  cfg.applySettings({ pronunciationFixes: ['গণিত = গণিত্'] });
  const heard = [];
  const provider = { fn: async (text) => heard.push(text) };
  const narration = 'গণিত বোঝার দাম কমেনি।';
  await synthScene(provider, narration, 'x.mp3');
  assert.deepEqual(heard, ['গণিত্ বোঝার দাম কমেনি।']);
  assert.equal(narration, 'গণিত বোঝার দাম কমেনি।');
  cfg.applySettings({ pronunciationFixes: [] });
});

test('synthScene maps the provider word timings onto the caption words (respelled words included)', async () => {
  // AI is respelled for the voice; the caption keeps "AI" as one word.
  cfg.applySettings({ pronunciationFixes: ['AI = এ আই'] });
  const provider = {
    fn: async (text) => {
      assert.equal(text, 'এ আই বদলাচ্ছে সব');
      return { words: [{ text: 'এ', start: 0.1 }, { text: 'আই', start: 0.3 }, { text: 'বদলাচ্ছে', start: 0.6 }, { text: 'সব', start: 1.2 }] };
    },
  };
  const out = await synthScene(provider, 'AI বদলাচ্ছে সব', 'x.mp3', '.', 0, { respell: false });
  assert.deepEqual(out.wordTimes, [0.1, 0.6, 1.2]);
  cfg.applySettings({ pronunciationFixes: [] });
});

test('a provider without word timings gives null (the captions estimate)', async () => {
  const out = await synthScene({ fn: async () => undefined }, 'এক দুই', 'x.mp3');
  assert.equal(out.wordTimes, null);
});

test('ElevenLabs: uses with-timestamps, writes the audio and skips the style tags in the alignment', async (t) => {
  const os = require('os');
  const fs = require('fs');
  const path = require('path');
  const { pickProvider } = require('../src/voice');
  const saved = { ttsProvider: cfg.ttsProvider, elevenKey: cfg.elevenKey, elevenVoiceId: cfg.elevenVoiceId, elevenModel: cfg.elevenModel, elevenStyleTags: cfg.elevenStyleTags, googleTtsKey: cfg.googleTtsKey };
  cfg.applySettings({ ttsProvider: 'elevenlabs', elevenKey: 'k', elevenVoiceId: 'voice1', elevenModel: 'eleven_v3', elevenStyleTags: '[confident]', googleTtsKey: '' });
  const sent = '[confident] এক দুই';
  const chars = [...sent];
  const realFetch = global.fetch;
  let url;
  let request;
  global.fetch = async (u, opts) => {
    url = u;
    request = JSON.parse(opts.body);
    return {
      ok: true,
      json: async () => ({
        audio_base64: Buffer.from('mp3-bytes').toString('base64'),
        alignment: { characters: chars, character_start_times_seconds: chars.map((_, i) => i / 10), character_end_times_seconds: chars.map((_, i) => (i + 1) / 10) },
      }),
    };
  };
  t.after(() => {
    global.fetch = realFetch;
    cfg.applySettings(saved);
  });
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'el-')), 'a.mp3');
  const res = await pickProvider().fn('এক দুই', file);
  assert.match(url, /\/v1\/text-to-speech\/voice1\/with-timestamps\?output_format=mp3_44100_128$/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'mp3-bytes');
  assert.equal(request.model_id, 'eleven_v3');
  assert.deepEqual(request.voice_settings, { stability: cfg.elevenStability, similarity_boost: cfg.elevenSimilarity, use_speaker_boost: true });
  // "[confident] " is 12 characters, so "এক" starts at character 12 and "দুই" at 15.
  assert.deepEqual(res.words, [{ text: 'এক', start: 1.2 }, { text: 'দুই', start: 1.5 }]);
});

test('with fallback off, a failing paid voice throws its own error instead of switching to Edge', async (t) => {
  const os = require('os');
  const fs = require('fs');
  const path = require('path');
  const voice = require('../src/voice');
  const saved = { ttsProvider: cfg.ttsProvider, elevenKey: cfg.elevenKey, elevenVoiceId: cfg.elevenVoiceId, googleTtsKey: cfg.googleTtsKey };
  cfg.applySettings({ ttsProvider: 'elevenlabs', elevenKey: 'k', elevenVoiceId: 'voice1', googleTtsKey: '' });
  const realFetch = global.fetch;
  const realWarn = console.warn;
  const warnings = [];
  global.fetch = async () => ({ ok: false, status: 401, text: async () => 'bad key' });
  console.warn = (m) => warnings.push(String(m));
  t.after(() => {
    global.fetch = realFetch;
    console.warn = realWarn;
    cfg.applySettings(saved);
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-'));
  // fallback: false rethrows the ElevenLabs error and never reaches Edge
  await assert.rejects(voice.makeVoice([{ narration: 'এক' }], dir, { fallback: false }), /ElevenLabs 401/);
  assert.equal(warnings.length, 0);
});

/* ---------- Cartesia ---------- */

/** Point the voice at Cartesia with a fake server that answers every request with `events` (SSE). */
function fakeCartesia(t, events, { status = 200, extra = {} } = {}) {
  const fields = ['ttsProvider', 'cartesiaKey', 'cartesiaVoiceId', 'cartesiaSpeed', 'language', 'elevenKey', 'elevenVoiceId', 'googleTtsKey'];
  const saved = Object.fromEntries(fields.map((k) => [k, cfg[k]]));
  cfg.applySettings({ ttsProvider: 'cartesia', cartesiaKey: 'ck', cartesiaVoiceId: 'cv1', cartesiaSpeed: 1.2, language: 'Bangla', elevenKey: '', elevenVoiceId: '', googleTtsKey: '', ...extra });
  const realFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, opts) => {
    calls.push({ url, headers: opts.headers, body: JSON.parse(opts.body) });
    return { ok: status < 300, status, text: async () => (status < 300 ? events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') : 'bad key') };
  };
  t.after(() => {
    global.fetch = realFetch;
    cfg.applySettings(saved);
  });
  return calls;
}

const tmpMp3 = () => {
  const fs = require('fs');
  const path = require('path');
  return path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'ca-')), 'a.mp3');
};
const pcm = (seconds) => Buffer.alloc(Math.round(44100 * seconds) * 2).toString('base64'); // 16-bit mono silence
const words = (list, start) => ({ type: 'timestamps', word_timestamps: { words: list, start, end: start.map((s) => s + 0.2) } });

test('Cartesia: sends the brand voice and speed, writes a playable MP3 and returns the word timings', async (t) => {
  const fs = require('fs');
  const { pickProvider, audioDuration } = require('../src/voice');
  const calls = fakeCartesia(t, [{ type: 'chunk', data: pcm(0.5) }, words(['এক'], [0.1]), { type: 'chunk', data: pcm(0.5) }, words(['দুই'], [0.6]), { type: 'done', done: true }]);
  const provider = pickProvider();
  assert.equal(provider.name, 'Cartesia sonic-3.6');
  const file = tmpMp3();
  const res = await provider.fn('এক দুই', file);

  assert.equal(calls[0].url, 'https://api.cartesia.ai/tts/sse');
  assert.equal(calls[0].headers.Authorization, 'Bearer ck');
  assert.equal(calls[0].headers['Cartesia-Version'], '2026-08-14');
  assert.deepEqual(calls[0].body, {
    model_id: 'sonic-3.6',
    transcript: 'এক দুই',
    voice: { id: 'cv1' },
    language: 'bn',
    output_format: { container: 'raw', encoding: 'pcm_s16le', sample_rate: 44100 },
    add_timestamps: true,
    generation_config: { speed: 1.2 },
  });
  assert.deepEqual(res.words, [{ text: 'এক', start: 0.1 }, { text: 'দুই', start: 0.6 }]);
  const seconds = await audioDuration(file); // both chunks, as real MP3
  assert.ok(seconds > 0.95 && seconds < 1.15, `duration ${seconds}`);
  assert.equal(fs.existsSync(`${file}.pcm`), false);
});

test('Cartesia: a language it has no code for is left out', async (t) => {
  const { pickProvider } = require('../src/voice');
  const calls = fakeCartesia(t, [{ type: 'chunk', data: pcm(0.1) }, { type: 'done' }], { extra: { language: 'Klingon' } });
  await pickProvider().fn('qapla', tmpMp3());
  assert.equal('language' in calls[0].body, false);
});

test('Cartesia: a refused key, an error event or a cut-off stream fails instead of making a short clip', async (t) => {
  const { pickProvider } = require('../src/voice');
  fakeCartesia(t, [], { status: 401 });
  await assert.rejects(pickProvider().fn('এক', tmpMp3()), /Cartesia 401: bad key/);
  fakeCartesia(t, [{ type: 'error', title: 'Voice not found', message: 'no such voice' }]);
  await assert.rejects(pickProvider().fn('এক', tmpMp3()), /Cartesia: Voice not found: no such voice/);
  fakeCartesia(t, [{ type: 'chunk', data: pcm(0.1) }]);
  await assert.rejects(pickProvider().fn('এক', tmpMp3()), /Cartesia returned incomplete audio/);
});

test('Cartesia is used only when chosen, and needs a key and a voice id', (t) => {
  const { pickProvider } = require('../src/voice');
  fakeCartesia(t, [], { extra: { ttsProvider: 'auto' } });
  assert.equal(pickProvider().edge, true);
  cfg.applySettings({ ttsProvider: 'cartesia', cartesiaVoiceId: '' });
  assert.throws(() => pickProvider(), /CARTESIA_API_KEY and CARTESIA_VOICE_ID/);
});
