import React from 'react';
import { theme } from '../shared';

/*
 * The line-art look (themes with a `line` block, used by the maths-story mode): the drama's own cast and objects
 * redrawn as flat poster people: black outlines, two or three colours, dot eyes, near-empty places.
 * line: { mode: 'ink', accent } = black, white and one accent; line: { mode: 'color' } = a few flat colours on cream.
 * Everything is recoloured while it is drawn (`lined`), so scenery Claude drew is recoloured too and the drama-bd
 * look, which has no `line` block, is untouched.
 */

export const LINE_INK = '#16151b';

/** The theme's line look, or null. */
export const lineLook = () => theme().line || null;

const CORAL = '#ff7d61';
const TEAL = '#16abb2';
const YELLOW = '#ffd02b';
const NAVY = '#24304d';
const FLAT = [CORAL, TEAL, YELLOW, NAVY, '#ffffff', '#f3e6cf', '#e9c48d', '#a9714a', '#5a3b2a', LINE_INK, '#bfe3ea', '#5fae7c', '#c9cdd4', '#ffc9ad'];

/* ---------- colours ---------- */

const rgbOf = (c) => {
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);
  if (m) {
    const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(c);
  if (!m) return null;
  const p = m[1].split(',').map(Number);
  return p.slice(0, 3).some(Number.isNaN) ? null : p;
};
const lumOf = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
const satOf = ([r, g, b]) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255;

// one meaning whatever the look: outlines, hair, skin, lips, blush, tears
const INKS = ['#5a3524', '#2a1d18', '#231815', '#5b3a22', '#b4564f', '#3a2418', '#120b08', '#9a948b'];
const SKINS = { '#f6cfac': '#ffcfb4', '#e3b089': '#ffcfb4', '#dda277': '#eab089', '#c4845a': '#eab089', '#a9714a': '#b57f58', '#8c5a38': '#b57f58', '#eab990': '#ffcfb4' };
const WHITES = ['#d76a6a']; // the tongue: a dark mouth with a white one
const TEARS = ['rgba(140,205,255,0.9)', 'rgba(140,205,255,0.95)', 'rgba(170,220,255,0.85)', '#7cc4f2'];

/** A plain colour as this look draws it. `own`: colours with a fixed meaning for this one drawing (a person's clothes). */
const mapper = (look, own = {}) => {
  const seen = new Map();
  const map = (c) => {
    const k = c.toLowerCase();
    if (own[k]) return own[k];
    if (INKS.includes(k)) return LINE_INK;
    if (look.mode === 'ink' && WHITES.includes(k)) return '#ffffff';
    if (TEARS.includes(k)) return look.mode === 'ink' ? '#d3d9e4' : '#9ed4ee';
    const rgb = rgbOf(k);
    if (!rgb) return c;
    const a = rgb.length > 3 ? rgb[3] : 1;
    if (look.mode === 'ink') {
      if (SKINS[k]) return '#ffffff';
      if (a < 1) return satOf(rgb) > 0.3 ? 'rgba(0,0,0,0)' : c; // no blush, no glow
      const l = lumOf(rgb);
      if (l < 0.3) return LINE_INK;
      if (l > 0.82) return '#ffffff';
      if (satOf(rgb) > 0.22) return look.accent;
      return l < 0.5 ? LINE_INK : '#dcdce1';
    }
    if (SKINS[k]) return SKINS[k];
    if (a < 1) return c;
    let best = FLAT[0];
    let d = Infinity;
    for (const f of FLAT) {
      const q = rgbOf(f);
      const e = (q[0] - rgb[0]) ** 2 + (q[1] - rgb[1]) ** 2 + (q[2] - rgb[2]) ** 2;
      if (e < d) [best, d] = [f, e];
    }
    return best;
  };
  return (c) => {
    if (typeof c !== 'string' || c === 'none' || c === 'transparent' || c.startsWith('url(')) return c;
    if (!seen.has(c)) seen.set(c, map(c));
    return seen.get(c);
  };
};

// [cloth, its shade, its trim, trousers] of the cast's colours
const INK_CLOTH = (accent) => {
  const bright = [accent, accent, '#ffffff', LINE_INK];
  const black = [LINE_INK, '#4c4a56', accent, '#ffffff'];
  const white = ['#ffffff', '#e4e4e9', accent, LINE_INK];
  return { yellow: bright, orange: bright, red: bright, pink: bright, green: bright, black, blue: black, purple: black, maroon: black, white, grey: white, teal: white };
};
const COLOR_CLOTH = {
  yellow: [YELLOW, '#f0b912', NAVY, NAVY], orange: [CORAL, '#ea6247', '#ffffff', '#ffffff'], red: [CORAL, '#ea6247', YELLOW, NAVY], pink: ['#ffa08a', '#f2856c', '#ffffff', NAVY],
  green: ['#5fae7c', '#4a9566', '#ffffff', '#f3e6cf'], black: [LINE_INK, '#3c3a47', YELLOW, '#f3e6cf'], blue: [NAVY, '#3a4768', '#ffffff', '#f3e6cf'], purple: [NAVY, '#3a4768', CORAL, '#f3e6cf'],
  maroon: ['#c8503c', '#a83e2d', YELLOW, NAVY], white: ['#ffffff', '#e8e3da', CORAL, NAVY], grey: ['#c9cdd4', '#adb2bb', NAVY, NAVY], teal: [TEAL, '#0f8f96', '#ffffff', NAVY],
};

/** The clothes of a person drawn in `cloth` ([base, shade, trim] of the drama palette) and `color` as this look has them. */
export const clothMap = (look, color, cloth, trousers = []) => {
  const to = (look.mode === 'ink' ? INK_CLOTH(look.accent) : COLOR_CLOTH)[color];
  if (!to) return {};
  const out = {};
  for (const t of trousers) out[t.toLowerCase()] = to[3];
  cloth.forEach((c, i) => { out[c.toLowerCase()] = to[i]; });
  return out;
};

/* ---------- recolouring what a component draws ---------- */

const Tone = React.createContext(null);
const wrapped = new WeakMap();
/** The same component, its own drawing recoloured (it runs as itself, so its hooks work as usual). */
const wrap = (type) => {
  if (!wrapped.has(type)) {
    const W = (props) => toned(type(props), React.useContext(Tone));
    wrapped.set(type, W);
  }
  return wrapped.get(type);
};
const PAINT = ['fill', 'stroke'];

function toned(node, tone) {
  if (Array.isArray(node)) return node.map((n) => toned(n, tone));
  if (!React.isValidElement(node)) return node;
  const { type, props, key } = node;
  if (typeof type === 'function') return React.createElement(wrap(type), { ...props, key });
  const next = {};
  if (typeof type === 'string') for (const k of PAINT) if (props[k] !== undefined) next[k] = tone(props[k]);
  const kids = props.children;
  if (kids === undefined || kids === null) return React.cloneElement(node, next);
  return Array.isArray(kids) ? React.cloneElement(node, next, ...kids.map((c) => toned(c, tone))) : React.cloneElement(node, next, toned(kids, tone));
}

/** `Component`, recoloured when the theme has a line look; `own(props, look)` gives colours fixed for this drawing. */
export const lined = (Component, own) => (props) => {
  const look = lineLook();
  const drawn = Component(props);
  if (!look) return drawn;
  const tone = mapper(look, own ? own(props, look) : {});
  return <Tone.Provider value={tone}>{toned(drawn, tone)}</Tone.Provider>;
};

/* ---------- the face ---------- */

/** Dot eyes; wide open when shocked. Closed, smiling and heart eyes stay the drama's own. */
export const LineEye = ({ x, mood }) => {
  const y = 180;
  if (mood === 'shocked' || mood === 'scared') {
    return (
      <g>
        <circle cx={x} cy={y} r={13} fill="#ffffff" stroke={LINE_INK} strokeWidth={4} />
        <circle cx={x} cy={y} r={4.5} fill={LINE_INK} />
      </g>
    );
  }
  const look = mood === 'think' ? 4 : 0;
  const low = mood === 'shy' || mood === 'tired' || mood === 'sad' ? 3 : 0;
  return (
    <g>
      <ellipse cx={x + look} cy={y + low} rx={6} ry={mood === 'tired' ? 5 : 9} fill={LINE_INK} />
      {mood === 'tired' ? <path d={`M ${x - 12} ${y - 4} L ${x + 12} ${y - 4}`} stroke={LINE_INK} strokeWidth={4} strokeLinecap="round" /> : null}
    </g>
  );
};

export const LineNose = () => <path d="M 203 184 Q 188 200 194 210 Q 200 216 209 210" fill="none" stroke={LINE_INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />;

/* ---------- places ---------- */

/** A place as a poster draws it: one flat ground, a floor line and one or two outlined things at the sides. */
export const LinePlace = ({ name, W, H, night = false }) => {
  const look = lineLook();
  const T = theme();
  const ink = look.mode === 'ink';
  const a = ink ? look.accent : CORAL;
  const b = ink ? '#ffffff' : TEAL;
  const c = ink ? LINE_INK : NAVY;
  const pale = ink ? '#ffffff' : '#fffdf8';
  const portrait = H > W;
  const floor = H * 0.74;
  const u = Math.min(W, H) / 1080;
  const L = W * (portrait ? 0.05 : 0.09);
  const R = W * (portrait ? 0.95 : 0.91);
  const top = H * (portrait ? 0.24 : 0.16);
  const ln = { stroke: LINE_INK, strokeWidth: 6 * u, strokeLinejoin: 'round', strokeLinecap: 'round' };
  const at = (x, y, node, s = 1) => <g transform={`translate(${x} ${y}) scale(${u * s})`}>{node}</g>;
  const l = { stroke: LINE_INK, strokeWidth: 6, strokeLinejoin: 'round', strokeLinecap: 'round' };
  const window_ = (
    <g>
      <rect x={-110} y={0} width={220} height={250} rx={8} fill={night ? c : pale} {...l} />
      {night ? <circle cx={44} cy={70} r={24} fill={ink ? a : YELLOW} /> : <circle cx={-44} cy={72} r={26} fill={ink ? a : YELLOW} {...l} />}
      <path d="M 0 0 L 0 250 M -110 125 L 110 125" {...l} stroke={night ? '#ffffff' : LINE_INK} strokeWidth={5} />
      <rect x={-126} y={246} width={252} height={20} rx={8} fill={pale} {...l} />
    </g>
  );
  const plant = (
    <g>
      <path d="M 0 -80 Q -70 -150 -58 -230 Q -6 -190 0 -90 Q 0 -200 54 -262 Q 78 -170 4 -80" fill={ink ? a : '#5fae7c'} {...l} />
      <path d="M -52 -84 L 52 -84 L 38 0 L -38 0 Z" fill={pale} {...l} />
    </g>
  );
  const shelf = (
    <g>
      {[0, 130].map((y, r) => (
        <g key={y}>
          {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={-96 + i * 36} y={y - 78 + ((i + r) % 3) * 10} width={30} height={78 - ((i + r) % 3) * 10} rx={3} fill={[a, pale, c, b, a][(i + r) % 5]} {...l} />)}
          <path d={`M -120 ${y} L 120 ${y}`} {...l} strokeWidth={9} />
        </g>
      ))}
    </g>
  );
  const board = (w, h) => (
    <g>
      <rect x={-w / 2} y={0} width={w} height={h} rx={10} fill={ink ? pale : CORAL} {...l} />
      <path d={`M ${-w * 0.38} ${h * 0.26} L ${-w * 0.1} ${h * 0.26} M ${-w * 0.38} ${h * 0.46} L ${w * 0.02} ${h * 0.46} M ${w * 0.16} ${h * 0.3} L ${w * 0.36} ${h * 0.3} M ${w * 0.16} ${h * 0.5} L ${w * 0.3} ${h * 0.5}`} fill="none" stroke={ink ? LINE_INK : '#ffffff'} strokeWidth={7} strokeLinecap="round" />
      {ink ? <rect x={w * 0.16} y={h * 0.64} width={w * 0.2} height={h * 0.18} rx={6} fill={a} {...l} /> : null}
      <rect x={-w / 2 - 14} y={h - 6} width={w + 28} height={20} rx={8} fill={pale} {...l} />
    </g>
  );
  const tree = (
    <g>
      <path d="M -13 0 L -9 -190 L 9 -190 L 13 0 Z" fill={pale} {...l} />
      <path d="M 0 -430 Q 96 -430 100 -340 Q 150 -280 90 -220 Q 0 -160 -90 -220 Q -150 -280 -100 -340 Q -96 -430 0 -430 Z" fill={ink ? a : '#5fae7c'} {...l} />
    </g>
  );
  const hut = (
    <g>
      <rect x={-130} y={-150} width={260} height={150} fill={pale} {...l} />
      <path d="M -170 -140 L -96 -270 L 96 -270 L 170 -140 Z" fill={ink ? LINE_INK : CORAL} {...l} />
      <rect x={-32} y={-104} width={64} height={104} fill={ink ? a : YELLOW} {...l} />
    </g>
  );
  const tower = (h, fill) => (
    <g>
      <rect x={-105} y={-h} width={210} height={h} fill={fill} {...l} />
      {Array.from({ length: Math.floor((h - 60) / 95) * 2 }).map((_, i) => <rect key={i} x={i % 2 ? 24 : -70} y={-h + 34 + Math.floor(i / 2) * 95} width={46} height={52} fill={night ? (ink ? a : YELLOW) : fill === c ? '#ffffff' : pale} {...l} strokeWidth={5} />)}
    </g>
  );
  const stall = (
    <g>
      <rect x={-150} y={-150} width={300} height={150} fill={pale} {...l} />
      <path d="M -150 -150 L -150 -360 M 150 -150 L 150 -360" {...l} />
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M ${-174 + i * 58} -430 L ${-116 + i * 58} -430 L ${-116 + i * 58} -350 Q ${-145 + i * 58} -318 ${-174 + i * 58} -350 Z`} fill={i % 2 ? '#ffffff' : a} {...l} />)}
      {[-90, -20, 50].map((x) => <circle key={x} cx={x + 20} cy={-178} r={28} fill={ink ? a : YELLOW} {...l} />)}
    </g>
  );
  const sofa = (
    <g>
      <rect x={-150} y={-190} width={300} height={130} rx={30} fill={ink ? a : TEAL} {...l} />
      <rect x={-172} y={-110} width={344} height={92} rx={26} fill={ink ? a : TEAL} {...l} />
      <path d="M -130 -18 L -130 0 M 130 -18 L 130 0" {...l} strokeWidth={12} />
    </g>
  );
  const S = portrait ? 0.95 : 0.9;
  const things = {
    home: <>{at(R - 130 * u, top, window_, S)}{at(L + 90 * u, floor, sofa, S)}</>,
    bedroom: <>{at(R - 130 * u, top, window_, S)}{at(L + 50 * u, floor, plant, 1.2)}</>,
    study: <>{at(R - 120 * u, top + 90 * u, shelf, S)}{at(L + 50 * u, floor, plant, 1.2)}</>,
    kitchen: <>{at(R - 130 * u, top, window_, S)}{at(L + 130 * u, top + 90 * u, shelf, S)}</>,
    classroom: at(W / 2, portrait ? H * 0.16 : H * 0.1, board(portrait ? 800 : 1200, 300)),
    coaching: at(W / 2, portrait ? H * 0.16 : H * 0.1, board(portrait ? 800 : 1200, 300)),
    office: <>{at(L + 180 * u, top - 20 * u, board(330, 220), S)}{at(R - 60 * u, floor, plant, 1.3)}</>,
    shop: <>{at(L + 130 * u, floor, stall, S)}{at(R - 120 * u, top + 90 * u, shelf, S)}</>,
    hospital: <>{at(R - 130 * u, top, window_, S)}{at(L + 130 * u, top, <><rect x={-80} y={0} width={160} height={160} rx={18} fill={pale} {...l} /><path d="M -18 28 H 18 V 62 H 52 V 98 H 18 V 132 H -18 V 98 H -52 V 62 H -18 Z" fill={a} {...l} /></>)}</>,
    street: <>{at(L + 40 * u, floor, tower(620, pale))}{at(R - 40 * u, floor, tower(480, c))}{at(R - 250 * u, floor, tree, 0.8)}</>,
    village: <>{at(L + 150 * u, floor, hut, S)}{at(R - 90 * u, floor, tree, 1.15)}</>,
  }[name];
  return (
    <g>
      <rect x={-W} y={-H} width={W * 3} height={H * 3} fill={T.bg[0]} />
      {things || null}
      <path d={`M ${-W} ${floor} L ${W * 2} ${floor}`} {...ln} />
    </g>
  );
};
