// Drama scenery drawn by Claude (SCRIPT_MODE=drama, DRAMA_ASSETS): props and landmarks that the fixed PLACES list does
// not cover (a rickshaw, a tea stall, a banana tree, a hospital bed), drawn per story as small SVG pictures.
//
// A SECOND, soft-failing call after the script is checked, not part of the script call: SVG text is long and would make
// the script's JSON likelier to break. If this pass fails the video renders with the library places as before.
//
// Claude's SVG is never rendered as text. It is parsed here with a small tokenizer, cut down to a whitelist of shapes
// and plain numbers/colours, and stored as a JSON element tree ({ tag, attrs, children }) in the shot, like a cast look,
// so Redo and re-render keep working. The renderer builds React elements from the tree (src/remotion/drama/Assets.jsx).
// Checking a stored tree again gives the same tree.

const { OBJECT_NAMES, OBJECT_AT, WHERE, TALL, nameOf, isReady, whereOf, checkObjects, needsGround } = require('./dramaObjects');

const log = (...a) => require('./util').log(...a);
const isWhatIf = () => require('./config').scriptMode === 'whatif';
/** What the artist is told the film is. */
const filmKind = () => (isWhatIf() ? 'short animated Bangla "What if?" science film (a paper-cut look)' : 'short animated Bangladeshi family/school drama');

const TAGS = ['g', 'rect', 'circle', 'ellipse', 'path', 'polygon', 'polyline', 'line'];
// What is NOT here is dropped with everything inside it: script, style, foreignObject, image, use, a, text, defs,
// gradients and filters (url(...) references), and every animate* element (SMIL runs on the browser's clock, not the
// frame, so it would break the deterministic, out-of-order render).
const GEOM = {
  rect: { x: 0, y: 0, width: null, height: null, rx: 0, ry: 0 }, // null = required
  circle: { cx: 0, cy: 0, r: null },
  ellipse: { cx: 0, cy: 0, rx: null, ry: null },
  line: { x1: null, y1: null, x2: null, y2: null },
};
const PAINT = ['fill', 'stroke'];
const LIMITS = { elements: 120, depth: 6, d: 2400, points: 1200, assets: 6, items: 3, chars: 14000, name: 24, stroke: 40, coord: 2000 };
const COLOR_NAMES = {
  white: '#ffffff', black: '#000000', gray: '#808080', grey: '#808080', red: '#d9483c', green: '#3f9a72', blue: '#3b7bd4',
  yellow: '#f1c63d', orange: '#ef8d3d', brown: '#8a5a38', pink: '#f2a1bb', purple: '#8d63c9', tan: '#d2b48c', beige: '#e9dcc0',
  navy: '#26407a', maroon: '#93304a', teal: '#2f9c9c', gold: '#e9b64a', silver: '#c0c0c0', darkgreen: '#2f7c5a', lightblue: '#bfe3f2',
};
const NEUTRAL = '#b8ad9a'; // a fill we cannot read (a gradient, a pattern): a flat stand-in, so the shape still shows
const INK = '#5a3524'; // the outline colour of the drama cast

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\(\s*\d{1,3}(\.\d+)?%?\s*,\s*\d{1,3}(\.\d+)?%?\s*,\s*\d{1,3}(\.\d+)?%?\s*(,\s*[01]?(\.\d+)?)?\s*\)$/i;
const NUM = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/** A plain number inside the limit as a short string, or null. */
function num(v, max = LIMITS.coord) {
  const s = String(v == null ? '' : v).trim().replace(/(px|pt)$/i, '');
  if (!NUM.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && Math.abs(n) <= max ? String(Math.round(n * 100) / 100) : null;
}

/** A colour as hex / rgb() / none, or null when it is something we do not draw (url(...), currentColor, a CSS var). */
function color(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  if (s === 'none' || s === 'transparent') return 'none';
  if (HEX.test(s)) return s;
  if (RGB.test(s)) return s.replace(/\s+/g, '');
  return COLOR_NAMES[s] || null;
}

const TRANSFORM = /^(\s*(translate|scale|rotate)\(\s*[+-]?[\d.]+(e[+-]?\d+)?(\s*[, ]\s*[+-]?[\d.]+(e[+-]?\d+)?){0,2}\s*\)\s*)+$/i;

/** The inline `style="fill:#fff;stroke:#000"` Claude likes, folded into plain attributes (only the paint ones). */
function foldStyle(attrs) {
  const out = { ...attrs };
  const style = typeof out.style === 'string' ? out.style : '';
  delete out.style;
  for (const decl of style.split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const k = decl.slice(0, i).trim().toLowerCase();
    if (['fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin'].includes(k)) out[k] = decl.slice(i + 1).trim();
  }
  return out;
}

/** One element's attributes cleaned, or null when a shape lacks what it needs. `state.degraded` counts guessed paints. */
function cleanAttrs(tag, raw, state) {
  const a = foldStyle(raw && typeof raw === 'object' ? raw : {});
  const out = {};
  if (GEOM[tag]) {
    for (const [k, dflt] of Object.entries(GEOM[tag])) {
      if (a[k] === undefined) {
        if (dflt === null) return null; // a required size is missing
        continue;
      }
      const v = num(a[k]);
      if (v === null) return null; // present but not a plain number in range: the shape is dropped, never moved to the origin
      out[k] = v;
    }
  } else if (tag === 'path') {
    const d = typeof a.d === 'string' ? a.d.trim() : '';
    if (!d || d.length > LIMITS.d || !/^[MmLlHhVvCcSsQqTtAaZz\d\s.,eE+-]+$/.test(d)) return null;
    out.d = d;
  } else if (tag === 'polygon' || tag === 'polyline') {
    const p = typeof a.points === 'string' ? a.points.trim() : '';
    if (!p || p.length > LIMITS.points || !/^[\d\s.,eE+-]+$/.test(p)) return null;
    out.points = p;
  }
  for (const k of PAINT) {
    if (a[k] === undefined) continue;
    let c = color(a[k]);
    if (c === null) {
      state.degraded++;
      c = k === 'fill' ? NEUTRAL : INK;
    }
    out[k] = c;
  }
  for (const k of ['opacity', 'fill-opacity', 'stroke-opacity']) {
    const v = a[k] === undefined ? null : num(a[k], 1);
    if (v !== null && Number(v) >= 0) out[k] = v;
  }
  const sw = a['stroke-width'] === undefined ? null : num(a['stroke-width'], LIMITS.stroke);
  if (sw !== null && Number(sw) >= 0) out['stroke-width'] = sw;
  if (['butt', 'round', 'square'].includes(a['stroke-linecap'])) out['stroke-linecap'] = a['stroke-linecap'];
  if (['miter', 'round', 'bevel'].includes(a['stroke-linejoin'])) out['stroke-linejoin'] = a['stroke-linejoin'];
  if (typeof a.transform === 'string' && a.transform.length <= 120 && TRANSFORM.test(a.transform.trim())) out.transform = a.transform.trim();
  return out;
}

/** A raw element tree cut down to the whitelist; null when nothing drawable is left. Counts into `state`. */
function cleanNode(node, depth, state) {
  if (!node || typeof node !== 'object' || typeof node.tag !== 'string') return null;
  const tag = node.tag.toLowerCase();
  if (!TAGS.includes(tag) || depth > LIMITS.depth) {
    state.dropped++;
    return null;
  }
  if (state.kept >= LIMITS.elements) {
    state.dropped++;
    return null;
  }
  const attrs = cleanAttrs(tag, node.attrs, state);
  if (!attrs) {
    state.dropped++;
    return null;
  }
  state.kept++;
  const out = { tag, attrs, children: [] };
  if (tag === 'g' && Array.isArray(node.children)) {
    for (const c of node.children) {
      const k = cleanNode(c, depth + 1, state);
      if (k) out.children.push(k);
    }
  }
  return out;
}

/** Text -> a raw tree. Everything outside the whitelist is dropped with its contents; <svg> is a see-through wrapper. */
function tokenize(text, state) {
  const root = { tag: 'g', attrs: {}, children: [] };
  const stack = [root];
  let skip = 0; // inside a dropped element: how deep
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
  let m;
  while ((m = re.exec(text))) {
    if (m[2] === undefined) continue; // a comment, a declaration
    const closing = m[1] === '/';
    const name = m[2].toLowerCase();
    const self = m[4] === '/';
    if (skip) {
      if (!closing && !self) skip++;
      else if (closing) skip--;
      continue;
    }
    if (name === 'svg') continue;
    if (!TAGS.includes(name)) {
      if (!closing) state.dropped++;
      if (!closing && !self) skip = 1;
      continue;
    }
    if (closing) {
      if (stack.length > 1 && stack[stack.length - 1].tag === name) stack.pop();
      continue;
    }
    const attrs = {};
    const ar = /([a-zA-Z_:][\w:.-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    let a;
    while ((a = ar.exec(m[3]))) {
      const key = a[1].toLowerCase();
      if (key.startsWith('on') || key.includes('href')) continue; // events and links never get in
      attrs[key] = a[2] !== undefined ? a[2] : a[3] !== undefined ? a[3] : a[4] !== undefined ? a[4] : '';
    }
    const node = { tag: name, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!self) stack.push(node); // a shape written with a close tag: its (ignored) contents sit under it
  }
  return root;
}

/**
 * SVG text, or an element tree already checked, as a checked tree { tag: 'g', attrs, children } with `stats`.
 * Returns null when nothing drawable survives. Checking its own output returns the same tree.
 */
function sanitizeSvg(input) {
  const state = { kept: 0, dropped: 0, degraded: 0 };
  let raw = null;
  if (typeof input === 'string') {
    if (input.length > LIMITS.chars) return null;
    raw = tokenize(input, state);
  } else if (input && typeof input === 'object') {
    raw = input;
  }
  const tree = cleanNode(raw, 0, state);
  if (!tree || tree.tag !== 'g' || !hasShape(tree)) return null;
  return { tree, stats: state };
}

const hasShape = (n) => (n.tag !== 'g' ? true : n.children.some(hasShape));

/* ---------- the drawn size of an asset ---------- */

const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** A checked transform string (translate / scale / rotate only) as a matrix [a b c d e f]. */
function matrixOf(t) {
  let m = [1, 0, 0, 1, 0, 0];
  for (const x of String(t || '').matchAll(/(translate|scale|rotate)\(([^)]*)\)/gi)) {
    const v = x[2].split(/[\s,]+/).filter(Boolean).map(Number);
    const k = x[1].toLowerCase();
    if (k === 'translate') m = mul(m, [1, 0, 0, 1, v[0] || 0, v[1] || 0]);
    else if (k === 'scale') m = mul(m, [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0]);
    else {
      const r = ((v[0] || 0) * Math.PI) / 180;
      const c = Math.cos(r);
      const sn = Math.sin(r);
      m = mul(m, [1, 0, 0, 1, v[1] || 0, v[2] || 0]);
      m = mul(m, [c, sn, -sn, c, 0, 0]);
      m = mul(m, [1, 0, 0, 1, -(v[1] || 0), -(v[2] || 0)]);
    }
  }
  return m;
}

/** Points on a path's outline and control polygon (close enough for a bounding box). */
function pathPoints(d) {
  const pts = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  const ARGS = { m: 2, l: 2, t: 2, h: 1, v: 1, c: 6, s: 4, q: 4, a: 7, z: 0 };
  for (const seg of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
    const cmd = seg[1];
    const lower = cmd.toLowerCase();
    const rel = cmd === lower;
    const nums = (seg[2].match(/[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/gi) || []).map(Number);
    const n = ARGS[lower];
    if (lower === 'z') {
      x = sx;
      y = sy;
      continue;
    }
    for (let i = 0; i + n <= nums.length; i += n) {
      const a = nums.slice(i, i + n);
      if (lower === 'h') x = rel ? x + a[0] : a[0];
      else if (lower === 'v') y = rel ? y + a[0] : a[0];
      else {
        for (let j = 0; j + 1 < n; j += 2) {
          const px = rel ? x + a[j] : a[j];
          const py = rel ? y + a[j + 1] : a[j + 1];
          if (j + 2 >= n || lower === 'c' || lower === 's' || lower === 'q') pts.push([px, py]); // controls too: a box that errs a little large
          if (j + 2 >= n) {
            x = px;
            y = py;
          }
        }
      }
      if (lower === 'm' && i === 0) {
        sx = x;
        sy = y;
      }
      pts.push([x, y]);
    }
  }
  return pts;
}

/** The bounding box [x0, y0, x1, y1] of everything an asset draws (strokes not counted), or null. */
function bboxOf(tree) {
  const pts = [];
  const walk = (n, m) => {
    const mm = n.attrs && n.attrs.transform ? mul(m, matrixOf(n.attrs.transform)) : m;
    const a = n.attrs || {};
    const num = (k) => Number(a[k] || 0);
    const add = (x, y) => pts.push(at(mm, x, y));
    if (n.tag === 'rect') {
      add(num('x'), num('y'));
      add(num('x') + num('width'), num('y') + num('height'));
    } else if (n.tag === 'circle') {
      add(num('cx') - num('r'), num('cy') - num('r'));
      add(num('cx') + num('r'), num('cy') + num('r'));
    } else if (n.tag === 'ellipse') {
      add(num('cx') - num('rx'), num('cy') - num('ry'));
      add(num('cx') + num('rx'), num('cy') + num('ry'));
    } else if (n.tag === 'line') {
      add(num('x1'), num('y1'));
      add(num('x2'), num('y2'));
    } else if (n.tag === 'polygon' || n.tag === 'polyline') {
      const v = String(a.points || '').match(/[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/gi) || [];
      for (let i = 0; i + 1 < v.length; i += 2) add(Number(v[i]), Number(v[i + 1]));
    } else if (n.tag === 'path') {
      for (const [x, y] of pathPoints(String(a.d || ''))) add(x, y);
    }
    (n.children || []).forEach((c) => walk(c, mm));
  };
  walk(tree, [1, 0, 0, 1, 0, 0]);
  const fin = pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (!fin.length) return null;
  const r = [Math.min(...fin.map((p) => p[0])), Math.min(...fin.map((p) => p[1])), Math.max(...fin.map((p) => p[0])), Math.max(...fin.map((p) => p[1]))].map((v) => Math.round(v * 10) / 10);
  return r[2] - r[0] >= 1 && r[3] - r[1] >= 1 ? r : null;
}

/* ---------- placing assets in a shot ---------- */

const AT = ['far-left', 'left', 'center', 'right', 'far-right'];
const SIZES = ['small', 'medium', 'large'];

/** A drawing checked and measured: { tree, box }, or null when nothing drawable is in it. Takes a tree or SVG text. */
function drawing(input) {
  const checked = sanitizeSvg(input);
  const box = checked && bboxOf(checked.tree);
  return box ? { tree: checked.tree, box } : null;
}

/** A shot's items, cleaned: each { tree, at, size, front }, at most LIMITS.items. Takes `tree` (stored) or `svg` (text). */
function checkItems(items) {
  const out = [];
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || typeof it !== 'object') continue;
    const checked = sanitizeSvg(it.tree || it.svg);
    if (!checked) continue;
    const box = bboxOf(checked.tree); // worked out from the tree, so a stored shot checked again gets the same box
    out.push({ tree: checked.tree, ...(box ? { box } : {}), at: AT.includes(it.at) ? it.at : 'left', size: SIZES.includes(it.size) ? it.size : 'medium', ...(it.front === true ? { front: true } : {}) });
    if (out.length >= LIMITS.items) break;
  }
  return out;
}

/** The cleaned asset list: [{ id, name, tree }], unique ids, at most LIMITS.assets. */
function checkAssets(list) {
  const out = [];
  for (const a of Array.isArray(list) ? list : []) {
    if (!a || typeof a !== 'object') continue;
    const id = typeof a.id === 'string' ? a.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') : '';
    if (!id || out.some((x) => x.id === id)) continue;
    const checked = sanitizeSvg(a.tree || a.svg);
    if (!checked) continue;
    out.push({ id, name: String(a.name || id).slice(0, LIMITS.name), tree: checked.tree, stats: checked.stats });
    if (out.length >= LIMITS.assets) break;
  }
  return out;
}

/* ---------- the asking pass ---------- */

const ASSET_SCHEMA = {
  type: 'object',
  properties: {
    assets: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, svg: { type: 'string' } }, required: ['id', 'svg'] } },
    placements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          scene: { type: 'integer' },
          shot: { type: 'integer' },
          items: { type: 'array', items: { type: 'object', properties: { asset: { type: 'string' }, at: { type: 'string', enum: AT }, size: { type: 'string', enum: SIZES }, front: { type: 'boolean' } }, required: ['asset', 'at'] } },
        },
        required: ['scene', 'shot', 'items'],
      },
    },
  },
  required: ['assets', 'placements'],
};
// Things the narration names that no shot shows yet: put in the shot as objects, and drawn if the library lacks them.
ASSET_SCHEMA.properties.missing = {
  type: 'array',
  items: { type: 'object', properties: { scene: { type: 'integer' }, shot: { type: 'integer' }, name: { type: 'string' }, at: { type: 'string', enum: OBJECT_AT }, where: { type: 'string', enum: WHERE } }, required: ['scene', 'shot', 'name', 'where'] },
};

/** The shots that can carry scenery (person / two) as { scene, shot, place, say }. */
function sceneryShots(script) {
  const out = [];
  (script.scenes || []).forEach((s, si) => {
    const shots = s && s.visual && s.visual.type === 'drama' && Array.isArray(s.visual.shots) ? s.visual.shots : [];
    shots.forEach((sh, hi) => {
      if (sh && (sh.kind === 'person' || sh.kind === 'two')) out.push({ scene: si, shot: hi, place: sh.place, say: sh.say || '', objects: (sh.objects || []).map((o) => `${o.name} (${o.at})`) });
    });
  });
  return out;
}

/** How any picture is drawn: the same rules for scenery and for objects drawn to order. */
const DRAW_RULES = `- Flat colours, the same cartoon look as the cast: warm earthy palette (greens #3f9a72, #8fbf6a, browns #9a6a43, #7a5233, creams #fbf6ea, #e9dcc0, reds #d9483c, yellows #f1c63d, blues #3b7bd4) and ONE dark brown outline colour #5a3524 (stroke="#5a3524" stroke-linejoin="round") on the main shapes. The outline width is set when drawing, so give stroke-width 4.
- Use ONLY these elements: g, rect, circle, ellipse, path, polygon, polyline, line. Colours as hex in fill / stroke attributes. NOT allowed (they are dropped): gradients, filters, defs, style, text, image, use, animation, class, url(...), named CSS variables.`;

const assetPrompt = (script, shots) => `You are the set designer of a ${filmKind()}. The fixed places (home, bedroom, study, kitchen, classroom, coaching, street, village, office, shop, plain) already have walls, floors and a few furniture pieces. Draw the extra scenery and props this story needs that those places do NOT have, so each place looks like this story's own.

STORY: ${script.title || ''}. ${script.description || ''}
SHOTS (scene/shot index, its place, the line spoken):
${shots.map((s) => `- scene ${s.scene} shot ${s.shot}: place ${s.place}${s.say ? `, says "${s.say}"` : ''}${s.objects && s.objects.length ? `, already has ${s.objects.join(', ')}` : ''}`).join('\n')}
NARRATION by scene:
${(script.scenes || []).map((s, i) => `${i}: ${String((s && s.narration) || '').slice(0, 160)}`).join('\n')}

Return up to ${LIMITS.assets} assets (only ones the story really uses: for example a tea stall, a banana tree, a hospital bed, a school gate, a pond, a notice board) and where each goes.
Do NOT draw these, they are ready-made and already placed where the story needs them: ${OBJECT_NAMES.join(', ')}. Place nothing on a side of a shot that already has one of them.
HOW TO DRAW an asset (the "svg" field, SVG markup, no <svg> wrapper needed):
- A 400 x 400 box. The object stands on the ground at y=380, centred horizontally (x around 200), and fills most of the box (it is scaled to its drawn size, so draw it big, not tiny in a corner). Draw only the object: no ground, no sky, no background rectangle.
- Things a person holds or wears (an umbrella in a hand, a bag, a phone, a book) are NOT assets: people hold those through their own poses. An object lying on the ground by itself (a fallen umbrella, a bicycle, a basket) is fine.
${DRAW_RULES}
- At most 40 elements per asset. Draw things in their real proportions: a tree or a lamp post is tall and narrow (about twice as tall as wide), a rickshaw is wide and low. Chunky, simple shapes: nothing thinner than about 12 units (the picture is shown small, a thin leaf or hairline disappears). Pick fills that stand out from green grass and blue sky: a tree trunk is brown, not green.
PLACEMENT ("placements"): for the shots above where it helps, up to ${LIMITS.items} items each: asset (an id you drew), at (far-left | left | right | far-right: beside the people; center: far behind them, use it only for a big background object), size (small: below a person's waist, e.g. a basket or a bicycle | medium: about a person's height, e.g. a rickshaw, a door, a bench | large: taller than a person, e.g. a tree, a hut, a tea stall; it is scaled against the people, so pick by the real-life size), front (true only for a low prop in front of the people's feet, rare). Never block the middle: the people stand there. A shot may have no items. Do not put an asset on every shot.
Asset ids: short lowercase latin.
MISSING ("missing"): read the narration again. When it names a visible thing (an animal, food, a tool, a vehicle, furniture) that no shot of that scene has among its objects, list it here instead of drawing it as an asset (assets are for the setting: buildings, trees, stalls, gates): scene, shot (the one that fits best), name (a ready-made name above when there is one, else a plain English name; do not draw it here, it is drawn next), at (${OBJECT_AT.join(' | ')}), where (air: flies | top: on a table | big: stands beside the people | low: on the floor). At most ${MAX_ADDED}. Empty when nothing is missing.`;

/* ---------- objects drawn to order ---------- */

const MAX_ADDED = 4; // things the scenery call may add
const MAX_DRAWN = 12; // different objects drawn for one video
const PER_CALL = 4; // drawn by one call; the calls run side by side, so many objects take no longer than a few

const OBJECT_SCHEMA = {
  type: 'object',
  properties: { objects: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, svg: { type: 'string' }, tall: { type: 'number' } }, required: ['name', 'svg', 'tall'] } } },
  required: ['objects'],
};

const SPOT = { air: 'flies or floats in the air', top: 'stands on a table', big: 'stands on the ground beside the people', low: 'lies or sits on the floor' };

const objectPrompt = (script, list) => `You draw the props of a ${filmKind()}. Draw each of these ${list.length} objects, every one of them, as they look in Bangladesh.

STORY: ${script.title || ''}. ${script.description || ''}
OBJECTS:
${list.map((o) => `- "${o.name}": ${SPOT[o.where]}; tall between ${TALL[o.where][0]} and ${TALL[o.where][2]}`).join('\n')}

For each return: name (exactly as above), tall (its height in percent of a grown person's height, true to life but small things a little larger so they read on a phone) and svg (SVG markup, no <svg> wrapper needed):
- A 400 x 400 box, the object as big as fits, its lowest point at y=380 and centred at x=200, in its real proportions. Only the object: no ground, no shadow, no background. An animal or a vehicle faces RIGHT.
${DRAW_RULES}
- 8 to 40 elements: recognisable at a glance, with the details that make it that thing. Chunky shapes, nothing thinner than about 12 units.`;

const dramaShots = (script) => (script.scenes || []).flatMap((s) => (s && s.visual && s.visual.type === 'drama' && Array.isArray(s.visual.shots) ? s.visual.shots : []));

/**
 * Draws every object the shots name that the library lacks and that has no drawing yet: once per name, put in every
 * shot that names it. What failed is asked for once more; what still has no drawing is taken out of the shots.
 */
async function drawMissing(script, askJson) {
  const shots = dramaShots(script).filter((sh) => Array.isArray(sh.objects));
  const wanted = new Map();
  for (const o of shots.flatMap((sh) => sh.objects)) if (!isReady(o.name) && !o.tree && !wanted.has(o.name) && wanted.size < MAX_DRAWN) wanted.set(o.name, { name: o.name, where: whereOf(o) });
  const done = new Map();
  for (let round = 0; round < 2 && done.size < wanted.size; round++) {
    const left = [...wanted.values()].filter((o) => !done.has(o.name));
    const parts = [];
    for (let i = 0; i < left.length; i += PER_CALL) parts.push(left.slice(i, i + PER_CALL));
    await Promise.all(parts.map(async (part) => {
      try {
        const res = await askJson({ prompt: objectPrompt(script, part), schema: OBJECT_SCHEMA, name: 'objects', description: 'Drawn objects for a drama', maxTokens: 12000 });
        for (const r of Array.isArray(res && res.objects) ? res.objects : []) {
          const name = nameOf(r && r.name);
          const d = part.some((o) => o.name === name) ? drawing(r.svg) : null;
          if (d) done.set(name, { ...d, tall: Number(r.tall) });
        }
      } catch (e) {
        require('./cancel').throwIfStopped?.();
        log(`Drama objects: a drawing call failed: ${e.message}`);
      }
    }));
  }
  for (const sh of shots) {
    const objects = checkObjects(sh.objects.map((o) => (done.has(o.name) && !o.tree ? { ...o, ...done.get(o.name) } : o)).filter((o) => isReady(o.name) || o.tree), { two: sh.kind === 'two' });
    if (objects.length) sh.objects = objects;
    else delete sh.objects;
  }
  if (wanted.size) {
    const lost = [...wanted.keys()].filter((n) => !done.has(n));
    log(`Drama objects: drew ${[...done.keys()].join(', ') || 'none'}${lost.length ? `; could not draw ${lost.join(', ')}` : ''}`);
  }
}

/** Adds one object to a shot when it can show there (the checker keeps the limits); true when it is in. */
function addObject(shot, add) {
  const name = nameOf(add.name);
  if (!name || (shot.kind === 'person' && shot.a && shot.a.mood === 'sleep')) return false; // asleep: only the bed is shown
  if (shot.frame === 'close' && whereOf({ ...add, name }) !== 'air') return false; // a face shot: no room, no ground
  const objects = checkObjects([...(shot.objects || []), add], { two: shot.kind === 'two' });
  if (!objects.some((o) => o.name === name)) return false;
  shot.objects = objects;
  if (shot.kind === 'person' && shot.frame === 'mid' && needsGround(objects)) shot.frame = 'full';
  return true;
}

/** Puts the things the scenery call found missing into their shots. */
function addMissing(script, missing) {
  for (const m of (Array.isArray(missing) ? missing : []).slice(0, MAX_ADDED)) {
    const scene = m && (script.scenes || [])[m.scene];
    const shot = scene && scene.visual && scene.visual.type === 'drama' && Array.isArray(scene.visual.shots) ? scene.visual.shots[m.shot] : null;
    if (shot && (shot.kind === 'person' || shot.kind === 'two')) addObject(shot, { name: m.name, at: m.at, where: m.where });
  }
}

/**
 * The pictures of a checked drama script: objects the library lacks are drawn and scenery is designed, side by side;
 * then what the scenery call found missing is added and drawn. Never throws.
 */
async function withAssets(script, { ask } = {}) {
  const askJson = ask || require('./llm').askJson;
  try {
    const found = [];
    // scenery first: its prompt reads the shots' objects before the drawings land in them
    const scenery = withScenery(script, askJson, found);
    await Promise.all([scenery, drawMissing(script || {}, askJson), ...(isWhatIf() ? [require('./whatIf').drawHeroes(script || {}, askJson)] : [])]);
    if (found.length) {
      addMissing(script, found);
      await drawMissing(script, askJson);
    }
  } catch (e) {
    log(`Drama objects skipped: ${e.message}`);
  }
  return script;
}

/**
 * Asks Claude for the scenery of a checked drama script and puts the result in the shots as `items`; things it found
 * missing are pushed to `found`. Never throws:
 * on any failure the script comes back unchanged and the video uses the library places alone.
 */
async function withScenery(script, askJson, found) {
  try {
    const shots = sceneryShots(script || {});
    if (!shots.length) return script;
    const res = await askJson({ prompt: assetPrompt(script, shots), schema: ASSET_SCHEMA, name: 'set', description: 'Scenery assets for a drama and where they go', maxTokens: 12000 });
    if (Array.isArray(res && res.missing)) found.push(...res.missing);
    const assets = checkAssets(res && res.assets);
    const drawn = assets.length;
    const kept = assets.reduce((n, a) => n + a.stats.kept, 0);
    const dropped = assets.reduce((n, a) => n + a.stats.dropped, 0);
    const degraded = assets.reduce((n, a) => n + a.stats.degraded, 0);
    log(`Drama scenery: ${drawn}/${Array.isArray(res && res.assets) ? res.assets.length : 0} assets usable, ${kept} shapes kept, ${dropped} dropped, ${degraded} paints guessed`);
    if (!drawn) return script;
    const byId = Object.fromEntries(assets.map((a) => [a.id, a]));
    const scenes = (script.scenes || []).map((s) => s);
    for (const p of Array.isArray(res.placements) ? res.placements : []) {
      const scene = scenes[p && p.scene];
      const shot = scene && scene.visual && Array.isArray(scene.visual.shots) ? scene.visual.shots[p.shot] : null;
      if (!shot || (shot.kind !== 'person' && shot.kind !== 'two')) continue;
      // a small prop (a pot, a basket) becomes an object: scenery gives way to the people in a crowded shot, objects do not
      const placed = (Array.isArray(p.items) ? p.items : []).filter((it) => {
        const a = it && it.size === 'small' ? byId[it.asset] : null;
        return !a || !addObject(shot, { name: a.name, at: String(it.at).replace('far-', ''), where: 'big', tree: a.tree, tall: 24 });
      });
      const items = checkItems(placed.map((it) => ({ ...it, tree: byId[it && it.asset] && byId[it.asset].tree })).filter((it) => it.tree));
      // a side where a ready-made object already stands stays its own
      const full = (shot.objects || []).filter((o) => whereOf(o) === 'big').map((o) => o.at);
      const room = items.filter((it) => !full.includes(it.at.replace('far-', '')));
      if (room.length) shot.items = room;
    }
    return script;
  } catch (e) {
    log(`Drama scenery skipped: ${e.message}`);
    return script;
  }
}

module.exports = { drawing, drawMissing, objectPrompt, bboxOf, sanitizeSvg, checkItems, checkAssets, withAssets, sceneryShots, assetPrompt, ASSET_SCHEMA, AT, SIZES, LIMITS, INK };
