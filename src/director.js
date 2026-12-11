// Director pass (DIRECTOR_PASS, off by default): a SECOND, soft-failing call after the script is written and checked.
//
// The script call writes the story, the visuals and every scene's transition, camera move and sound cues in one go,
// scene by scene. This pass sees the finished video as a whole and re-plans only HOW it moves and sounds: the hook
// gets the strongest move, neighbouring scenes do not repeat one another, a big number gets its impact, a calm
// beat stays calm. It never touches words or visuals, and a failed or nonsensical answer leaves the script as it was.
//
// It runs inside the script stage (like src/dramaAssets.js), so its result is saved with the script and a resumed
// render does not ask again. resolveDirection (src/direction.js) still checks every pick afterwards.

const log = (...a) => require('./util').log(...a);
const { TRANSITIONS, CAMERAS, SOUNDS, CUE_TIMES, directionPrompt, recentDirection } = require('./direction');

const MIN_SCENES = 3;
const NARRATION_CHARS = 200;

const DIRECTOR_SCHEMA = {
  type: 'object',
  properties: {
    plan: { type: 'string' },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          transition: { type: 'string' },
          camera: { type: 'string' },
          sfx: { type: 'array', items: { type: 'object', properties: { sound: { type: 'string' }, at: { type: 'string' } }, required: ['sound', 'at'] } },
        },
      },
    },
  },
  required: ['scenes'],
};

const short = (text, n) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

const sceneLine = (s, i) => {
  const what = s.broll ? 'footage' : (s.visual && s.visual.type) || 'icon';
  const now = [s.transition && `transition ${s.transition}`, s.camera && `camera ${s.camera}`, Array.isArray(s.sfx) && s.sfx.length && `sfx ${s.sfx.map((c) => `${c.sound}@${c.at}`).join(',')}`].filter(Boolean).join('; ');
  return `${i}. [${what}${s.emoji ? ', has an emoji' : ''}] "${short(s.headline, 60)}" - ${short(s.narration, NARRATION_CHARS)}${now ? `\n   now: ${now}` : ''}`;
};

/** The prompt: the finished scenes, the same vocabulary the script call used, and the rules of rhythm. */
function directorPrompt(script, opts, recent = {}) {
  const scenes = script.scenes || [];
  const vocabulary = directionPrompt(opts, recent);
  return (
    `You are the director of a short video that is already written. Re-plan only how it MOVES and SOUNDS: the transition into each scene, the camera move and the sound cues. ` +
    `Never change the words or the visuals.\n\n` +
    `Title: ${short(script.title, 120)}\nFormat: ${opts.format === 'shorts' ? 'vertical Short' : 'landscape'}\nScenes (numbered from 0; "now" is what the writer picked scene by scene):\n` +
    `${scenes.map(sceneLine).join('\n')}\n\n` +
    `The vocabulary (answer with exactly these names):\n${vocabulary || '(none)'}\n\n` +
    `How to direct:\n` +
    `- Scene 0 is the hook: give it the strongest move and a sound that lands, never a slow fade.\n` +
    `- Something new should happen every 3-5 seconds. Where two quiet scenes sit side by side, move the second one (a different camera, a different transition).\n` +
    `- No transition three times in a row, no camera move on three scenes in a row, and the same transition at most twice in the whole video unless the video is very long.\n` +
    `- Match the beat: calm or serious lines get fade and still or push; a sharp change of subject gets pushCut or wipe; a reveal gets iris, clockWipe or zoomThrough; a shock gets flashCut or impact.\n` +
    `- Sound is a seasoning: at most one impact in any three scenes, riser only at "build" just before one real reveal, and [] for a scene that should be quiet. Never put a sound on every scene.\n` +
    `- A cue "at" an "emoji" only on a scene that has one. A footage scene hides its graphic, so use only enter and exit cues there.\n` +
    `Answer with {"plan": one sentence on the rhythm you chose, "scenes": exactly ${scenes.length} objects in order, each {"transition","camera","sfx"}}.`
  );
}

/**
 * The answer's picks laid over the script, or null when the answer is unusable (wrong number of scenes, not an
 * object list). Unknown names are left out of the merge, so the writer's own pick for that field stays.
 */
function mergeDirection(script, res) {
  const picks = res && Array.isArray(res.scenes) ? res.scenes : null;
  const scenes = (script && script.scenes) || [];
  if (!picks || picks.length !== scenes.length) return null;
  let changed = 0;
  const out = scenes.map((s, i) => {
    const p = picks[i];
    if (!p || typeof p !== 'object') return s;
    const next = { ...s };
    if (TRANSITIONS.includes(p.transition) && p.transition !== s.transition) { next.transition = p.transition; changed++; }
    if (CAMERAS.includes(p.camera) && p.camera !== s.camera) { next.camera = p.camera; changed++; }
    if (Array.isArray(p.sfx)) {
      const cues = p.sfx.filter((c) => c && SOUNDS.includes(c.sound) && CUE_TIMES.includes(c.at)).map((c) => ({ sound: c.sound, at: c.at }));
      // an empty list is a deliberate quiet scene; a non-empty list that held nothing usable keeps the writer's cues
      if (cues.length || !p.sfx.length) { next.sfx = cues; changed++; }
    }
    return next;
  });
  return { script: { ...script, scenes: out }, changed };
}

/** The script with the director's picks, or the script untouched if the call fails or says nothing usable. */
async function withDirection(script, opts, { ask } = {}) {
  try {
    if (!script || !Array.isArray(script.scenes) || script.scenes.length < MIN_SCENES) return script;
    if (!opts.directTransitions && !opts.directCamera && !(opts.sfx && opts.directSfx)) return script; // nothing to direct
    const askJson = ask || require('./llm').askJson;
    const res = await askJson({ prompt: directorPrompt(script, opts, recentDirection()), schema: DIRECTOR_SCHEMA, name: 'direction', description: 'The transition, camera move and sound cues of every scene', maxTokens: 6000 });
    const merged = mergeDirection(script, res);
    if (!merged) {
      log('Director pass skipped: the answer did not fit the script');
      return script;
    }
    log(`Director pass: ${merged.changed} pick${merged.changed === 1 ? '' : 's'} changed${res.plan ? ` (${short(res.plan, 120)})` : ''}`);
    return merged.script;
  } catch (e) {
    log(`Director pass skipped: ${e.message}`);
    return script;
  }
}

module.exports = { DIRECTOR_SCHEMA, directorPrompt, mergeDirection, withDirection };
