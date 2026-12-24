// Phone tutorial scripts: the owner uploads screenshots of the steps (in order) with a topic; Claude reads them,
// redraws each one as a list of elements (src/phoneVisuals.js) and writes one scene per step: what to do, said in
// the narration, shown as a tap on the redrawn screen. The screenshots are read once here; the script holds the
// redrawn screens, so the video never shows the real screenshot (no personal data, no app artwork).

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const cfg = require('./config');
const { log } = require('./util');
const { askJson } = require('./llm');
const { themeMenu, recentThemes } = require('./style');
const { thumbnailPrompt, recentThumbStyles } = require('./thumbnail');
const { EMOJI_NAMES } = require('./emoji');
const { SCRIPT_SCHEMA, ownerInstructions, lengthPlan, minutesLabel, scriptTimeoutSec } = require('./script');
const { metaRules, finishMeta } = require('./seo');
const { phonePrompt, ELEMENT_KINDS, ACTIONS } = require('./phoneVisuals');
const speech = require('./speech');

const MAX_SCREENS = 12;
const EXT = { '.jpg': '.jpg', '.jpeg': '.jpg', '.png': '.png' };

const ITEM = { anyOf: [{ type: 'string' }, { type: 'object', properties: { label: { type: 'string' }, icon: { type: 'string' } }, required: ['label'] }] };

const ELEMENT = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: ELEMENT_KINDS },
    title: { type: 'string' },
    sub: { type: 'string' },
    text: { type: 'string' },
    label: { type: 'string' },
    value: { type: 'string' },
    icon: { type: 'string' },
    icons: { type: 'array', items: { type: 'string' } },
    items: { type: 'array', items: ITEM },
    buttons: { type: 'array', items: { type: 'string' } },
    active: { type: 'integer' },
    style: { type: 'string' },
    size: { type: 'string' },
    back: { type: 'boolean' },
    on: { type: 'boolean' },
    radio: { type: 'boolean' },
    chevron: { type: 'boolean' },
    avatar: { type: 'boolean' },
    danger: { type: 'boolean' },
    secret: { type: 'boolean' },
  },
  required: ['kind'],
};

const P = SCRIPT_SCHEMA.properties;
const TUTORIAL_SCHEMA = {
  type: 'object',
  properties: {
    title: P.title,
    kicker: P.kicker,
    description: P.description,
    tags: P.tags,
    hashtags: P.hashtags,
    style: P.style,
    thumbnail: P.thumbnail,
    screens: {
      type: 'array',
      items: { type: 'object', properties: { app: { type: 'string' }, dark: { type: 'boolean' }, accent: { type: 'string' }, elements: { type: 'array', items: ELEMENT } }, required: ['elements'] },
    },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          narration: { type: 'string' },
          headline: { type: 'string' },
          visual: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['phone'] },
              screen: { type: 'integer' },
              action: { type: 'string', enum: ACTIONS },
              target: { type: 'integer' },
              item: { type: 'integer' },
              text: { type: 'string' },
              callout: { type: 'string' },
              step: { type: 'integer' },
            },
            required: ['type', 'screen', 'action', 'target'],
          },
        },
        required: ['narration', 'headline', 'visual'],
      },
    },
  },
  required: ['title', 'kicker', 'description', 'tags', 'hashtags', 'style', 'thumbnail', 'screens', 'scenes'],
};

/** The screenshot files, in order: what can be read and attached (jpg / png only, at most MAX_SCREENS). */
function usableScreens(files) {
  return (Array.isArray(files) ? files : []).filter((f) => typeof f === 'string' && EXT[path.extname(f).toLowerCase()] && fs.existsSync(f)).slice(0, MAX_SCREENS);
}

/** The prompt for one tutorial; `names` are the screenshot files as Claude sees them (screen-01.jpg, ...). */
function tutorialPrompt(topic, names, { words }) {
  const isBangla = speech.isBangla(cfg.language);
  const recent = recentThemes();
  return `Write the script of a phone tutorial video: a short, clear how-to that shows each step on a redrawn phone screen.

Topic: ${topic.topic}
Language: ${cfg.language}
Screenshots of the steps, in order (screenshot 1 first): ${names.join(', ')}.
${cfg.llmProvider === 'api' ? 'They are attached to this message in that order.' : 'They are image files in the current folder: Read every one of them, in order, before you write anything.'}

Rules:
- The video teaches exactly the steps the screenshots show, in their order. Never invent a step, menu or setting that is not on a screenshot; when the screenshots skip something obvious (opening the app), say it in one short line.
- Scenes: one opening scene (what the viewer will be able to do, why it matters, in one or two sentences), then one scene per step on the screenshots (one action each: two actions on one screenshot are two scenes on the same screen), then one closing scene (the result, then a one-line call to subscribe). Usually ${names.length + 2}-${names.length * 2 + 2} scenes.
- Narration: about ${words} words in total at most (~${minutesLabel(cfg.targetMinutes)} read aloud); shorter is better when the steps are few, never pad. Each step scene says what to tap and what it does, in 1-2 short spoken sentences, naming the button by its label as written on the phone.
- Spoken-word style: short sentences, no emojis, no markdown, nothing that cannot be read aloud.
${isBangla ? `- Narration is read by a text-to-speech voice: natural, conversational Bangla with proper punctuation (comma, দাঁড়ি ।, ?). Write every number in words and English names and labels in Bangla letters as they are said (প্রাইভেসি, সেটিংস, হোয়াটসঅ্যাপ, রিড রিসিপ্ট); no digits and no Latin letters inside "narration". The on-screen callout keeps the label in its own script (e.g. "Privacy-তে ট্যাপ করুন").
` : ''}- Safety: never show or narrate typing a password, PIN, OTP or card number. If a step is signing in or paying, the scene only says to enter your own details there (action "look").
- "headline": a 2-4 word label of the step in ${cfg.language} (not shown on screen).
${ownerInstructions(cfg)}${phonePrompt()}
- The opening scene shows the screen where the result is visible (action "look", step 0), the closing scene the final screen (action "look", target -1, step 0). Number the steps 1, 2, 3... in order on the step scenes.

Visual style of this video ("style"):
- theme: pick the design that best fits (clean, modern looks suit tutorials: glass, minimal, news). One of:
${themeMenu()}
${recent.length ? `  Do NOT pick these, they were used in the last videos: ${recent.join(', ')}.
` : ''}- energy: "calm" or "normal" for tutorials.
- reason: one short sentence why.

${thumbnailPrompt(cfg, recentThumbStyles())}
  (thumbnail emoji names: ${EMOJI_NAMES})

${metaRules({ language: cfg.language, title: 'It names the task the viewer searches for (e.g. "হোয়াটসঅ্যাপে লাস্ট সিন লুকানোর নিয়ম").', body: 'List the steps in their order.', kicker: `- kicker: a 1-3 word tag in ${cfg.language} (e.g. "ফোন টিপস"), no punctuation.` })}`;
}

/**
 * Write a tutorial script from `files` (screenshot paths, in order) for `topic` ({ topic }).
 * Returns the script with its top-level `screens`; src/graphics.js validateVisuals copies each into its scenes.
 * opts.log receives progress lines.
 */
async function writeTutorialScript(topic, files, { log: say = () => {} } = {}) {
  const shots = usableScreens(files);
  if (!shots.length) throw new Error('No screenshot to read: upload the steps as JPG or PNG images');
  // A fresh folder per video: Claude Code may read only what is in it (the screenshots, renamed in order).
  const dir = path.join(os.tmpdir(), `yt-tutorial-${crypto.randomBytes(6).toString('hex')}`);
  fs.mkdirSync(dir, { recursive: true });
  const names = shots.map((f, i) => `screen-${String(i + 1).padStart(2, '0')}${EXT[path.extname(f).toLowerCase()]}`);
  shots.forEach((f, i) => fs.copyFileSync(f, path.join(dir, names[i])));
  const { words } = lengthPlan(cfg);
  await say(`Reading ${shots.length} screenshot${shots.length === 1 ? '' : 's'}...`);
  try {
    const script = await askJson({
      prompt: tutorialPrompt(topic, names, { words }),
      name: 'submit_tutorial',
      description: 'Submit the redrawn screens, the tutorial scenes and the video metadata.',
      schema: TUTORIAL_SCHEMA,
      tools: ['Read'],
      cwd: dir,
      images: names.map((n) => path.join(dir, n)),
      maxTokens: 20000,
      timeoutSec: scriptTimeoutSec(words) + 30 * shots.length,
    });
    if (!script.scenes || !script.scenes.length) throw new Error('Tutorial script has no scenes');
    if (!Array.isArray(script.screens) || !script.screens.length) throw new Error('Tutorial script has no redrawn screens');
    log(`Tutorial: "${script.title}" - ${script.scenes.length} scenes from ${script.screens.length} screens`);
    return finishMeta(script);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { writeTutorialScript, tutorialPrompt, usableScreens, TUTORIAL_SCHEMA, MAX_SCREENS };
