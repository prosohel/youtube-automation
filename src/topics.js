const cfg = require('./config');
const { log } = require('./util');
const { askJson } = require('./llm');
const { loadHistory, saveHistory } = require('./history');

const TOPIC_SCHEMA = {
  type: 'object',
  properties: {
    candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: { topic: { type: 'string' }, angle: { type: 'string' }, score: { type: 'number' } },
        required: ['topic', 'angle', 'score'],
      },
    },
    best: {
      type: 'object',
      properties: {
        topic: { type: 'string' },
        angle: { type: 'string' },
        hook: { type: 'string' },
        searchQuery: { type: 'string' },
        whyItWorks: { type: 'string' },
      },
      required: ['topic', 'angle', 'hook', 'searchQuery', 'whyItWorks'],
    },
  },
  required: ['candidates', 'best'],
};

/** Best-effort: pull today's Google Trends headlines for cfg.trendGeo as extra context. Never fatal. */
async function fetchTrendHints() {
  const geo = String(cfg.trendGeo || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(geo)) return []; // empty or malformed: no hints
  try {
    const res = await fetch(`https://trends.google.com/trending/rss?geo=${geo}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return [...xml.matchAll(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/g)]
      .map((m) => m[1])
      .slice(1, 16);
  } catch {
    return [];
  }
}

/**
 * Ask Claude for fresh video topics in the niche, avoiding anything already made.
 * category (optional): keeps every candidate inside one of the channel's topic categories.
 * Returns the single best topic: { topic, angle, hook, searchQuery, whyItWorks }
 */
async function findTopic(category) {
  const done = loadHistory().map((h) => h.topic).filter(Boolean); // an entry may hold only used questions
  const trends = await fetchTrendHints();
  // TARGET_MINUTES sizes every video, Shorts included.
  const length = `${cfg.targetMinutes} minute${Number(cfg.targetMinutes) === 1 ? '' : 's'}`;

  const prompt = `You are a YouTube strategist for a channel in this niche: "${cfg.niche}".
Audience language: ${cfg.language}. Format: ${cfg.format === 'shorts' ? `YouTube Shorts (vertical, ~${length})` : `~${length} landscape video`}.
${category ? `Every topic must belong to this category: "${category}".\n` : ''}
${cfg.instructions ? `The channel owner's standing instructions for this channel's videos (pick topics that suit them):\n${cfg.instructions}\n` : ''}${cfg.videoPrompt ? `The owner's request for this particular video (every topic must suit it):\n${cfg.videoPrompt}\n` : ''}
${cfg.scriptMode === 'whatif' ? require('./whatIf').topicRules() : cfg.scriptMode === 'mathstory' ? `This channel teaches maths through short animated stories from everyday Bangladeshi life. Propose 8 distinct topics: topic = ONE maths idea students search for (e.g. percentage discount, unitary method, ratio, fractions, profit and loss, average, speed and time, area, simple interest, LCM and HCF), at the level the niche or the owner's instructions name, else class 5-8, TOGETHER with the everyday trouble it solves; angle = who is in trouble and how the maths saves them; searchQuery = how a student or parent would search for that maths topic. Vary the maths idea, the place and the people.` : cfg.scriptMode === 'tutorial' ? `This channel makes short phone how-to videos: an assistant opens the real Android phone and taps its way through the stock Settings app (or Chrome) while the video shows each tap. Propose 8 distinct how-tos: topic = ONE imperative sentence in ENGLISH naming the goal as a person would do it on the phone (e.g. "Turn on dark theme", "Set the screen timeout to 2 minutes", "Turn on Battery Saver", "Make the text larger"); it must be doable in at most 6 taps starting from the Settings app, need no sign-in, no personal data and no purchase, and must never erase, reset, uninstall, call or message anything. Keep the topic in English even when the audience language is not English (the phone is in English; the title and narration are written in the audience language later). Mix display, sound, battery, storage, privacy, accessibility and connections; angle = why a viewer wants it; hook = the first spoken sentence, in the audience language.` : cfg.scriptMode === 'dev' ? `This channel makes programming and software videos: languages and frameworks, web and mobile development, APIs, databases, Git, Linux, DevOps (Docker, CI/CD, Kubernetes, Terraform, monitoring), cloud, networking, security, system design, testing, and AI-assisted coding. ${cfg.format === 'shorts' ? 'Format is a SHORT: propose 8 distinct single-idea topics, each ONE tip, gotcha, command, before/after or myth that a developer can use today and that is shown in 20-50 seconds of code or terminal (e.g. "git stash vs git commit --amend", "why your Docker image is 1 GB", "the JavaScript == trap").' : 'Format is a LONG video: propose 8 distinct topics that build something working or explain one concept in depth (e.g. "Deploy a Node app with Docker and GitHub Actions", "How a database index really works", "Build a REST API in 15 minutes").'} Every topic must be a real, correct, current technique: no invented tools, no hype. topic = the title idea; angle = what the viewer will be able to do or understand afterwards; hook = the first spoken sentence (the problem or the surprise), in the audience language. Tool, command and language names stay in English.` : cfg.scriptMode === 'drama' ? `This channel makes short animated DRAMAS from everyday Bangladeshi life (student, family, friends, exams, coaching, job, money, marriage). Propose 8 distinct story premises: topic = the situation in a few words (e.g. two friends study together for the medical admission test, one gets in); angle = the twist that pays it off; hook = the painful or shocking moment the video opens on. Original stories only: no films, shows, books or real people.` : `Propose 8 distinct video topics that people are likely searching for right now.
Prefer evergreen search demand with a fresh angle over pure news chasing.`}
${trends.length ? `Today's trending searches in ${String(cfg.trendGeo).toUpperCase()} (use only if relevant to the niche): ${trends.join('; ')}` : ''}
${done.length ? `Already published, do NOT repeat or closely overlap:\n- ${done.join('\n- ')}` : ''}

Then pick the single best one.
- candidates: each with topic, angle and a score from 1 to 10.
- best: topic; angle (the specific take that makes it worth watching); hook (first spoken sentence, under 15 words); searchQuery (what a viewer would type into YouTube); whyItWorks (one sentence).`;

  const data = await askJson({
    prompt,
    name: 'submit_topics',
    description: 'Submit the candidate topics and the chosen best topic.',
    maxTokens: 2000,
    schema: TOPIC_SCHEMA,
  });
  log(`Topic candidates: ${data.candidates.map((c) => c.topic).join(' | ')}`);
  return data.best;
}

module.exports = { findTopic, saveHistory };
