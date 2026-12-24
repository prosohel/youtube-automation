/*
 * A voice of its own for every character of a drama, a maths story or a story video.
 *
 * The narrator is the brand's own ElevenLabs voice. The words a character says are quoted inside the narration
 * (মা বললেন, "..."), so each scene is cut into narrator and character parts and src/voice.js sends them in one
 * ElevenLabs dialogue request: one MP3 per scene, still with a start time for every word. A character whose voice
 * is empty (or gone from ElevenLabs) is read by the narrator, as before.
 */
const crypto = require('crypto');

/** Who can have a voice: the drama cast (src/dramaVisuals.js KINDS) without the baby, who never says words. */
const VOICES = [
  { kind: 'girl', label: 'Girl' },
  { kind: 'boy', label: 'Boy' },
  { kind: 'woman', label: 'Woman' },
  { kind: 'man', label: 'Man' },
  { kind: 'mother', label: 'Mother' },
  { kind: 'father', label: 'Father' },
  { kind: 'grandma', label: 'Grandmother' },
  { kind: 'grandpa', label: 'Grandfather' },
  { kind: 'hijabi', label: 'Hijabi woman' },
  { kind: 'littleboy', label: 'Little boy' },
  { kind: 'littlegirl', label: 'Little girl' },
];
/** The voices used until a brand chooses others: ElevenLabs voice ids, made by src/design-voices.js (npm run voice:design). */
const DEFAULT_IDS = require('./characterVoiceIds.json');

const settingKey = (kind) => `CHARACTER_VOICE_${kind.toUpperCase()}`;
const defaultId = (kind) => DEFAULT_IDS[kind] || '';

/** The story mode's own characters (src/storyVisuals.js) as cast kinds. */
const STORY_KIND = { woman: 'woman', man: 'man', boy: 'boy', girl: 'girl', hijab: 'hijabi', elder: 'grandpa', boss: 'man' };

// How a line is spoken, from the mood the speaker is drawn with (v3/v4 audio tags, never read aloud).
const MOOD_TAG = { happy: '[happy]', laugh: '[laughs]', sad: '[sad]', cry: '[crying]', shocked: '[surprised]', scared: '[scared]', worried: '[worried]', angry: '[angry]', proud: '[proudly]', love: '[warmly]', tired: '[tired]', shy: '[softly]', think: '[thoughtful]', sleep: '[sleepy]' };
// How fast they talk: old people take their time, except when the feeling itself is quick.
const SLOW_KINDS = ['grandma', 'grandpa'];
const QUICK_MOODS = ['angry', 'scared', 'shocked', 'laugh'];

/** The delivery tags of one character's line: the feeling, then the pace ('' = plain speech). */
function deliveryOf({ kind, mood }) {
  const slow = mood === 'tired' || mood === 'sleep' || (SLOW_KINDS.includes(kind) && !QUICK_MOODS.includes(mood));
  return [MOOD_TAG[mood], slow ? '[slowly]' : ''].filter(Boolean).join(' ');
}

const QUOTE = /"[^"]+"|“[^”]+”|«[^»]+»/gu;
const norm = (s) => String(s || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const hasWord = (s) => /[\p{L}\p{N}]/u.test(s);

/** Whether a quote and an on-screen line are the same words (the bubble may be cut short or part of the quote). */
function sameWords(quote, line) {
  const q = norm(quote);
  const l = norm(line);
  if (!q || !l) return false;
  if (q === l) return true;
  const [short, long] = q.length < l.length ? [q, l] : [l, q];
  if (short.length >= 4 && ` ${long} `.includes(` ${short} `)) return true;
  const a = short.split(' ');
  const b = new Set(long.split(' '));
  return a.length > 1 && a.filter((w) => b.has(w)).length / a.length >= 0.7;
}

const personOf = (shot) => (shot.sayBy === 'b' ? shot.b : shot.a);

/** The character who says `quote` in this scene, as { kind, mood }, or null for the narrator. `at`: its first word. */
function speakerOf(visual, quote, at) {
  if (!visual) return null;
  if (visual.type === 'scene') {
    const p = visual.speaker === 'other' ? visual.other : visual.speaker === 'main' ? visual : null;
    return p ? { kind: STORY_KIND[p.character], mood: p.pose === 'sad' || p.pose === 'happy' ? p.pose : '' } : null;
  }
  const shots = Array.isArray(visual.shots) ? visual.shots : [];
  const talking = shots.filter((s) => s && s.say && personOf(s));
  let shot = talking.find((s) => sameWords(quote, s.say));
  if (!shot) {
    // Different words in the bubble: the shot on screen while the quote is read, if someone talks in it.
    const now = shots.filter((s) => s && (s.at || 0) <= at).pop();
    if (now && talking.includes(now)) shot = now;
  }
  const p = shot && personOf(shot);
  return p ? { kind: p.kind, mood: p.mood || '' } : null;
}

/**
 * One scene's narration cut into parts: [{ text, kind, mood }], kind '' = the narrator. The texts joined are the
 * narration exactly. `voiced(kind)` says whether that character has a voice.
 */
function splitScene(scene, voiced = () => true) {
  const text = String((scene && scene.narration) || '');
  const visual = scene && scene.visual;
  const parts = [];
  const add = (t, who) => {
    if (!t) return;
    const kind = who && who.kind && voiced(who.kind) ? who.kind : '';
    const last = parts[parts.length - 1];
    // A part with nothing to say ("।" after a quote) stays with the one before it.
    if (last && (last.kind === kind || !hasWord(t))) last.text += t;
    else parts.push({ text: t, kind, mood: kind ? who.mood : '' });
  };
  const quotes = [...text.matchAll(QUOTE)];
  let from = 0;
  for (const m of quotes) {
    add(text.slice(from, m.index), null);
    add(m[0], speakerOf(visual, m[0], text.slice(0, m.index).split(/\s+/).filter(Boolean).length));
    from = m.index + m[0].length;
  }
  add(text.slice(from), null);
  // Story mode: a whole scene that is the person's own words has no quotes.
  if (!quotes.length && visual && visual.type === 'scene' && visual.speaker && sameWords(text, visual.line)) {
    const who = speakerOf(visual, text, 0);
    if (who && who.kind && voiced(who.kind)) return [{ text, kind: who.kind, mood: who.mood }];
  }
  return parts;
}

/**
 * The voices of a whole video, or null when the narrator reads everything (no character speaks, or none of the
 * speaking ones has a voice). `id` changes when a voice that is used changes, so a resumed video is redone.
 */
function planCast(scenes, voices = {}) {
  const parts = (scenes || []).map((s) => splitScene(s, (kind) => Boolean(voices[kind])));
  const kinds = [...new Set(parts.flat().map((p) => p.kind).filter(Boolean))].sort();
  if (!kinds.length) return null;
  const id = crypto.createHash('sha1').update(kinds.map((k) => `${k}=${voices[k]}`).join()).digest('hex').slice(0, 8);
  return { id, kinds, voices: Object.fromEntries(kinds.map((k) => [k, voices[k]])), scenes: parts };
}

module.exports = { VOICES, STORY_KIND, MOOD_TAG, deliveryOf, settingKey, defaultId, sameWords, splitScene, planCast };
