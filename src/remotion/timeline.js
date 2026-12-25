// Shared by the Remotion composition and the Node-side renderer so both agree on timing.
// Length of each scene transition. Every segment is OVERLAP frames longer than its narration so
// TransitionSeries' overlap doesn't shift the timeline: each scene still starts exactly at its audio.
export const OVERLAP = 15;

/**
 * Frame each word of the narration starts at (the captions' karaoke timing; the exam solution lines use it
 * too, so a line appears as the voice reaches it). Frame 0 of a scene is the first frame of its voice.
 * `timed`: the real start frame of every word, measured from the voice (src/wordTiming.js), when the
 * provider gave word timings. Otherwise the words are spread over `frames` by length (an estimate).
 */
export function wordStarts(narration, frames, timed) {
  const words = String(narration || '').split(/\s+/).filter(Boolean);
  if (Array.isArray(timed) && timed.length === words.length && timed.every(Number.isFinite)) {
    return timed.map((f) => Math.max(0, Math.min(f, frames - 1)));
  }
  const weights = words.map((w) => [...w].length + 2);
  const sum = weights.reduce((x, y) => x + y, 0);
  const span = frames * 0.96;
  const starts = [];
  let acc = 0;
  for (const w of weights) {
    starts.push(OVERLAP + ((span - OVERLAP) * acc) / sum);
    acc += w;
  }
  return starts;
}

export function buildTimeline(props) {
  const { fps, introSeconds, outroSeconds, scenes } = props;
  const introFrames = Math.round(introSeconds * fps);
  const outroFrames = Math.round(outroSeconds * fps);
  let cursor = introFrames;
  const items = scenes.map((s) => {
    const item = { start: cursor, frames: s.frames };
    cursor += s.frames;
    return item;
  });
  return { introFrames, outroFrames, items, outroStart: cursor, total: cursor + outroFrames };
}

/**
 * When a shot's line is spoken, as scene frames [from, to): the quote of the narration that the shot (words
 * `first`..`last`) covers and that reads most like `say`. null = the narration has no quotes, so nothing is known;
 * [] = it has quotes, but none in this shot (the narrator is talking).
 */
export function lineFrames({ narration, say, starts, first, last, end }) {
  const text = String(narration || '');
  const count = (t) => t.split(/\s+/).filter(Boolean).length;
  const bag = (t) => new Set(t.replace(/[^\p{L}\p{M}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean));
  const quotes = [...text.matchAll(/"[^"]+"|“[^”]+”|«[^»]+»/gu)].map((m) => ({ a: count(text.slice(0, m.index)), b: count(text.slice(0, m.index + m[0].length)) - 1, words: bag(m[0]) }));
  if (!quotes.length) return null;
  const want = bag(String(say || ''));
  const score = (q) => [...q.words].filter((w) => want.has(w)).length;
  const here = quotes.filter((q) => q.b >= first && q.a <= last).sort((p, q) => score(q) - score(p));
  if (!here.length) return [];
  const { a, b } = here[0];
  return [starts[a] ?? 0, b + 1 < starts.length ? starts[b + 1] : end];
}
