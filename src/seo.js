// The words a video is found by: one pattern for the title, description, tags and hashtags of every script mode
// (src/script.js, src/questions/script.js, src/tutorial.js), and how they are put together for a YouTube upload.
// The title and hashtags are kept apart in the script: the title is also drawn on the video, where a hashtag has no place.

const TITLE_MAX = 100; // YouTube, hashtags included
const DESCRIPTION_MAX = 4900; // bytes: YouTube takes 5000, and a Bangla letter is three
const TAGS_MAX = 480; // characters: YouTube takes 500 over all tags, a tag with a space counting two more
const MAX_HASHTAGS = 7;

// The end of every YouTube description unless the brand's setting (DESCRIPTION_FOOTER) says otherwise.
const DEFAULT_FOOTER = `Fair Use Disclaimer:
--------------------------------
This channel may use some copyrighted materials without the specific authorization of the owner but contents used here fall under the “Fair Use” as described in The Copyright Act 2000 Law No. 28 of the year 2000 of Bangladesh under Chapter 6, Section 36 and Chapter 13 Section 72. According to that law, allowance is made for "fair use" for purposes such as criticism, comment, news reporting, teaching, scholarship, and research. Fair use is a use permitted by copyright statute that might otherwise be infringing. Non-profit, educational, or personal use tips the balance in favor of fair use.`;

/** "#চবি ভর্তি!" -> "চবিভর্তি": letters, marks, digits and _ only ('' when nothing is left, or only digits). */
const cleanHashtag = (h) => {
  const t = String(h ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}_\u200c\u200d]/gu, '');
  return /\p{L}/u.test(t) && t.length <= 40 ? t : '';
};

function unique(list, keyOf) {
  const seen = new Set();
  return list.filter((x) => {
    const k = keyOf(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const isTagLine = (line) => /^#\S/.test(line.trim());

/**
 * A script with its public words tidied: `hashtags` a clean list (from the field, else the description's last line),
 * the description ending in that hashtag line, the tags without # or repeats. `#Shorts` is left to the upload.
 */
function finishMeta(script) {
  const lines = (typeof script.description === 'string' ? script.description : '').replace(/[ \t]+$/gm, '').trim().split('\n');
  const own = isTagLine(lines[lines.length - 1]) ? lines.pop().trim().split(/\s+/) : [];
  const given = Array.isArray(script.hashtags) && script.hashtags.length ? script.hashtags : own;
  const hashtags = unique(given.map(cleanHashtag), (h) => h.toLowerCase()).filter((h) => !/^shorts?$/i.test(h)).slice(0, MAX_HASHTAGS);
  const tags = unique((Array.isArray(script.tags) ? script.tags : []).filter((t) => typeof t === 'string').map((t) => t.replace(/[#,]/g, ' ').replace(/\s+/g, ' ').trim()), (t) => t.toLowerCase());
  const body = lines.join('\n').trim();
  return { ...script, tags, hashtags, description: [body, hashtags.map((h) => `#${h}`).join(' ')].filter(Boolean).join('\n\n') };
}

/* ---------- the upload ---------- */

/** The title with its one or two leading hashtags, as many as fit in YouTube's 100 characters. */
function titleWithHashtags(title, hashtags) {
  let out = String(title ?? '').trim();
  for (const h of (hashtags || []).slice(0, 2)) {
    const tag = `#${h}`;
    if (out.includes(tag)) continue;
    if (Array.from(`${out} ${tag}`).length > TITLE_MAX) break;
    out += ` ${tag}`;
  }
  return out;
}

const bytes = (s) => Buffer.byteLength(s, 'utf8');

/** `text` cut to at most `max` bytes at a sentence or word end. */
function clipBytes(text, max) {
  if (bytes(text) <= max) return text;
  let out = '';
  let n = 0;
  for (const ch of text) {
    n += bytes(ch);
    if (n > max) break;
    out += ch;
  }
  const stop = Math.max(out.lastIndexOf('।'), out.lastIndexOf('. '), out.lastIndexOf('\n'));
  return (stop > out.length * 0.6 ? out.slice(0, stop + 1) : out.replace(/\s+\S*$/, '')).trim();
}

/** The description YouTube gets: #Shorts on the hashtag line of a Short, the footer last; a too long text loses its longest paragraph's end, never the links, hashtags or footer. */
function youtubeDescription(description, { isShort = false, footer = '' } = {}) {
  const lines = String(description ?? '').trim().split('\n');
  if (isShort && !/#shorts\b/i.test(lines.join('\n'))) {
    const i = lines.findLastIndex(isTagLine);
    if (i >= 0) lines[i] = `${lines[i].trim()} #Shorts`;
    else lines.push(...(lines.join('').trim() ? ['', '#Shorts'] : ['#Shorts']));
  }
  const parts = lines.join('\n').trim().split(/\n\s*\n/);
  const end = String(footer || '').trim();
  const whole = () => [...parts, end].filter(Boolean).join('\n\n');
  const over = bytes(whole()) - DESCRIPTION_MAX;
  if (over > 0) {
    const i = parts.reduce((best, p, k) => (bytes(p) > bytes(parts[best]) ? k : best), 0);
    parts[i] = clipBytes(parts[i], Math.max(0, bytes(parts[i]) - over));
  }
  return clipBytes(whole(), DESCRIPTION_MAX);
}

/** The first tags that fit YouTube's limit together (over it, YouTube refuses the whole upload). */
function youtubeTags(tags) {
  let n = 0;
  return (tags || []).filter((t) => t.trim()).filter((t) => {
    const size = t.length + (/\s/.test(t) ? 2 : 0) + 1;
    if (n + size > TAGS_MAX) return false;
    n += size;
    return true;
  });
}

/* ---------- the prompt ---------- */

/**
 * The "Metadata rules" of a script prompt.
 * kicker: that mode's own kicker line; title: extra words for the title rule; body: extra rules for the description.
 */
function metaRules({ language, kicker, title = '', body = '', story = false }) {
  const bangla = /bangla|bengali|বাংলা/i.test(language || '');
  return `Metadata rules (they decide whether people find the video: write them for search, and truthfully):
- title: at most 65 characters. ${bangla ? 'Start with the phrase people type in the search box (often the short English one, with the year when it matters), then say in Bangla what the video gives, with its concrete numbers: "CU Admission 2026-27: ৭টি ইউনিটের তারিখ, আসন, নম্বর ও GPA এক ভিডিওতে". When the topic is only ever searched in Bangla, write it all in Bangla.' : 'Start with the phrase people type in the search box, then what the video gives, with its concrete numbers.'} No hashtags in it (they are added), no clickbait lies.${title ? ` ${title}` : ''}
${kicker}
- description: three parts with an empty line between them, ${bangla ? 'in Bangla with the usual English search words, digits as Bangla digits (২০২৬-২৭, ৭.৫০)' : `in ${language}`}:
  1. One line: the main search phrase${bangla ? ' in English | the same in Bangla' : ' | another way people search for it'}, e.g. "${bangla ? 'CU Admission All 7 Units 2026-27 | চবি ভর্তি ২০২৬-২৭ ৭টি ইউনিটের সব তথ্য' : 'CU Admission 2026-27 | Chittagong University all 7 units explained'}".
  2. A paragraph of 60-90 words: ${story ? 'who the story is about and the trouble they are in, up to the turn; never the ending or the twist' : 'name the subject in full with its short form in brackets, say what the viewer learns, then give the real facts of the video (dates, numbers, names, steps, conditions) so the text is useful on its own'}.
  3. A paragraph of 30-70 words: ${story ? 'the question or feeling the story leaves, and who should watch it' : 'the rest of the facts and the one thing to remember'}, ending with a short request to follow the channel for the next update.
  Only facts the narration says: never add a date, number, name or rule that is not in the video.${body ? ` ${body}` : ''} No links, no hashtags, no disclaimer: they are added.
- tags: 10-15 search phrases, most important first, 2-5 words each${bangla ? ', English and Bangla mixed' : ''}: the main phrase with and without the year, the full name and the short form, and what people ask about it (date, seats, requirement, how to). No #.
- hashtags: 5-7, without # and without spaces${bangla ? ', Bangla and English mixed' : ''}, the most specific to this video first (the first one or two also go in the title, so keep those under 20 characters), e.g. ${bangla ? '["চবিভর্তি", "ভর্তিপরীক্ষা", "চট্টগ্রামবিশ্ববিদ্যালয়", "CUAdmission", "CUAdmission2026"]' : '["CUAdmission", "AdmissionTest", "ChittagongUniversity"]'}. Not "Shorts": it is added.`;
}

module.exports = { finishMeta, cleanHashtag, titleWithHashtags, youtubeDescription, youtubeTags, metaRules, DEFAULT_FOOTER, DESCRIPTION_MAX, TAGS_MAX };
