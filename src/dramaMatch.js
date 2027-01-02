// The scene check of a drama (DRAMA_MATCH): before anything is drawn or voiced, Claude reads every line of the narration
// next to the shots on screen while it is spoken and rewrites the shots that show something else: the wrong place, a
// person who is only talked about, someone standing who should run, a book where the story says phone.
//
// Its own soft-failing call after the script is checked: writing a story and proof-reading its pictures are two jobs.
// The new shots pass the same checker as the script's (src/dramaVisuals.js); a scene whose rewrite does not hold keeps
// its old shots. What the ready-made poses and places cannot show at all is kept on the scene as `mustShow`, and the
// instant design pass (src/design.js, DESIGN_MODE=instant) draws exactly that.

const { checkCast, checkDramaVisual, dramaPrompt } = require('./dramaVisuals');
const { MATH_KINDS } = require('./mathStory');
const { whatIfShots, addsNumbers } = require('./whatIf');

const isWhatIf = () => require('./config').scriptMode === 'whatif';

const log = (...a) => require('./util').log(...a);
const ROUNDS = 2; // the second one looks at the rewritten scenes
const MAX_IDEA = 300;

const schema = () => ({
  type: 'object',
  properties: {
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          scene: { type: 'integer' },
          problem: { type: 'string' },
          shots: { type: 'array', items: require('./script').DRAMA_SHOT },
          mustShow: { type: 'string' },
        },
        required: ['scene', 'problem'],
      },
    },
  },
  required: ['scenes'],
});

const isDrama = (s) => Boolean(s && s.visual && s.visual.type === 'drama' && Array.isArray(s.visual.shots));
const wordsOf = (s) => String(s.narration || '').split(/\s+/).filter(Boolean);

/** A shot as the reviewer reads it: the words spoken while it is on screen, and what it shows. Drawings are left out. */
function describe(scene, i, idOf) {
  const { shots } = scene.visual;
  const { at, items, objects, a, b, who, ...rest } = shots[i];
  const until = i + 1 < shots.length ? shots[i + 1].at : undefined;
  const person = (p) => ({ id: idOf(p), mood: p.mood, pose: p.pose });
  return {
    spoken: wordsOf(scene).slice(at, until).join(' '),
    shows: {
      ...rest,
      ...(a ? { who: person(a) } : who ? { who: idOf(who) } : {}),
      ...(b ? { with: person(b) } : {}),
      ...(objects ? { objects: objects.map((o) => o.name) } : {}),
    },
  };
}

function matchPrompt(script, cast, indexes, language) {
  const idOf = (p) => (cast.find((c) => ['kind', 'name', 'skin', 'color'].every((k) => c[k] === p[k])) || {}).id || p.name || p.kind;
  const scenes = script.scenes
    .map((s, i) => ({ scene: i, narration: s.narration, ...(isDrama(s) ? { shots: s.visual.shots.map((_, k) => describe(s, k, idOf)) } : {}) }));
  return `You are the continuity supervisor of a short animated drama. The narration is final. Check that the picture on screen shows what the voice says at that very moment.

STORY: ${script.title || ''}
CAST: ${JSON.stringify(cast)}
SCENES (each shot: the words spoken while it is on screen, and what it shows; a shot without a listed pose, place or prop does not have one):
${JSON.stringify(scenes, null, 1)}

CHECK these scenes: ${indexes.join(', ')}. For every shot ask:
1. PLACE: is it where the story is at that moment? "At the hospital" is the hospital, not a bedroom. Day or night as the story says.
2. PEOPLE: is everyone who acts or speaks in the picture? A doctor who speaks is on screen; "his friends" are on screen (cast one of the people, or set a "two" shot). Nobody who is not there.
3. ACTION: does the body do what the words say? Ran: run. Collapsed or unconscious: lie, mood sleep. Turned his face away: away. Took his hand: holdhand. Opened his eyes in bed: lie with an awake mood. A person who was just carried off ill does not stand about.
4. HANDS: does the right person hold the right thing ("his phone in my hand": phone, not a book)? The one who took it holds it.
5. SPEAKER: while a quoted line is spoken, is the one who says it on screen, with those words in "say"? A reaction shot comes after the line.
6. CONTINUITY: clothes, place, injuries, time of day and who has what agree with the scenes before and after.

Return ONLY the scenes that are wrong: scene, problem (one sentence), and "shots": the scene's COMPLETE new list of shots (not only the changed ones; keep the good ones), written in the shot format below, with cast ids in "who" / "with" and a "cue" copied from that scene's narration on every shot but the first. Do not touch a scene that is right, do not restyle, do not change the narration. An empty list is a good answer when everything matches.
"mustShow": only when the format below cannot show the moment at all (a rescue on a stretcher, a crowd, a wall falling): describe in one or two English sentences the exact picture that is needed; still give the closest shots.

THE SHOT FORMAT:
${dramaPrompt(language)}${isWhatIf() ? `\n${whatIfShots()}\nThis is a what-if science film, not a family drama: keep its world, big, timer and ask shots wherever they fit the words, and use a world shot rather than a room for anything in the sky, the sea, space or a changed world.` : ''}`;
}

/** Puts one answer in its scene. Returns true when the scene changed. */
function applyFix(script, cast, fix) {
  const scene = fix && Number.isInteger(fix.scene) ? script.scenes[fix.scene] : null;
  if (!isDrama(scene)) return false;
  let changed = false;
  const idea = typeof fix.mustShow === 'string' ? fix.mustShow.replace(/\s+/g, ' ').trim().slice(0, MAX_IDEA) : '';
  if (idea && idea !== scene.mustShow) {
    scene.mustShow = idea;
    changed = true;
  }
  const ids = new Set(cast.map((c) => c.id));
  // an unknown person would silently become the first of the cast: refuse the rewrite instead
  const known = Array.isArray(fix.shots) && fix.shots.length && fix.shots.every((s) => s && typeof s === 'object' && [s.who, s.with].every((id) => !id || ids.has(id)));
  if (!known) return changed;
  // the sums of a maths story were checked: its maths shots are never rewritten
  if (scene.visual.shots.some((s) => MATH_KINDS.includes(s.kind)) || fix.shots.some((s) => MATH_KINDS.includes(s.kind))) return changed;
  // the facts of a what-if film were checked too: a rewrite never brings a number of its own
  if (isWhatIf() && addsNumbers(scene.visual.shots, fix.shots)) return changed;
  const next = checkDramaVisual({ type: 'drama', shots: fix.shots }, { cast, narration: scene.narration });
  if (next && scene.visual.note) next.note = scene.visual.note;
  if (!next || next.shots.length < Math.min(fix.shots.length, 2)) return changed; // most of it was not usable
  if (JSON.stringify(next) === JSON.stringify(scene.visual)) return changed;
  scene.visual = next;
  return true;
}

/** Checks a checked drama script's pictures against its words and corrects them in place. Never throws. */
async function matchScenes(script, { ask, language = require('./config').language } = {}) {
  try {
    const cast = checkCast(script && script.cast);
    let indexes = ((script && script.scenes) || []).map((s, i) => (isDrama(s) ? i : -1)).filter((i) => i >= 0);
    if (!cast.length) return script;
    const askJson = ask || require('./llm').askJson;
    for (let round = 1; round <= ROUNDS && indexes.length; round++) {
      const res = await askJson({ prompt: matchPrompt(script, cast, indexes, language), schema: schema(), name: 'scene_check', description: 'The scenes whose pictures do not match the narration, corrected', maxTokens: Math.max(20000, indexes.length * 900), timeoutSec: 180 + indexes.length * 15 });
      const asked = indexes;
      const fixes = (Array.isArray(res && res.scenes) ? res.scenes : []).filter((f) => f && asked.includes(f.scene));
      indexes = [];
      for (const f of fixes) {
        const done = applyFix(script, cast, f);
        if (done && !indexes.includes(f.scene)) indexes.push(f.scene);
        log(`Scene check: scene ${f.scene + 1}: ${String(f.problem || '').slice(0, 200)}${done ? '' : ' (the correction was not usable; kept as it was)'}`);
      }
      log(`Scene check ${round}: ${asked.length} scenes read, ${indexes.length} corrected`);
    }
  } catch (e) {
    require('./cancel').throwIfStopped?.();
    log(`Scene check skipped: ${e.message}`);
  }
  return script;
}

module.exports = { matchScenes, matchPrompt, applyFix };
