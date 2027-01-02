// Drama scenes (SCRIPT_MODE=drama, the drama-bd theme): a short Bangla family/school drama told in quick cuts, like
// the animated Shorts that open on the result and flash back. A scene's visual is a list of SHOTS; each shot cuts in
// on a word of the narration (its `cue`), so the picture changes with the voice two or three times per scene.
//
// The people are cast ONCE per video (script.cast) and every shot names them by id; the checker copies each person's
// look into the shot, so the stored scene and the renderer never need the cast list (Redo / re-render keep working).
// Everything here is checked like the library graphics: what fails is dropped, a scene with no usable shot falls
// back to a plain shot of the main person.

const { MATH_KINDS, MATH_SHOT } = require('./mathStory');
const { WHATIF_KINDS, WHATIF_SHOT, LIMIT: WHATIF_LIMIT } = require('./whatIf');

const DRAMA_TYPES = ['drama'];
/** The script modes told with drama shots: the drama itself, the maths story (src/mathStory.js) and the what-if film (src/whatIf.js). */
const isDramaMode = (mode) => mode === 'drama' || mode === 'mathstory' || mode === 'whatif';

// The Bangladeshi cast (src/remotion/drama/People.jsx draws each kind).
const KINDS = ['girl', 'boy', 'woman', 'man', 'mother', 'father', 'grandma', 'grandpa', 'hijabi', 'littleboy', 'littlegirl', 'baby'];
const SKINS = ['1', '2', '3'];
const COLORS = ['pink', 'red', 'maroon', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'white', 'black', 'grey'];
// What a person wears; none given = their kind's usual clothes (src/remotion/drama/People.jsx DEFAULT_OUTFIT).
const OUTFITS = ['salwar', 'saree', 'panjabi', 'shirt', 'tshirt', 'school', 'suit', 'lungi', 'burqa', 'frock', 'teacher', 'doctor', 'police', 'shopkeeper'];
const MOODS = ['neutral', 'happy', 'laugh', 'sad', 'cry', 'shocked', 'scared', 'worried', 'angry', 'think', 'shy', 'proud', 'love', 'tired', 'sleep'];
const POSES = ['stand', 'walk', 'sit', 'wave', 'point', 'chest', 'face', 'cover', 'head', 'phone', 'hold', 'arms', 'hips', 'shrug', 'pray', 'clap', 'thumbs', 'hug', 'run', 'lie', 'away', 'holdhand'];
const CHECKED_POSES = [...POSES, 'bedside']; // bedside: made by the checker, a holdhand beside someone lying in a bed
const BEDS = ['bedroom', 'hospital', 'home']; // places where a lying person is in a bed; anywhere else they lie on the ground
const HOLDS = ['phone', 'book', 'paper', 'tiffin', 'baby'];
const PLACES = ['home', 'bedroom', 'study', 'kitchen', 'classroom', 'coaching', 'street', 'village', 'office', 'shop', 'hospital', 'plain'];
const FRAMES = ['close', 'mid', 'full'];
const SHOT_KINDS = ['person', 'two', 'chat', 'call', 'incoming', 'results', 'calendar', 'score', 'notebook', 'clock', 'split', 'text']; // and the maths shots of src/mathStory.js, the what-if shots of src/whatIf.js

const LIMIT = {
  name: 14, say: 44, header: 30, sub: 34, msg: 40, row: 18, stamp: 10, month: 18, title: 24, score: 4, item: 36,
  time: 5, label: 22, text: 60, status: 14,
};
const MAX_SHOTS = 4;
const MAX_CAST = 10;

const { checkItems } = require('./dramaAssets');
const { checkObjects, needsGround, objectsPrompt, whereOf } = require('./dramaObjects');

let clipFn = null;
/** Grapheme-safe clip (src/graphics.js; required lazily, graphics.js requires this file). */
const clip = (v, max) => {
  if (!clipFn) clipFn = require('./graphics').clip;
  return clipFn(v, max);
};
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const bool = (v) => v === true;

/* ---------- the cast ---------- */

/** The cleaned cast: up to MAX_CAST people, each { id, kind, name, skin, color }; ids are unique. */
function checkCast(cast) {
  const out = [];
  for (const c of Array.isArray(cast) ? cast : []) {
    if (!c || typeof c !== 'object') continue;
    const id = typeof c.id === 'string' ? c.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') : '';
    if (!id || out.some((p) => p.id === id)) continue;
    out.push({
      id,
      kind: oneOf(c.kind, KINDS, 'woman'),
      name: clip(c.name, LIMIT.name),
      skin: oneOf(String(c.skin), SKINS, '2'),
      color: oneOf(c.color, COLORS, 'blue'),
      ...(OUTFITS.includes(c.outfit) ? { outfit: c.outfit } : {}),
    });
    if (out.length >= MAX_CAST) break;
  }
  return out;
}

/** A look already copied into a shot (a checked script checked again): kept, its fields cleaned. */
const cleanLook = (o) => ({ kind: oneOf(o.kind, KINDS, 'woman'), name: clip(o.name, LIMIT.name), skin: oneOf(String(o.skin), SKINS, '2'), color: oneOf(o.color, COLORS, 'blue'), ...(OUTFITS.includes(o.outfit) ? { outfit: o.outfit } : {}) });

/** The look of cast member `id` copied into a shot (no id: the first person; no cast at all: a default woman). */
function lookOf(cast, id) {
  if (id && typeof id === 'object') return cleanLook(id);
  const p = cast.find((c) => c.id === id) || cast[0] || { id: 'main', kind: 'woman', name: '', skin: '2', color: 'blue' };
  return { kind: p.kind, name: p.name, skin: p.skin, color: p.color, ...(p.outfit ? { outfit: p.outfit } : {}) };
}

/** One person as drawn in a person / two / split / call shot. */
function personOf(cast, s, prefix = '') {
  // a checked shot holds its people as `a` (and `b`): checking it again keeps them
  const ready = prefix ? s.b : s.a;
  if (ready && typeof ready === 'object') return { ...cleanLook(ready), mood: oneOf(ready.mood, MOODS, 'neutral'), pose: oneOf(ready.pose, CHECKED_POSES, 'stand') };
  // the second person: its id is `with`, its mood and pose `withMood` / `withPose`
  const k = (name) => s[prefix ? prefix + name[0].toUpperCase() + name.slice(1) : name];
  return {
    ...lookOf(cast, prefix ? s[prefix] : s.who),
    mood: oneOf(k('mood'), MOODS, 'neutral'),
    pose: oneOf(k('pose'), POSES, 'stand'),
  };
}

/** What person `p` has in their hands. An empty-handed "hold" stands, and a thing to hold is really held. */
function inHands(p, raw) {
  const hold = oneOf(raw, HOLDS, '');
  if (hold && (hold === 'baby' || p.pose === 'stand')) p.pose = 'hold'; // a baby is carried in both arms
  if (!hold && p.pose === 'hold') p.pose = 'stand';
  return hold;
}

/** In a split, a call or a maths shot only the upper body stands there: poses that need the whole room are drawn standing. */
const inFrame = (p) => {
  if (['run', 'lie', 'away', 'holdhand', 'bedside'].includes(p.pose)) p.pose = 'stand';
  return p;
};
const emptyHanded = (p) => (inHands(inFrame(p), ''), p);
const INDOOR_SLEEP = ['home', 'bedroom', 'study', 'plain']; // asleep here = in the bed at home; anywhere else they lie where they are

/** night: true is kept; night: false only where it says something (someone asleep is in a night room unless told otherwise). */
const nightOf = (s, a) => (s.night === true ? { night: true } : s.night === false && a.mood === 'sleep' ? { night: false } : {});

/* ---------- shots ---------- */

const list = (v, lo, hi) => (Array.isArray(v) && v.length >= lo ? v.slice(0, hi) : null);
const digits = (v, max) => {
  const t = clip(typeof v === 'number' ? String(v) : v, max);
  return t;
};

const SHOT = {
  person(s, cast) {
    const out = { kind: 'person', a: personOf(cast, s), place: oneOf(s.place, PLACES, 'home'), frame: oneOf(s.frame, FRAMES, 'mid') };
    const hold = inHands(out.a, s.hold);
    if (hold) out.hold = hold;
    if (out.a.pose === 'holdhand' || out.a.pose === 'bedside') out.a.pose = 'stand'; // nobody there to hold on to
    if (out.a.mood === 'sleep' && !INDOOR_SLEEP.includes(out.place)) out.a.pose = 'lie'; // a patient in the ward's bed, someone unconscious on the road
    if (out.a.pose === 'lie' || out.a.pose === 'run') out.frame = 'full'; // the whole body is the point
    const say = clip(s.say, LIMIT.say);
    if (say) out.say = say;
    Object.assign(out, nightOf(s, out.a));
    if (bool(s.tag) && out.a.name) out.tag = true;
    const items = checkItems(s.items); // scenery Claude drew for this story (src/dramaAssets.js)
    if (items.length) out.items = items;
    let objects = checkObjects(s.objects); // ready-made things around them (src/dramaObjects.js)
    if (out.frame === 'close') objects = objects.filter((o) => whereOf(o) === 'air');
    else if (needsGround(objects)) out.frame = 'full'; // a waist-up shot would cut off a frog, a table
    if (objects.length) out.objects = objects;
    return out;
  },
  two(s, cast) {
    const a = personOf(cast, s);
    const b = personOf(cast, s, 'with');
    if (!s.with && !s.b) return SHOT.person(s, cast);
    const out = { kind: 'two', a, b, place: oneOf(s.place, PLACES, 'home') };
    const hold = inHands(a, s.hold); // in the hands of the first person
    if (hold) out.hold = hold;
    const withHold = inHands(b, s.withHold); // and of the second
    if (withHold) out.withHold = withHold;
    // hands are held by both: two people standing reach for each other, beside a bed the visitor sits and leans over
    if ([a, b].some((p) => p.pose === 'holdhand' || p.pose === 'bedside')) {
      const lying = [a, b].find((p) => p.pose === 'lie');
      if (!lying) a.pose = b.pose = 'holdhand';
      else [a, b].find((p) => p !== lying).pose = BEDS.includes(out.place) ? 'bedside' : 'chest';
    }
    const say = clip(s.say, LIMIT.say);
    if (say) {
      out.say = say;
      out.sayBy = s.sayBy === 'with' || s.sayBy === 'b' ? 'b' : 'a';
    }
    if (bool(s.night)) out.night = true;
    if (bool(s.tag)) out.tag = true;
    const items = checkItems(s.items);
    if (items.length) out.items = items;
    const objects = checkObjects(s.objects, { two: true });
    if (objects.length) out.objects = objects;
    return out;
  },
  chat(s, cast) {
    const msgs = list(s.messages, 1, 5);
    if (!msgs) return null;
    const messages = msgs
      .map((m) => (m && typeof m === 'object' ? { me: m.me === true, text: clip(m.text, LIMIT.msg) } : null))
      .filter((m) => m && m.text);
    if (!messages.length) return null;
    const who = lookOf(cast, s.who);
    return { kind: 'chat', name: clip(s.name, LIMIT.name) || who.name || 'বন্ধু', who, messages, typing: clip(s.typing, LIMIT.msg) };
  },
  call(s, cast) {
    return { kind: 'call', a: emptyHanded(personOf(cast, s)), name: clip(s.name, LIMIT.name) || lookOf(cast, s.who).name, night: bool(s.night) };
  },
  incoming(s, cast) {
    const name = clip(s.name, LIMIT.name) || lookOf(cast, s.who).name;
    if (!name) return null;
    return { kind: 'incoming', name, status: clip(s.status, LIMIT.status) };
  },
  results(s) {
    const rows = list(s.rows, 2, 7);
    const header = clip(s.header, LIMIT.header);
    if (!header) return null;
    const cleanRows = (rows || [])
      .map((r) => (r && typeof r === 'object' ? { name: clip(r.name, LIMIT.row), ok: r.ok !== false } : null))
      .filter((r) => r && r.name);
    const mark = Number.isInteger(s.mark) && s.mark >= 0 && s.mark < cleanRows.length ? s.mark : -1;
    const verdict = clip(s.verdict, LIMIT.label);
    if (!cleanRows.length && !verdict) return null;
    const out = { kind: 'results', header, sub: clip(s.sub, LIMIT.sub), rows: cleanRows, mark };
    if (verdict) {
      out.verdict = verdict;
      out.pass = s.pass === true;
    }
    return out;
  },
  calendar(s) {
    const month = clip(s.month, LIMIT.month);
    if (!month) return null;
    const marks = (Array.isArray(s.marks) ? s.marks : []).map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 31).slice(0, 20);
    return { kind: 'calendar', month, marks, stamp: clip(s.stamp, LIMIT.stamp) };
  },
  score(s) {
    const score = digits(s.score, LIMIT.score);
    const title = clip(s.title, LIMIT.title);
    if (!score || !title) return null;
    const out = { kind: 'score', title, score, total: digits(s.total, LIMIT.score) || '১০০' };
    const from = digits(s.from, LIMIT.score);
    if (from) out.from = from;
    return out;
  },
  notebook(s) {
    const items = (list(s.items, 1, 5) || []).map((t) => clip(t, LIMIT.item)).filter(Boolean);
    const title = clip(s.title, LIMIT.title);
    if (!title && !items.length) return null;
    const ticks = Number.isInteger(s.ticks) ? Math.max(0, Math.min(items.length, s.ticks)) : items.length;
    return { kind: 'notebook', title, items, ticks };
  },
  clock(s) {
    const m = String(s.time || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
    return { kind: 'clock', time: `${Number(m[1])}:${m[2]}`, label: clip(s.label, LIMIT.label), night: s.night !== false };
  },
  split(s, cast) {
    if (!s.with && !s.b) return null;
    const a = inFrame(personOf(cast, s));
    const b = inFrame(personOf(cast, s, 'with'));
    const hold = inHands(a, s.hold);
    const withHold = inHands(b, s.withHold);
    return {
      kind: 'split',
      a,
      b,
      ...(hold ? { hold } : {}),
      ...(withHold ? { withHold } : {}),
      labelA: clip(s.label || s.labelA, LIMIT.label),
      labelB: clip(s.withLabel || s.labelB, LIMIT.label),
      night: bool(s.night),
    };
  },
  text(s) {
    const text = clip(s.text, LIMIT.text);
    return text ? { kind: 'text', text } : null;
  },
};

// The maths shots of a maths story, with the cast member who explains them (named, or already copied in).
for (const kind of MATH_KINDS) {
  SHOT[kind] = (s, cast) => {
    const out = MATH_SHOT[kind](s);
    if (out && (s.a || cast.some((c) => c.id === s.who))) out.a = emptyHanded(personOf(cast, s));
    return out;
  };
}

// The what-if shots; a world shot may have one cast member in it (named, or already copied in).
for (const kind of WHATIF_KINDS) {
  SHOT[kind] = (s, cast) => {
    const out = WHATIF_SHOT[kind](s);
    if (out && kind === 'world' && (s.a || cast.some((c) => c.id === s.who))) out.a = emptyHanded(personOf(cast, s));
    return out;
  };
}

/** Word index the shot cuts in on: the first word (after the previous cut) that contains its cue. */
const bare = (w) => String(w).replace(/[।,!?.…'"“”‘’:;()-]/g, '').trim();
function cueIndex(words, cue, after) {
  const c = typeof cue === 'string' ? bare(cue.trim().split(/\s+/)[0] || '') : '';
  if (!c) return -1;
  const rest = words.map((w, i) => ({ w: bare(w), i })).filter((x) => x.i > after && x.w);
  // the word itself first; then the word with an ending on it (দাঁড়ালেন for দাঁড়ালো is not, মায়ের for মা is)
  const exact = rest.find((x) => x.w === c);
  if (exact) return exact.i;
  const longer = rest.find((x) => c.length >= 2 && x.w.startsWith(c));
  if (longer) return longer.i;
  // the cue carries an ending the narration word lacks: only when they are nearly the same word
  const shorter = rest.find((x) => x.w.length >= 3 && c.startsWith(x.w) && c.length - x.w.length <= 2);
  return shorter ? shorter.i : -1;
}

const PEOPLE = ['person', 'two'];
/** Whether a shot shows this person (looks are copied into shots, so the same look is the same person). */
const shows = (shot, p) => [shot.a, shot.b].some((q) => q && ['kind', 'name', 'skin', 'color'].every((k) => q[k] === p[k]));
/** The quoted lines of a narration as [first word index, last word index]. */
function quoteSpans(text) {
  const count = (t) => t.split(/\s+/).filter(Boolean).length;
  const all = String(text);
  return [...all.matchAll(/"[^"]+"|“[^”]+”|«[^»]+»/gu)].map((m) => [count(all.slice(0, m.index)), count(all.slice(0, m.index + m[0].length)) - 1]);
}

/**
 * The cleaned drama visual for a scene, or null. `narration` is the scene's spoken text (cues are words of it).
 * Each shot gets `at`: the index of the narration word it cuts in on (0 for the first shot). Cues that cannot be
 * found are spread evenly over the words that are left, so the cuts keep their order.
 */
function checkDramaVisual(v, { cast = [], narration = '' } = {}) {
  if (!v || typeof v !== 'object' || v.type !== 'drama') return null;
  const people = checkCast(cast);
  const shots = (Array.isArray(v.shots) ? v.shots : [])
    .map((s) => (s && typeof s === 'object' && SHOT[s.kind] ? { raw: s, shot: SHOT[s.kind](s, people) } : null))
    .filter((x) => x && x.shot)
    .slice(0, MAX_SHOTS);
  if (!shots.length) shots.push({ raw: {}, shot: SHOT.person({}, people) });

  const words = String(narration).split(/\s+/).filter(Boolean);
  const ats = shots.map((_, i) => (i === 0 ? 0 : null));
  let prev = 0;
  for (let i = 1; i < shots.length; i++) {
    const raw = shots[i].raw;
    // a checked shot has no cue left, only the word index it cuts on: keep it
    const at = raw.cue === undefined && Number.isInteger(raw.at) ? raw.at : cueIndex(words, raw.cue, prev);
    if (at > prev) ats[i] = prev = at;
  }
  // A cue that was not found sits evenly between the cuts around it.
  for (let i = 1; i < ats.length; i++) {
    if (ats[i] !== null) continue;
    let j = i;
    while (j < ats.length && ats[j] === null) j++;
    const lo = ats[i - 1];
    const hi = j < ats.length ? ats[j] : words.length;
    for (let k = i; k < j; k++) ats[k] = Math.round(lo + ((hi - lo) * (k - i + 1)) / (j - i + 1));
  }
  // A spoken line stays on the person who says it: a cut to someone else inside the quote waits until it ends.
  for (let i = 1; i < ats.length; i++) {
    const [was, now] = [shots[i - 1].shot, shots[i].shot];
    if (!was.say || !PEOPLE.includes(now.kind) || shows(now, was.sayBy === 'b' ? was.b : was.a)) continue;
    const quote = quoteSpans(narration).find(([from, to]) => ats[i] > from && ats[i] <= to && ats[i - 1] <= to);
    if (quote) ats[i] = quote[1] + 1;
  }
  // Cuts run strictly forward inside the words; a shot squeezed out of them is dropped.
  const out = [];
  let last = -1;
  shots.forEach((x, i) => {
    if (ats[i] > last && (i === 0 || ats[i] < words.length)) {
      out.push({ ...x.shot, at: ats[i] });
      last = ats[i];
    }
  });
  const note = clip(v.note, WHATIF_LIMIT.note); // the "imagined situation" sign of a what-if film
  return { type: 'drama', shots: out, ...(note ? { note } : {}) };
}

/** Script-prompt lines for drama mode: the cast, the shots and their kinds. */
function dramaPrompt(language) {
  const L = LIMIT;
  return [
    '- CAST: give a top-level "cast": 2-5 people, cast once and used by id everywhere: [{"id":"sumaiya","kind":"girl","name":"সুমাইয়া","skin":"2","color":"pink"}, {"id":"ma","kind":"mother","name":"মা","skin":"2","color":"green"}].',
    `  id: short lowercase latin; kind: ${KINDS.join('|')} (girl/boy: teenage students; woman/man: young adults; mother: the anchal over her head and a bindi; father: moustache; grandma: grey hair; grandpa: tupi cap and white beard; hijabi: a woman in a hijab; littleboy/littlegirl: a small child of 4-9, a younger brother or sister, half as tall as the others; baby: under 2, sits on the floor, laughs, cries, sleeps, never says words); name: how the story calls them in ${language} (max ${L.name} characters); skin: ${SKINS.join('|')} (1 light, 3 dark); color: their outfit colour, one of ${COLORS.join('|')}, different for each person; outfit (optional, each kind has its usual clothes: girl/woman/hijabi salwar, mother/grandma saree, father/grandpa panjabi, boy/man shirt, littleboy tshirt, littlegirl frock): ${OUTFITS.join('|')} (salwar: salwar kameez with orna; tshirt: t-shirt and jeans; school: school uniform; suit: blazer and tie, an office or a boss; lungi: checked lungi and genji, a village man, a worker at home; burqa: a long robe with a hijab, black or grey suits it; frock: a little girl's dress; and for a person's JOB, on any grown man or woman: teacher: glasses and a sweater vest, a woman teacher a saree; doctor: white coat and stethoscope; police: uniform and cap; shopkeeper: apron and a gamcha on the shoulder). A teacher, doctor, police officer or shopkeeper in the story always wears that outfit. Pick it to fit the role and the place.`,
    '- For each scene the "visual" is {"type":"drama","shots":[...]}: 1-4 shots that cut on the voice, like an animated drama Short. The first shot starts with the scene; every later shot has "cue": ONE word copied exactly from this scene\'s narration, the shot cuts in when the voice says it (a word that appears twice cuts on its first use after the previous cut, so pick a word that is unique in the sentence). Use 2-3 shots in most scenes so the picture changes every 2-3 seconds.',
    '  Shot kinds (who / with are cast ids):',
    `  - {"kind":"person","who":"sumaiya","mood":"cry","pose":"face","place":"bedroom","frame":"close"}: one person. mood: ${MOODS.join('|')} (laugh: laughing out loud; scared: frightened, a sweat drop; worried: anxious; shy: eyes down, blushing; proud: chin up, a smirk; love: heart eyes; tired: heavy eyelids; sleep: asleep in bed); pose: ${POSES.join('|')} (walk: walking; sit: sitting on a chair; chest: hand on the heart; face: one hand wiping tears; cover: both hands over the face; head: both hands on the head, despair; phone: phone at the ear; hold: holding "hold": ${HOLDS.join('|')} (baby: a wrapped baby in the arms, for a mother, father or grandparent; in a "two" shot it is "who" that holds); arms: arms crossed; hips: hands on the hips, scolding; shrug: palms up, "what can I do"; pray: hands raised in munajat; clap: clapping; thumbs: thumbs up; hug: arms out to hug, use it in a "two" shot; run: running across the frame; lie: lying down, in a bed in ${BEDS.join(' / ')}, on the ground anywhere else (fallen, unconscious: with mood sleep the eyes are closed); away: turned away, we see the back of the head (ignoring someone, watching the TV); holdhand: "two" shots only, holding the other's hand, also beside someone who lies in bed); place: ${PLACES.join('|')}; frame: close (face, for emotion) | mid (waist up) | full. Optional "say": the words this person says, in a speech bubble (max ${L.say} characters, use it for the key lines of dialogue); "night": true for a dark night room; "tag": true shows their name over them (first appearance).`,
    `  - {"kind":"two","who":"ma","with":"sumaiya","mood":"sad","withMood":"cry","pose":"chest","withPose":"face","place":"home","say":"কাঁদিস না মা","sayBy":"who"}: two people facing each other; "sayBy": who|with says the bubble line; "hold" is in the hands of who, "withHold" of with.`,
    objectsPrompt(),
    `  - {"kind":"chat","who":"lamiya","name":"লামিয়া","messages":[{"me":false,"text":"দোস্ত কাল রেজাল্ট"},{"me":true,"text":"ভয় লাগতেছে"}],"typing":"আমি টিকিনি"}: a WhatsApp-style phone chat with that person; 1-5 messages (max ${L.msg} characters each) appear one by one; "typing" (optional) is being typed in the box.`,
    '  - {"kind":"call","who":"lamiya","mood":"happy","night":true}: a video call on a laptop, that person on the screen.',
    `  - {"kind":"incoming","name":"রিয়া (কোচিং)","status":"কল করছে..."}: a phone ringing on the table (status max ${L.status}).`,
    `  - {"kind":"results","header":"মেডিকেল ভর্তি পরীক্ষা ২০২৫","sub":"ফলাফল","rows":[{"name":"লামিয়া আক্তার","ok":true},{"name":"রাফি হাসান","ok":true}],"mark":0,"verdict":"তালিকায় নাম নেই","pass":false}: a result list on a phone (header max ${L.header}, 2-7 rows of names max ${L.row}, "mark" = index of the highlighted row, optional "verdict" stamped over it, pass true = green, false = red).`,
    `  - {"kind":"calendar","month":"অক্টোবর ২০২৫","marks":[4,5,6,7],"stamp":"মুভি"}: a wall calendar; the days in "marks" get a red stamp with that word (max ${L.stamp}).`,
    `  - {"kind":"score","title":"মডেল টেস্ট ০৮","score":"৬২","total":"১০০","from":"৮০"}: an exam paper with the mark circled in red; "from" (optional) shows the earlier mark crossed out.`,
    `  - {"kind":"notebook","title":"নিজের হিসাবের খাতা","items":["জীব: কোষ বিভাজন","রসায়ন: জৈব যৌগ"],"ticks":2}: a notebook page written by hand; the first "ticks" items get a green tick (1-5 items, max ${L.item} characters each).`,
    '  - {"kind":"clock","time":"23:00","label":"পরীক্ষার আগের রাত"}: a wall clock (time as HH:MM latin digits, 24 h).',
    `  - {"kind":"split","who":"lamiya","with":"sumaiya","mood":"think","withMood":"sleep","label":"লামিয়া · রাত ৩টা","withLabel":"সুমাইয়া · ঘুমে","night":true}: two rooms side by side at the same moment (labels max ${L.label}): what each person is really doing.`,
    `  - {"kind":"text","text":"যতদিন না রেজাল্টের রাত এলো।"}: a dark full-screen line (max ${L.text}), for a time jump or a turn.`,
    '  On-screen text (names, marks, dates, messages) may use Bangla digits; the narration still writes numbers in words.',
    '  THE PICTURE SHOWS WHAT THE VOICE SAYS at that moment: the place named (at the hospital: "hospital"), the people named (a friend, a doctor, a passer-by is IN the shot, not only talked about), what they do (ran: run; fell, unconscious: lie; turned his face away: away; took his hand: holdhand) and what is in their hands (the phone he is said to hold, for the right person). While a quoted line is spoken the speaker is on screen. Day or night follows the story.',
    '  Mix person shots with the screens: phones, papers, calendars and clocks show the story\'s evidence. Keep each person\'s look the same (it comes from the cast). A close frame with mood cry or shocked lands the emotional beats.',
  ].join('\n');
}

module.exports = {
  DRAMA_TYPES, isDramaMode, KINDS, SKINS, COLORS, OUTFITS, MOODS, POSES, HOLDS, PLACES, FRAMES, SHOT_KINDS, LIMIT,
  SHOT, BEDS, checkCast, checkDramaVisual, dramaPrompt, cueIndex, quoteSpans,
};
