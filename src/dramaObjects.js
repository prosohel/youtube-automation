// The drama's ready-made environment objects (animals, birds, food, furniture, a cricket bat): the script names up to
// three per shot and src/remotion/drama/Objects.jsx draws them, at the cast's scale and with the cast's outline. They
// cost no extra Claude call and work with DRAMA_ASSETS off. The script may name anything else too (a rickshaw, a clay pot):
// such an object is kept as { name, at, where } and Claude draws it right after the script (drawMissing in
// src/dramaAssets.js), which adds its `tree`, `box` and `tall`; one that could not be drawn is taken out again.

// name -> where it belongs: air (flies beside the heads), top (small, always on a table), big (stands beside or behind
// the people), low (on the floor in front of their feet).
const OBJECTS = {
  bird: 'air', crow: 'air', parrot: 'air', flyingBat: 'air', butterfly: 'air', kite: 'air',
  snacks: 'top', tea: 'top', fruits: 'top', pencil: 'top', books: 'top', medicine: 'top', gift: 'top',
  table: 'big', chair: 'big', cat: 'big', dog: 'big', goat: 'big', hen: 'big', plant: 'big', schoolBag: 'big', cricketBat: 'big', bicycle: 'big',
  frog: 'low', snake: 'low', ball: 'low',
};
const OBJECT_NAMES = Object.keys(OBJECTS);
const OBJECT_AT = ['left', 'center', 'right'];
const WHERE = ['air', 'top', 'big', 'low'];
// How tall a drawn-to-order object is, in percent of a person's height: [least, usual, most] for each kind of spot.
const TALL = { air: [8, 15, 30], top: [5, 10, 16], big: [15, 50, 160], low: [6, 12, 25] };
const MAX_NAME = 24;
const MAX_OBJECTS = 3; // a table that carries something comes on top of these

const key = (s) => String(s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const LIBRARY = new Map(OBJECT_NAMES.map((n) => [key(n), n]));

/** A name as the library spells it ("Cricket Bat" -> cricketBat), or the plain lowercase name of something it lacks ('' = no name). */
function nameOf(raw) {
  if (typeof raw !== 'string') return '';
  return LIBRARY.get(key(raw)) || raw.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().slice(0, MAX_NAME).trim();
}

const isReady = (name) => Object.hasOwn(OBJECTS, name);
/** Where an object belongs: the library knows its own, one drawn to order carries it. */
const whereOf = (o) => (isReady(o.name) ? OBJECTS[o.name] : WHERE.includes(o.where) ? o.where : 'big');

/** What a drawn-to-order object carries besides its name and spot; its drawing is checked again like any scenery. */
function customParts(o) {
  const where = whereOf(o);
  const out = { where };
  const drawn = o.tree ? require('./dramaAssets').drawing(o.tree) : null; // lazily: that file requires this one
  if (!drawn) return out;
  const [lo, usual, hi] = TALL[where];
  return { ...out, ...drawn, tall: Number.isFinite(o.tall) ? Math.round(Math.min(hi, Math.max(lo, o.tall))) : usual };
}

/**
 * A shot's objects, cleaned: [{ name, at }], with `where` (and once drawn `tree`, `box`, `tall`) for one the library lacks. One thing per spot (a taken spot moves to a free one, none left: dropped);
 * things for a table get one if the shot has none, and share its spot. `two`: two people in the shot, so the middle is
 * free; behind a single person it is not. Checking the result again gives the same list.
 */
function checkObjects(list, { two = false } = {}) {
  const raw = [];
  for (const o of Array.isArray(list) ? list : []) {
    const name = nameOf(typeof o === 'string' ? o : o && o.name);
    if (!name || raw.some((x) => x.name === name)) continue;
    if (name !== 'table' && raw.filter((x) => x.name !== 'table').length >= MAX_OBJECTS) continue;
    raw.push({ name, at: OBJECT_AT.includes(o.at) ? o.at : two ? 'center' : 'right', ...(isReady(name) ? {} : customParts({ ...o, name })) });
  }
  const firstTop = raw.find((o) => whereOf(o) === 'top');
  if (firstTop && !raw.some((o) => o.name === 'table')) raw.push({ name: 'table', at: firstTop.at });
  const taken = {};
  const put = (o) => {
    const kind = whereOf(o);
    const free = (two || kind === 'low' ? ['center', 'right', 'left'] : ['right', 'left']).filter((a) => !(taken[kind] || []).includes(a));
    const at = free.includes(o.at) ? o.at : free[0];
    if (!at) return null;
    (taken[kind] = taken[kind] || []).push(at);
    return { ...o, at };
  };
  const table = raw.find((o) => o.name === 'table');
  const placedTable = table && put(table); // first: what stands on it needs it
  return raw.map((o) => (o === table ? placedTable : whereOf(o) === 'top' ? { ...o, at: placedTable.at } : put(o))).filter(Boolean);
}

/** True when an object needs the ground in view. */
const needsGround = (objects) => objects.some((o) => whereOf(o) !== 'air');

const byKind = (kind) => OBJECT_NAMES.filter((n) => OBJECTS[n] === kind).join('|');

/** The script prompt's line about the objects. */
const objectsPrompt = () =>
  `  - Any "person" or "two" shot may also have "objects": things in the surroundings, up to ${MAX_OBJECTS}, e.g. "objects":[{"name":"snacks","at":"right"},{"name":"crow","at":"left"}]. In the air: ${byKind('air')} (flyingBat: the night animal; kite: a paper kite); on a table, which comes by itself: ${byKind('top')} (snacks: singara and samosa); standing beside the people: ${byKind('big')}; on the floor: ${byKind('low')}. at: ${OBJECT_AT.join('|')} (center: between two people). Anything ELSE the story needs is drawn to order: give its plain English name and "where" it belongs (${WHERE.join('|')} = in the air, on a table, standing beside the people, on the floor), e.g. {"name":"rickshaw","at":"right","where":"big"}, {"name":"clay pot","at":"left","where":"low"}; always the same name for the same thing. ALWAYS add what the story names (the narration says a frog jumped: "frog"; a rickshaw stopped: "rickshaw"), from the list when it is there, and give about half of the other person / two shots one or two objects that suit the place: bird, crow, goat, hen, bicycle outdoors by day; flyingBat only at night or in a scary moment; cat, plant, tea, snacks, chair at home; pencil, books, schoolBag in study, classroom and coaching. Keep the same objects while the story stays in one place. A shot with anything but air objects shows the whole body, so give none to a close frame.`;

module.exports = { WHERE, TALL, nameOf, isReady, whereOf, OBJECTS, OBJECT_NAMES, OBJECT_AT, MAX_OBJECTS, checkObjects, needsGround, objectsPrompt };
