// SCRIPT_MODE=auto: Claude picks the script mode of each video, the way it picks the topic.
//
// One small call before the topic is found (or after it, when the owner typed the topic). It chooses between the modes
// that need nothing but a script (idea, story, drama, mathstory, whatif, essay, dev) and, when the Android emulator / phone is connected right
// now (src/emulator.js availablePhone), tutorial: Claude then records the how-to on it. Without a phone (the VPS)
// tutorial is not offered, so a video never fails for a missing phone. Whatever Claude answers (or when the call fails) ends as a valid mode, and the
// pipeline saves the pick on the video so a Retry or a Redo keeps the same mode.

const cfg = require('./config');
const { log } = require('./util');

const MODES = ['idea', 'story', 'drama', 'mathstory', 'whatif', 'essay', 'dev', 'tutorial'];
const FALLBACK = 'idea';

const MODE_HELP = {
  idea: 'tips, explainers, lists and how-tos told with graphics: the safe default for most niches',
  story: 'a cartoon parable with one lesson, one main character',
  drama: 'an animated Bangla family / school / exam / job drama in quick cuts, with phone chats and results',
  mathstory: 'an animated story whose hero needs one piece of school maths, worked out step by step on screen: only for a maths, school, tuition or exam-preparation niche or topic, never for any other',
  whatif: 'a paper-cut "what if?" science film: one impossible thing has happened to the viewer and real science says what follows (space, Earth, giant animals, the body); only for a science, space, nature or curiosity niche or topic',
  essay: 'a chaptered argument with a thesis and a counterpoint, only for videos of 5 minutes or more',
  dev: 'a programming / software / DevOps / cloud / security video that shows real code, a terminal and flow diagrams: a Short teaches one tip, a long video builds something step by step; the right pick for any developer niche or topic',
  tutorial: 'a tap-by-tap Android how-to: Claude does it on a real phone in the stock Settings app or Chrome (at most 6 taps, no sign-in, no personal data, no purchase) and the video shows each tap',
};

const SCHEMA = {
  type: 'object',
  properties: { mode: { type: 'string', enum: MODES }, why: { type: 'string' } },
  required: ['mode', 'why'],
};

/** The modes this video may use: essay needs a long video, tutorial needs a phone to record on. */
function allowedModes(minutes = cfg.targetMinutes, phone = false) {
  return MODES.filter((m) => (m !== 'essay' || Number(minutes) >= 5) && (m !== 'tutorial' || phone));
}

/** A mode from whatever Claude said, or null when it is not one of `allowed`. */
const cleanMode = (value, allowed = MODES) => {
  const m = String(value == null ? '' : value).trim().toLowerCase();
  return allowed.includes(m) ? m : null;
};

function modePrompt({ topic, recent = [], allowed }) {
  const length = `${cfg.targetMinutes} minute${Number(cfg.targetMinutes) === 1 ? '' : 's'}`;
  return `You choose the script mode of the next video of a YouTube channel in this niche: "${cfg.niche}".
Audience language: ${cfg.language}. Format: ${cfg.format === 'shorts' ? `YouTube Shorts (vertical, ~${length})` : `~${length} landscape video`}.
${cfg.instructions ? `The channel owner's standing instructions:\n${cfg.instructions}\n` : ''}${cfg.videoPrompt ? `The owner's request for this particular video:\n${cfg.videoPrompt}\n` : ''}${topic ? `The topic is already set: "${topic}". Pick the mode that tells it best${allowed.includes('tutorial') ? ' (tutorial only when the topic is a goal a person does on an Android phone)' : ''}.\n` : 'No topic yet: pick the mode first, a topic that suits it is found next.\n'}
Modes you may choose:
${allowed.map((m) => `- ${m}: ${MODE_HELP[m]}`).join('\n')}
${recent.length ? `The channel's latest videos used (newest first): ${recent.join(', ')}. Vary the mode when the niche and the owner's words allow it; never pick a mode the owner's words rule out.\n` : ''}
Answer with the mode and one short sentence why.`;
}

/**
 * Claude's pick of the script mode. Never throws and never returns anything but one of the allowed modes.
 * opts.ask replaces the model call and opts.phone the "is a phone connected" check (tests).
 */
async function pickScriptMode({ topic = '', recent = [] } = {}, { ask, phone } = {}) {
  let hasPhone = false;
  try {
    hasPhone = Boolean(await (phone || require('./emulator').availablePhone)());
  } catch {
    hasPhone = false;
  }
  const allowed = allowedModes(cfg.targetMinutes, hasPhone);
  try {
    const call = ask || require('./llm').askJson;
    const data = await call({
      prompt: modePrompt({ topic, recent, allowed }),
      name: 'submit_script_mode',
      description: 'Submit the script mode chosen for this video.',
      maxTokens: 300,
      schema: SCHEMA,
    });
    const mode = cleanMode(data && data.mode, allowed);
    if (mode) {
      log(`Script mode: ${mode}${data.why ? ` (${String(data.why).slice(0, 160)})` : ''}`);
      return mode;
    }
    log(`Script mode: "${data && data.mode}" is not one of ${allowed.join(', ')}; using ${FALLBACK}`);
  } catch (e) {
    log(`Script mode: the pick failed (${e.message}); using ${FALLBACK}`);
  }
  return FALLBACK;
}

module.exports = { pickScriptMode, cleanMode, allowedModes, modePrompt, MODES, FALLBACK };
