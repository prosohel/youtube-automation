import React from 'react';
import { random } from 'remotion';

/*
 * The drama cast: Bangladeshi people drawn in code (no image files, no licence to track). One person stands in a
 * 400 x 1000 box, head at the top, feet at the bottom; a shot crops the box (close / mid / full) by its viewBox.
 * Hair and head coverings come with the kind (a braid, a bun, the anchal over the head, a hijab, a tupi); the clothes
 * are an `outfit` (salwar kameez, saree, panjabi, shirt, t-shirt, school uniform, suit, lungi, burqa), each kind
 * having its usual one by default. Faces carry the mood; the mouth moves while `talking`. Poses move the arms, and
 * sit / walk move the whole body.
 * Every pixel is a pure function of the props and `t` (the frame, held on twos by the caller).
 */

import { Baby, BABY_HEAD } from './Baby';
import { clothMap, lined, lineLook, LineEye, LineNose } from './Line';

export const PERSON_W = 400;
export const PERSON_H = 1000;

export const SKIN = { 1: ['#f6cfac', '#e3b089'], 2: ['#dda277', '#c4845a'], 3: ['#a9714a', '#8c5a38'] };
// Outfit colour: [main, shade, the orna / border that goes with it].
export const CLOTH = {
  pink: ['#f2a1bb', '#d9809d', '#a6e3cf'],
  red: ['#d9483c', '#b5352b', '#f5c64f'],
  maroon: ['#93304a', '#76233a', '#e9b64a'],
  orange: ['#ef8d3d', '#d0702a', '#fbe3a2'],
  yellow: ['#f1c63d', '#d6a922', '#3e7fc4'],
  green: ['#3f9a72', '#2f7c5a', '#a8243c'],
  teal: ['#2f9c9c', '#227c7c', '#f2d27a'],
  blue: ['#3b7bd4', '#2c62b0', '#f3cf55'],
  purple: ['#8d63c9', '#7049ab', '#f2c94c'],
  white: ['#f3f0e8', '#d9d4c7', '#c9473b'],
  black: ['#2b2a30', '#1c1b20', '#c9a24a'],
  grey: ['#8b9098', '#6f747c', '#e6c35a'],
};
export const HAIR = '#231815';
export const GREY = '#cfcac2';
export const INK = '#2a1d18';
const LIP = '#b4564f';
export const BLUSH = 'rgba(235,110,110,0.28)';
// One warm dark-brown outline on every silhouette shape (head, hair, garment, arms, hands, feet); decoration stays unstroked.
export const OUT = '#5a3524';
const SW = 5; // the outline's width in person units; a shot passes `ink` so it keeps the same width on screen at any crop
export const InkContext = React.createContext(SW);
const useLn = () => ({ stroke: OUT, strokeWidth: React.useContext(InkContext), strokeLinejoin: 'round' });

export const FEMALE = ['girl', 'woman', 'mother', 'grandma', 'hijabi', 'littlegirl'];
// What people can wear (src/dramaVisuals.js OUTFITS keeps the same list).
export const OUTFITS = ['salwar', 'saree', 'panjabi', 'shirt', 'tshirt', 'school', 'suit', 'lungi', 'burqa', 'frock', 'teacher', 'doctor', 'police', 'shopkeeper'];
const LITTLE = ['littleboy', 'littlegirl', 'baby'];
export const LITTLE_HEAD = 1.3; // a small child's head is big for the body
/** How tall a kind of person stands against a grown one. */
export const heightOf = (kind) => ({ girl: 0.94, boy: 0.94, littleboy: 0.64, littlegirl: 0.62, baby: 0.335 }[kind] || 1);
export const isLittle = (kind) => LITTLE.includes(kind);

/* ---------- arms ---------- */

// Each pose: [arm on the viewer's left, arm on the viewer's right], as shoulder -> elbow -> hand.
const ARMS = {
  stand: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [300, 440], [288, 560]]],
  wave: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [352, 250], [342, 140]]],
  point: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [350, 360], [430, 330]]],
  chest: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [300, 440], [214, 380]]],
  face: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [304, 400], [250, 205]]],
  phone: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [352, 330], [300, 236]]], // held at the ear, clear of the eye
  hold: [[[122, 312], [108, 430], [168, 470]], [[278, 312], [292, 430], [232, 470]]],
  arms: [[[122, 312], [126, 440], [262, 420]], [[278, 312], [274, 452], [140, 432]]],
  head: [[[122, 312], [64, 230], [146, 118]], [[278, 312], [336, 230], [254, 118]]],
  cover: [[[122, 312], [60, 300], [172, 196]], [[278, 312], [340, 300], [228, 196]]],
  pray: [[[122, 312], [128, 450], [162, 370]], [[278, 312], [272, 450], [238, 370]]],
  clap: [[[122, 312], [118, 440], [192, 392]], [[278, 312], [282, 440], [208, 392]]],
  thumbs: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [336, 430], [334, 336]]],
  shrug: [[[122, 312], [66, 420], [22, 352]], [[278, 312], [334, 420], [378, 352]]],
  hips: [[[122, 312], [58, 424], [128, 520]], [[278, 312], [342, 424], [272, 520]]],
  hug: [[[122, 312], [150, 420], [214, 430]], [[278, 312], [352, 360], [428, 336]]],
  sit: [[[122, 312], [108, 440], [150, 548]], [[278, 312], [292, 440], [250, 548]]],
  run: [[[122, 312], [100, 420], [150, 440]], [[278, 312], [300, 420], [250, 440]]], // pumped by the frame in armsAt
  lie: [[[122, 312], [104, 440], [116, 560]], [[278, 312], [296, 440], [284, 560]]], // laid down by Lying in index.jsx
  away: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [300, 440], [288, 560]]],
  holdhand: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [330, 430], [372, 536]]], // the hand towards the other person
  bedside: [[[122, 312], [108, 420], [152, 384]], [[278, 312], [292, 420], [214, 392]]], // sitting by a bed, both hands on the one in it
  walk: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [300, 440], [288, 560]]], // swung by the frame in armsAt
};

const UPPER = 128; // shoulder -> elbow
const FORE = 124; // elbow -> wrist: an arm keeps these two lengths in every pose and frame

/**
 * A real two-bone arm: the shoulder and the hand are given, the elbow is solved so both bones keep their length.
 * The elbow bends to the same side as the pose table's elbow; a hand out of reach is pulled in to full stretch.
 */
function rig(pose, hand) {
  const [a, b0] = pose;
  const dx = hand[0] - a[0];
  const dy = hand[1] - a[1];
  const d0 = Math.hypot(dx, dy) || 1;
  const d = Math.min(UPPER + FORE - 1, Math.max(Math.abs(UPPER - FORE) + 1, d0));
  const base = Math.atan2(dy, dx);
  const al = Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d))));
  const side = dx * (b0[1] - a[1]) - dy * (b0[0] - a[0]) >= 0 ? 1 : -1; // which side the table's elbow is on
  const ang = base + side * al;
  return [a, [a[0] + UPPER * Math.cos(ang), a[1] + UPPER * Math.sin(ang)], [a[0] + (dx / d0) * d, a[1] + (dy / d0) * d]];
}

/** How far a hand moves off its place in this pose: waving swings the wrist, a pointing hand nods while talking. Returns [dx, dy] of the right hand. */
function handMotion(pose, t, gesture) {
  if (pose === 'wave') return [Math.sin(t / 3) * 34, Math.cos(t / 3) * 8];
  if (pose !== 'point' || !gesture) return [0, 0];
  const ph = Math.sin(Math.PI * ((t % 16) / 16)) * gesture;
  return [ph * 14, -ph * 22];
}

const smooth = (v) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

const BEAT = 44; // one talking gesture: the hand rises, stays up a moment, settles, and is at rest again before the next

/** How far each hand is raised (0..1, [left, right]) at frame `t` of talking. Which hand, and how high, follow the seed, so two people never gesture in step. */
function talkLift(t, seed) {
  const k = Math.floor(t / BEAT);
  const f = t % BEAT;
  const r = random(`gest-${seed}-${k}`);
  if (r < 0.25) return [0, 0];
  const up = smooth(f / 14) * (1 - smooth((f - 27) / 15)) * (0.88 + 0.12 * random(`gest-size-${seed}-${k}`));
  if (r < 0.65) return [0, up];
  if (r < 0.85) return [up, 0];
  return [up * 0.9, up * 0.9]; // both, for emphasis
}

/**
 * A hanging arm raised by `lift`: it turns at its joints (the forearm swings out and up about an elbow that stays by
 * the ribs) instead of chasing a moving hand, so the elbow can never flip to the other side of the body. Pointing
 * sideways the forearm is drawn shorter, as if it came towards us: it stays in the frame and off the other person.
 */
function raise([a, b, c], lift) {
  if (!lift) return [a, b, c];
  const out = a[0] < 200 ? 1 : -1; // turning outwards: clockwise for the arm on the viewer's left
  const up = Math.atan2(b[1] - a[1], b[0] - a[0]) - out * lift * 0.08; // the elbow tucks in a little
  const fore = Math.atan2(c[1] - b[1], c[0] - b[0]) + out * lift * 2.65;
  const len = FORE * (1 - 0.32 * Math.abs(Math.cos(fore)) * Math.min(1, lift * 3));
  const e = [a[0] + UPPER * Math.cos(up), a[1] + UPPER * Math.sin(up)];
  return [a, e, [e[0] + len * Math.cos(fore), e[1] + len * Math.sin(fore)]];
}

/** The pose's arms for this frame: walking swings them, clapping brings the hands together and apart, `gesture` (0..1) is how much they move with the talking. */
export function armsAt(pose, t, gesture = 0, seed = 1) {
  let table;
  if (pose === 'walk') {
    const sw = Math.sin(t / 5);
    table = [
      [[122, 312], [108 + sw * 22, 440], [116 + sw * 48, 556]],
      [[278, 312], [292 - sw * 22, 440], [284 - sw * 48, 556]],
    ];
  } else if (pose === 'run') {
    const sw = Math.sin(t / 2.6);
    table = [
      [[122, 312], [96, 420], [146 + sw * 34, 440 - sw * 70]],
      [[278, 312], [304, 420], [254 + sw * 34, 440 + sw * 70]],
    ];
  } else if (pose === 'clap') {
    const k = Math.abs(Math.sin(t / 3)) * 20;
    table = [
      [[122, 312], [118, 440], [192 - k, 392]],
      [[278, 312], [282, 440], [208 + k, 392]],
    ];
  } else {
    table = ARMS[pose] || ARMS.stand;
  }
  const m = handMotion(pose, t, gesture);
  const arms = [rig(table[0], table[0][2]), rig(table[1], [table[1][2][0] + m[0], table[1][2][1] + m[1]])];
  if (pose !== 'stand' || !gesture) return arms;
  const lift = talkLift(t, seed);
  return arms.map((arm, i) => raise(arm, lift[i] * gesture));
}

/** A point `k` of the way from p to q. */
const lerp = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];

/** shoulder -> elbow -> end as one path with a rounded elbow; `from` skips that share of the upper arm (so no ring shows on the shoulder). */
const limb = (a, b, c, from = 0, bend = 0.4) => {
  const s0 = lerp(a, b, from);
  const p1 = lerp(b, a, bend);
  const p2 = lerp(b, c, bend);
  return `M ${s0[0]} ${s0[1]} L ${p1[0]} ${p1[1]} Q ${b[0]} ${b[1]} ${p2[0]} ${p2[1]} L ${c[0]} ${c[1]}`;
};

// The hand, in its own frame: the wrist at the origin and the fingers pointing down (+y). A palm that narrows to the
// wrist and ends in a rounded fingertip edge, three finger lines, and a thumb on the side that faces the body.
const PALM = 'M -10 -6 C -16 6 -17 22 -16 38 Q -15 52 -7 56 Q 0 59 7 56 Q 15 52 16 38 C 17 22 16 6 10 -6 Z';
const Hand = ({ tone, inner }) => {
  const ln = useLn();
  return (
    <g>
      <ellipse cx={inner * 14} cy={17} rx={6.5} ry={14} transform={`rotate(${inner * -18} ${inner * 14} 17)`} fill={tone} {...ln} />
      <path d={PALM} fill={tone} {...ln} />
      <path d="M -5.5 47 L -5.5 57 M 0 48 L 0 59 M 5.5 47 L 5.5 57" fill="none" stroke={OUT} strokeWidth={2.2} strokeLinecap="round" opacity={0.75} />
    </g>
  );
};

export const Arm = ({ pts, cloth, tone, w = 44, sleeve, thumb = false, side = 'l' }) => {
  const ln = useLn();
  const sw = ln.strokeWidth;
  const [a0, b, c] = pts;
  const a = [a0[0] + (a0[0] < 200 ? 30 : -30), a0[1] + 22]; // from the shoulder joint a little in and down, inside the garment
  const cuff = sleeve === 'short' ? 0.45 : 0.86; // how far down the forearm the sleeve goes
  const e = lerp(b, c, cuff);
  const skin = limb(a, b, c, 0.5);
  const cloth_ = limb(a, b, e, 0, 0.4);
  const edge = limb(a, b, e, 0.16, 0.4); // the sleeve's outline starts just below the shoulder, flat: no ring or bump on the body
  const dl = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
  const px = -(c[1] - b[1]) / dl;
  const py = (c[0] - b[0]) / dl;
  const half = w / 2 + sw / 2;
  const dx = c[0] - b[0];
  const dy = c[1] - b[1];
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI - 90; // the hand's long axis follows the forearm
  return (
    <g>
      <path d={skin} fill="none" stroke={OUT} strokeWidth={w * 0.72 + sw * 2} strokeLinecap="round" strokeLinejoin="round" />
      <path d={edge} fill="none" stroke={OUT} strokeWidth={w + sw * 2} strokeLinecap="butt" strokeLinejoin="round" />
      <path d={skin} fill="none" stroke={tone} strokeWidth={w * 0.72} strokeLinecap="round" strokeLinejoin="round" />
      <path d={cloth_} fill="none" stroke={cloth} strokeWidth={w} strokeLinecap="butt" strokeLinejoin="round" />
      <path d={`M ${e[0] - px * half} ${e[1] - py * half} L ${e[0] + px * half} ${e[1] + py * half}`} stroke={OUT} strokeWidth={sw} strokeLinecap="round" />
      {/* the hand: its long axis follows the forearm, the thumb faces the body (the viewer's left arm's thumb is on its right) */}
      <g transform={`translate(${c[0]} ${c[1]}) rotate(${ang})`}>
        <Hand tone={tone} inner={side === 'l' ? 1 : -1} />
      </g>
      {thumb ? <rect x={c[0] - 7} y={c[1] - w * 0.95} width={14} height={w * 0.6} rx={7} fill={tone} {...ln} strokeWidth={3} /> : null}
    </g>
  );
};

/* ---------- held things ---------- */

const Held = ({ what, accent }) => {
  if (what === 'phone') {
    return (
      <g>
        <rect x={-34} y={-58} width={68} height={116} rx={12} fill="#1b1b22" />
        <rect x={-28} y={-50} width={56} height={96} rx={6} fill={accent || '#4fa3ff'} opacity={0.85} />
      </g>
    );
  }
  if (what === 'book') {
    return (
      <g>
        <rect x={-70} y={-50} width={140} height={100} rx={6} fill="#c0392b" />
        <rect x={-62} y={-44} width={124} height={88} rx={4} fill="#fbf6e9" />
        <path d="M 0 -44 L 0 44" stroke="#c9bfa6" strokeWidth={4} />
        {[0, 1, 2, 3].map((i) => <rect key={i} x={-52} y={-30 + i * 18} width={40} height={4} fill="#c9bfa6" />)}
        {[0, 1, 2, 3].map((i) => <rect key={`r${i}`} x={12} y={-30 + i * 18} width={40} height={4} fill="#c9bfa6" />)}
      </g>
    );
  }
  if (what === 'paper') {
    return (
      <g>
        <rect x={-56} y={-72} width={112} height={144} rx={4} fill="#fffdf7" stroke="#d8d0bd" strokeWidth={3} />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={-42} y={-50 + i * 22} width={i % 2 ? 60 : 84} height={5} fill="#c9bfa6" />)}
        <circle cx={30} cy={-46} r={18} fill="none" stroke="#d8342b" strokeWidth={5} />
      </g>
    );
  }
  if (what === 'baby') {
    // a baby asleep, wrapped in a soft blanket, the head on the holder's arm (viewer's left)
    const ln = { stroke: OUT, strokeWidth: 5, strokeLinejoin: 'round' };
    return (
      <g transform="translate(0 -34) rotate(-10)">
        <path d="M -104 -8 Q -96 -62 -30 -56 Q 70 -52 118 0 Q 128 30 96 42 Q 0 66 -70 46 Q -108 30 -104 -8 Z" fill="#f6d5dd" {...ln} />
        <circle cx={-62} cy={-10} r={46} fill="#fff3f5" {...ln} />
        <circle cx={-60} cy={-6} r={35} fill="#eab990" {...ln} />
        <path d="M -76 -36 Q -60 -48 -46 -34 Q -58 -32 -62 -24 Q -66 -34 -76 -36 Z" fill={HAIR} />
        <path d="M -80 -6 Q -74 0 -68 -6 M -54 -6 Q -48 0 -42 -6" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <ellipse cx={-61} cy={13} rx={11} ry={8} fill="#ffffff" stroke={OUT} strokeWidth={3} />
        <circle cx={-61} cy={15} r={4.5} fill="#8fb8e8" />
        <ellipse cx={-80} cy={6} rx={7} ry={4.5} fill={BLUSH} />
        <ellipse cx={-42} cy={6} rx={7} ry={4.5} fill={BLUSH} />
        <path d="M -20 -54 Q 24 -10 -14 54 M 30 -44 Q 62 0 34 52" fill="none" stroke="#dba6b4" strokeWidth={5} strokeLinecap="round" />
      </g>
    );
  }
  if (what === 'tiffin') {
    return (
      <g>
        <rect x={-50} y={-40} width={100} height={80} rx={14} fill="#c7ccd4" stroke="#8d939c" strokeWidth={4} />
        <path d="M -50 -6 L 50 -6 M -50 18 L 50 18" stroke="#8d939c" strokeWidth={4} />
        <path d="M -30 -40 Q 0 -80 30 -40" fill="none" stroke="#8d939c" strokeWidth={6} />
      </g>
    );
  }
  return null;
};

/* ---------- faces ---------- */

/** The mouth for this frame: the mood's shape at rest, or open/closed syllables while talking. */
export function mouthShape(mood, talking, t, seed) {
  if (talking) {
    const k = Math.floor(t / 3);
    const r = random(`talk-${seed}-${k}`);
    return r < 0.2 ? 'closed' : r < 0.55 ? 'small' : r < 0.85 ? 'open' : 'wide';
  }
  return { happy: 'smile', sad: 'frown', cry: 'cry', shocked: 'o', angry: 'tight', think: 'side', sleep: 'closed', laugh: 'laugh', scared: 'wobble', worried: 'wavy', shy: 'shy', tired: 'flat', proud: 'smirk', love: 'smile' }[mood] || 'rest';
}

const Mouth = ({ shape }) => {
  const y = 232;
  switch (shape) {
    case 'smile':
      return <path d={`M 176 ${y - 4} Q 200 ${y + 22} 224 ${y - 4} Q 200 ${y + 6} 176 ${y - 4} Z`} fill="#8e2f33" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
    case 'frown':
      return <path d={`M 182 ${y + 8} Q 200 ${y - 6} 218 ${y + 8}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case 'cry':
      return <path d={`M 178 ${y + 10} Q 188 ${y - 6} 200 ${y - 2} Q 212 ${y - 6} 222 ${y + 10} Q 200 ${y + 2} 178 ${y + 10} Z`} fill="#7a2a2e" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
    case 'o':
      return <ellipse cx={200} cy={y + 4} rx={11} ry={15} fill="#7a2a2e" stroke={INK} strokeWidth={3} />;
    case 'tight':
      return <path d={`M 182 ${y + 2} L 218 ${y}`} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
    case 'side':
      return <path d={`M 186 ${y + 2} Q 204 ${y + 6} 218 ${y - 3}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case 'closed':
      return <path d={`M 186 ${y} Q 200 ${y + 5} 214 ${y}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case 'laugh':
      return (
        <g>
          <path d={`M 172 ${y - 6} Q 200 ${y + 36} 228 ${y - 6} Z`} fill="#7a2a2e" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <path d={`M 176 ${y - 4} L 224 ${y - 4} L 220 ${y + 4} L 180 ${y + 4} Z`} fill="#ffffff" />
          <ellipse cx={200} cy={y + 18} rx={12} ry={6} fill="#d76a6a" />
        </g>
      );
    case 'wobble':
      return <path d={`M 186 ${y + 6} Q 190 ${y - 4} 196 ${y + 4} Q 202 ${y - 4} 208 ${y + 4} Q 212 ${y - 4} 216 ${y + 6} Q 200 ${y + 14} 186 ${y + 6} Z`} fill="#7a2a2e" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
    case 'wavy':
      return <path d={`M 182 ${y + 4} Q 191 ${y - 3} 200 ${y + 4} Q 209 ${y + 10} 218 ${y + 2}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case 'shy':
      return <path d={`M 190 ${y + 2} Q 200 ${y + 8} 210 ${y + 2}`} fill="none" stroke={LIP} strokeWidth={4.5} strokeLinecap="round" />;
    case 'flat':
      return <path d={`M 186 ${y + 3} L 214 ${y + 3}`} stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case 'smirk':
      return <path d={`M 182 ${y + 2} Q 204 ${y + 10} 222 ${y - 6}`} fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
    case 'small':
      return <ellipse cx={200} cy={y + 2} rx={12} ry={6} fill="#7a2a2e" stroke={INK} strokeWidth={3} />;
    case 'open':
      return <ellipse cx={200} cy={y + 3} rx={14} ry={11} fill="#7a2a2e" stroke={INK} strokeWidth={3} />;
    case 'wide':
      return <path d={`M 182 ${y - 2} Q 200 ${y + 26} 218 ${y - 2} Z`} fill="#7a2a2e" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
    default:
      return <path d={`M 184 ${y} Q 200 ${y + 9} 216 ${y}`} fill="none" stroke={LIP} strokeWidth={4.5} strokeLinecap="round" />;
  }
}

const Eye = ({ x, mood, blink, female, tone }) => {
  const y = 178;
  if (mood === 'love') {
    // heart eyes
    return <path d={`M ${x} ${y + 12} L ${x - 13} ${y - 1} A 7 7 0 0 1 ${x} ${y - 8} A 7 7 0 0 1 ${x + 13} ${y - 1} Z`} fill="#e5484d" />;
  }
  if (mood === 'sleep' || blink) return <path d={`M ${x - 14} ${y + 2} Q ${x} ${y + 10} ${x + 14} ${y + 2}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
  if (mood === 'happy' || mood === 'laugh') return <path d={`M ${x - 14} ${y + 4} Q ${x} ${y - 12} ${x + 14} ${y + 4}`} fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
  const big = mood === 'shocked' || mood === 'scared';
  if (lineLook()) return <LineEye x={x} mood={mood} />;
  const rx = big ? 15 : 13;
  const ry = big ? 14 : mood === 'angry' || mood === 'proud' ? 8 : mood === 'shy' ? 9 : 11;
  const look = mood === 'think' ? 5 : mood === 'worried' ? -3 : 0;
  const down = mood === 'shy' ? 4 : 0; // a shy look drops to the floor
  const r = mood === 'scared' ? 4.5 : big ? 6 : 8;
  // a lid over the top of the eye (a share of its height) for the calm moods, so a face at rest still has a look
  const lidK = ['neutral', 'think', 'sad', 'worried', 'cry', 'shy'].includes(mood) ? 0.42 : 0;
  const lidDx = rx * Math.sqrt(1 - lidK * lidK);
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#ffffff" />
      <circle cx={x + look} cy={y + 1 + down} r={r} fill="#3a2418" />
      <circle cx={x + look} cy={y + 1 + down} r={r * 0.55} fill="#120b08" />
      <circle cx={x + look + 3} cy={y - 3 + down} r={2.6} fill="#ffffff" />
      {lidK ? <path d={`M ${x - lidDx} ${y - ry * lidK} A ${rx} ${ry} 0 0 1 ${x + lidDx} ${y - ry * lidK} Z`} fill={tone} /> : null}
      {mood === 'tired' ? <path d={`M ${x - rx - 2} ${y - ry - 3} L ${x + rx + 2} ${y - ry - 3} L ${x + rx + 2} ${y - 1} Q ${x} ${y + 3} ${x - rx - 2} ${y - 1} Z`} fill={tone} /> : null}
      {mood === 'cry' ? <ellipse cx={x} cy={y + ry - 2} rx={rx - 2} ry={3} fill="rgba(170,220,255,0.85)" /> : null}
      {mood === 'tired' ? <path d={`M ${x - rx - 1} ${y - 1} Q ${x} ${y + 3} ${x + rx + 1} ${y - 1}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" /> : <path d={`M ${x - rx - 1} ${y - 2} Q ${x} ${y - ry - 5} ${x + rx + 1} ${y - 2}`} fill="none" stroke={INK} strokeWidth={female ? 4.5 : 3.5} strokeLinecap="round" />}
      {female ? <path d={`M ${x + rx - 1} ${y - 4} L ${x + rx + 6} ${y - 8}`} stroke={INK} strokeWidth={3} strokeLinecap="round" /> : null}
    </g>
  );
};

const Brows = ({ mood, color }) => {
  const y = 150;
  // [left brow inner end dy, outer end dy]: inner = towards the nose
  const shape = { sad: [-8, 4], cry: [-10, 4], angry: [8, -6], shocked: [-10, -10], think: [0, -2], happy: [-4, -4], laugh: [-6, -6], scared: [-14, -2], worried: [-10, 4], shy: [-4, 2], tired: [4, 5], proud: [4, -4], love: [-6, -4] }[mood] || [0, 0];
  const raise = mood === 'think' ? -8 : 0;
  return (
    <g stroke={color} strokeWidth={6} strokeLinecap="round" fill="none">
      <path d={`M 152 ${y + shape[1]} Q 166 ${y - 6 + shape[1] / 2} 184 ${y + shape[0]}`} />
      <path d={`M 216 ${y + shape[0] + raise} Q 234 ${y - 6 + shape[1] / 2 + raise} 248 ${y + shape[1] + raise}`} />
    </g>
  );
};

/** Tear streams down both cheeks, sliding on twos. */
const Tears = ({ t }) => {
  const k = (t % 24) / 24;
  return (
    <g fill="rgba(140,205,255,0.9)">
      <path d="M 166 192 Q 160 214 164 236 Q 170 244 174 234 Q 176 214 172 192 Z" />
      <path d="M 232 192 Q 226 214 230 236 Q 236 244 240 234 Q 242 214 238 192 Z" />
      <ellipse cx={168} cy={244 + k * 26} rx={5} ry={7} opacity={1 - k} />
      <ellipse cx={234} cy={250 + ((k + 0.5) % 1) * 26} rx={5} ry={7} opacity={1 - ((k + 0.5) % 1)} />
    </g>
  );
};

/** Small marks a mood adds to the face: a sweat drop, a deep blush, bags under tired eyes, anger lines. */
const MoodMarks = ({ mood, toneShade, t }) => (
  <g>
    {mood === 'scared' || mood === 'worried' ? (
      <path d={`M 262 ${132 + ((t % 40) / 40) * 30} q -10 16 0 22 q 10 -6 0 -22 Z`} fill="rgba(140,205,255,0.95)" stroke="rgba(60,120,180,0.6)" strokeWidth={2} />
    ) : null}
    {mood === 'shy' || mood === 'love' ? (
      <g fill="rgba(230,80,90,0.42)">
        <ellipse cx={160} cy={212} rx={22} ry={12} />
        <ellipse cx={240} cy={212} rx={22} ry={12} />
      </g>
    ) : null}
    {mood === 'tired' ? <path d="M 158 196 Q 170 204 182 196 M 218 196 Q 230 204 242 196" fill="none" stroke={toneShade} strokeWidth={4} strokeLinecap="round" /> : null}
    {mood === 'angry' ? <path d="M 120 120 l 14 10 m -2 -16 l 4 16 M 280 120 l -14 10 m 2 -16 l -4 16" stroke="#d63a31" strokeWidth={4} strokeLinecap="round" /> : null}
  </g>
);

/* ---------- hair and head coverings (behind and in front of the face) ---------- */

const HairBack = ({ kind, cloth, t, veil }) => {
  const ln = useLn();
  const sway = Math.sin(t / 14) * 3;
  if (kind === 'girl') {
    // long hair down the back with a braid falling over the front shoulder
    return <path d="M 128 170 Q 120 90 200 84 Q 280 90 272 170 L 276 300 L 124 300 Z" fill={HAIR} {...ln} />;
  }
  if (kind === 'woman') return <path d="M 130 170 Q 122 88 200 82 Q 278 88 270 170 L 280 330 Q 200 350 120 330 Z" fill={HAIR} {...ln} />;
  if (kind === 'littlegirl') {
    // two bunches, tied with ribbons in the dress's colour
    return (
      <g>
        {[-1, 1].map((k) => (
          <g key={k} transform={`translate(${200 + k * 78} 128) rotate(${k * (sway - 24)})`}>
            <path d="M -12 0 Q -34 40 -14 84 Q 0 98 14 84 Q 34 40 12 0 Z" fill={HAIR} {...ln} />
            <rect x={-15} y={-6} width={30} height={16} rx={7} fill={cloth[2]} {...ln} />
          </g>
        ))}
      </g>
    );
  }
  if (kind === 'mother' || kind === 'grandma') {
    // the anchal behind the head, falling to the shoulders
    return <path d={`M 118 190 Q 110 70 200 64 Q 290 70 282 190 L ${292 + sway} 306 Q ${290 + sway} 330 ${266 + sway} 332 L ${134 - sway} 332 Q ${110 - sway} 330 ${108 - sway} 306 Z`} fill={cloth[0]} {...ln} />;
  }
  if (kind === 'hijabi') return <path d="M 116 180 Q 112 66 200 60 Q 288 66 284 180 L 300 320 Q 200 350 100 320 Z" fill={veil || cloth[2]} {...ln} />;
  return null;
};

const HairFront = ({ kind, cloth, t, veil }) => {
  const ln = useLn();
  switch (kind) {
    case 'girl':
      return (
        <g>
          <path d="M 134 160 Q 140 92 200 92 Q 260 92 266 160 Q 248 118 204 116 L 200 104 L 196 116 Q 152 118 134 160 Z" fill={HAIR} {...ln} />
          {/* the braid over the right shoulder (viewer's right), swaying a little */}
          <g transform={`rotate(${Math.sin(t / 16) * 1.5} 262 230)`}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <ellipse key={i} cx={268 + (i % 2 ? 4 : -4)} cy={250 + i * 34} rx={20 - i * 1.2} ry={22} fill={HAIR} stroke={OUT} strokeWidth={4} />
            ))}
            <rect x={258} y={448} width={22} height={12} rx={4} fill={cloth[0]} />
            <path d="M 264 460 L 258 492 M 270 460 L 270 494 M 276 460 L 282 492" stroke={HAIR} strokeWidth={5} strokeLinecap="round" />
          </g>
        </g>
      );
    case 'woman':
      return (
        <g>
          <path d="M 132 166 Q 136 90 200 90 Q 264 90 268 166 Q 250 112 200 114 Q 150 112 132 166 Z" fill={HAIR} {...ln} />
          <circle cx={200} cy={78} r={30} fill={HAIR} {...ln} />
        </g>
      );
    case 'mother':
    case 'grandma': {
      const hair = kind === 'grandma' ? GREY : HAIR;
      return (
        <g>
          <path d="M 140 156 Q 150 112 200 110 Q 250 112 260 156 Q 236 130 200 130 Q 164 130 140 156 Z" fill={hair} {...ln} />
          {/* the anchal over the head, framing the face */}
          <path d="M 120 196 Q 112 74 200 70 Q 288 74 280 196 Q 272 104 200 100 Q 128 104 120 196 Z" fill={cloth[0]} {...ln} />
          <path d="M 124 150 Q 130 84 200 80 Q 270 84 276 150" fill="none" stroke={cloth[2]} strokeWidth={8} />
          {kind === 'mother' ? <circle cx={200} cy={138} r={4} fill="#c0392b" /> : null}
        </g>
      );
    }
    case 'hijabi':
      return (
        <g>
          <path d="M 126 200 Q 118 76 200 70 Q 282 76 274 200 Q 268 112 200 106 Q 132 112 126 200 Z" fill={veil || cloth[2]} {...ln} />
          <path d="M 128 200 Q 150 286 200 292 Q 250 286 272 200 L 290 300 Q 200 340 110 300 Z" fill={veil || cloth[2]} {...ln} />
        </g>
      );
    case 'littlegirl':
      return <path d="M 132 172 Q 126 88 200 84 Q 274 88 268 172 Q 262 140 246 134 L 154 134 Q 138 140 132 172 Z" fill={HAIR} {...ln} />;
    case 'littleboy':
    case 'boy':
      return <path d="M 132 168 Q 124 88 200 84 Q 276 88 268 166 Q 262 120 236 110 Q 214 128 170 118 Q 146 128 132 168 Z" fill={HAIR} {...ln} />;
    case 'man':
    case 'father':
      return <path d="M 134 160 Q 128 92 200 88 Q 272 92 266 160 Q 256 116 200 112 Q 144 116 134 160 Z" fill={HAIR} {...ln} />;
    case 'grandpa':
      return (
        <g>
          <path d="M 134 150 Q 140 100 200 98 Q 260 100 266 150 Q 236 128 200 128 Q 164 128 134 150 Z" fill={GREY} {...ln} />
          {/* the tupi (prayer cap) */}
          <path d="M 138 128 Q 140 76 200 74 Q 260 76 262 128 Z" fill="#fbfaf6" {...ln} />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${150 + i * 34} 120 L ${150 + i * 34} 88`} stroke="#e4e0d4" strokeWidth={3} />)}
        </g>
      );
    default:
      return null;
  }
};

const FacialHair = ({ kind }) => {
  const ln = useLn();
  if (kind === 'father') return <path d="M 176 216 Q 200 206 224 216 Q 212 224 200 220 Q 188 224 176 216 Z" fill={HAIR} />;
  if (kind === 'grandpa') {
    return (
      <g>
        <path d="M 140 196 Q 146 290 200 300 Q 254 290 260 196 Q 246 252 200 254 Q 154 252 140 196 Z" fill="#f1efea" {...ln} />
        <path d="M 176 218 Q 200 208 224 218 Q 212 226 200 222 Q 188 226 176 218 Z" fill="#f1efea" />
      </g>
    );
  }
  return null;
};

/* ---------- bodies ---------- */

/** The outfit a kind of person wears when the cast gives none. */
export const DEFAULT_OUTFIT = { girl: 'salwar', woman: 'salwar', hijabi: 'salwar', mother: 'saree', grandma: 'saree', father: 'panjabi', grandpa: 'panjabi', boy: 'shirt', man: 'shirt', littleboy: 'tshirt', littlegirl: 'frock', baby: 'tshirt' };

export const NAVY = '#26407a';
export const SHIRT_WHITE = '#f5f6f8';
export const BLAZER = '#2f3b52';
export const PANTS = '#3b3f4a';
export const JEANS = '#3d5a80';
export const GENJI = '#f3f1ea';
const COAT = '#fbfcfd';
const POLICE = '#5b7da3';
const POLICE_D = '#26334d';
export const APRON = '#efe3c8';

/** Colours of the parts a seated person shows: [lap, shins]. */
export function seatColors(outfit, cloth, female) {
  const [c] = cloth;
  switch (outfit) {
    case 'salwar':
      return [c, '#f7f1e6'];
    case 'school':
      return female ? [NAVY, '#ffffff'] : [NAVY, NAVY];
    case 'panjabi':
      return [c, '#efe9dc'];
    case 'shirt':
    case 'suit':
      return [PANTS, PANTS];
    case 'tshirt':
      return [JEANS, JEANS];
    case 'teacher':
      return [PANTS, PANTS];
    case 'doctor':
      return [COAT, PANTS];
    case 'police':
      return [POLICE_D, POLICE_D];
    case 'shopkeeper':
      return [APRON, PANTS];
    default:
      return [c, c]; // saree, lungi, burqa reach the feet
  }
}

/** The colour of the sleeves (a blazer, a school shirt, a genji are not the outfit colour). */
export function sleeveColor(outfit, cloth, female) {
  if (outfit === 'suit') return BLAZER;
  if (outfit === 'school') return female ? NAVY : SHIRT_WHITE;
  if (outfit === 'lungi') return GENJI;
  if (outfit === 'teacher') return SHIRT_WHITE;
  if (outfit === 'doctor') return COAT;
  if (outfit === 'police') return POLICE;
  return cloth[0];
}

const Feet = ({ color, rx = 26 }) => {
  const ln = useLn();
  return (
  <g>
    <ellipse cx={170} cy={952} rx={rx} ry={13} fill={color} {...ln} />
    <ellipse cx={230} cy={952} rx={rx} ry={13} fill={color} {...ln} />
  </g>
  );
};

/** Trousers with a crease (shirt, suit, t-shirt, a school boy). */
const Trousers = ({ color, top = 560 }) => {
  const ln = useLn();
  return (
  <g>
    <path d={`M 142 ${top} L 258 ${top} L 256 944 L 212 944 L 200 ${top + 80} L 188 944 L 144 944 Z`} fill={color} {...ln} />
    <path d={`M 172 ${top + 60} L 168 940 M 228 ${top + 60} L 232 940`} stroke="rgba(0,0,0,0.12)" strokeWidth={3} />
  </g>
  );
};

/** A small child's shorts over bare legs. */
const Shorts = ({ color, tone }) => {
  const ln = useLn();
  return (
    <g>
      <path d="M 152 700 L 190 700 L 188 944 L 156 944 Z M 210 700 L 248 700 L 244 944 L 212 944 Z" fill={tone} {...ln} />
      {color ? <path d="M 140 560 L 260 560 L 264 740 L 206 740 L 200 650 L 194 740 L 136 740 Z" fill={color} {...ln} /> : null}
    </g>
  );
};

// Where a garment ends and the moving legs begin (the rest reach the ankles: a stride shows only below them).
export const HEM = { shirt: 588, tshirt: 588, suit: 606, teacher: 588, police: 588, doctor: 744, shopkeeper: 742, frock: 772, panjabi: 804 };

/** The legs of a walking or running person: they swing from the hips and the foot coming forward lifts. */
const Stride = ({ t, run, color, shoe, female }) => {
  const ln = useLn();
  const ph = t / (run ? 2.6 : 5);
  const reach = run ? 120 : 52;
  return (
    <g>
      {[0, 1].map((i) => {
        const a = ph + i * Math.PI;
        const hip = [i ? 226 : 174, 580];
        const foot = [hip[0] + Math.sin(a) * reach, 936 - Math.max(0, Math.cos(a)) * (run ? 120 : 30)];
        const knee = [(hip[0] + foot[0]) / 2 + (run ? 46 : 14) * Math.max(0, Math.cos(a)) + 6, (hip[1] + foot[1]) / 2];
        const d = limb(hip, knee, foot, 0, 0.35);
        const w = female ? 40 : 48;
        return (
          <g key={i}>
            <path d={d} fill="none" stroke={OUT} strokeWidth={w + ln.strokeWidth * 2} strokeLinecap="round" strokeLinejoin="round" />
            <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
            <ellipse cx={foot[0] + 12} cy={foot[1] + 16} rx={32} ry={14} fill={shoe} {...ln} />
          </g>
        );
      })}
    </g>
  );
};

/** The back of a head that is turned away: hair (or the covering) over the whole face. */
const BackOfHead = ({ color }) => <path d="M 134 158 Q 130 88 200 86 Q 270 88 266 158 L 264 204 Q 252 258 200 264 Q 148 258 136 204 Z" fill={color} {...useLn()} />;

const Body = ({ outfit, kind, cloth, tone }) => {
  const ln = useLn();
  const [c, shade, trim] = cloth;
  const female = FEMALE.includes(kind);
  switch (outfit) {
    case 'salwar':
    case 'school': {
      if (outfit === 'school' && !female) return <Body outfit="shirt" kind={kind} cloth={[SHIRT_WHITE, '#d9dce2', NAVY]} tone={tone} />;
      const school = outfit === 'school';
      const [k, ks, orna] = school ? [NAVY, '#1c3060', '#ffffff'] : [c, shade, trim];
      const long = kind === 'hijabi';
      const hem = long ? 900 : 780;
      return (
        <g>
          {/* salwar */}
          <path d="M 150 720 L 250 720 L 248 940 L 212 940 L 200 800 L 188 940 L 152 940 Z" fill={school ? '#ffffff' : long ? ks : '#f7f1e6'} {...ln} />
          <Feet color={tone} />
          {/* kameez to the knees (a hijabi's to the ankles) */}
          <path d={`M 128 320 Q 130 304 156 298 Q 200 280 244 298 Q 270 304 272 320 L 286 520 L ${long ? 300 : 296} ${hem} L ${long ? 100 : 104} ${hem} L 114 520 Z`} fill={k} {...ln} />
          <path d="M 200 300 L 200 360" stroke={ks} strokeWidth={4} />
          <path d={`M 114 520 L 104 ${hem} L 140 ${hem} L 150 520 Z`} fill={ks} opacity={0.5} />
          {school ? <rect x={118} y={520} width={164} height={18} fill="#ffffff" /> : null}
          {!long ? (
            // the orna: across both shoulders and hanging down the front (a school orna is folded into a white cross)
            school ? (
              <path d="M 150 306 L 268 540 M 250 306 L 132 540" stroke="#ffffff" strokeWidth={26} />
            ) : (
              <g>
                <path d="M 148 300 Q 200 388 252 300 L 266 322 Q 200 420 134 322 Z" fill={orna} {...ln} />
                <path d="M 136 324 L 100 640 L 140 640 L 154 366 Z" fill={orna} {...ln} />
                <path d="M 134 322 Q 200 420 266 322" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth={4} />
              </g>
            )
          ) : null}
        </g>
      );
    }
    case 'saree':
      return (
        <g>
          {/* the pallu's end falling down the back, behind the body */}
          <path d="M 112 306 L 92 640 L 128 640 L 134 330 Z" fill={c} {...ln} />
          <path d="M 92 640 L 128 640" stroke={trim} strokeWidth={14} />
          {/* the saree from the waist down, pleats in front, a border at the hem */}
          <path d="M 124 500 L 276 500 L 300 950 L 100 950 Z" fill={c} {...ln} />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${184 + i * 10} 560 L ${172 + i * 14} 950`} stroke={shade} strokeWidth={4} />)}
          <rect x={100} y={920} width={200} height={30} fill={trim} />
          <ellipse cx={168} cy={958} rx={24} ry={10} fill={tone} {...ln} />
          <ellipse cx={232} cy={958} rx={24} ry={10} fill={tone} {...ln} />
          {/* blouse and bare midriff, then the pallu crossing from the hip over the left shoulder */}
          <path d="M 130 320 Q 132 304 158 298 Q 200 284 242 298 Q 268 304 270 320 L 276 500 L 124 500 Z" fill={shade} {...ln} />
          <path d="M 150 450 L 250 450 L 252 500 L 148 500 Z" fill={tone} {...ln} />
        </g>
      );
    case 'panjabi':
      return (
        <g>
          {/* pajama */}
          <path d="M 156 760 L 244 760 L 244 944 L 208 944 L 200 820 L 192 944 L 156 944 Z" fill={kind === 'grandpa' ? '#ecebe5' : '#efe9dc'} {...ln} />
          <Feet color="#5a4033" />
          {/* panjabi to the knees, with the placket */}
          <path d="M 124 320 Q 126 304 152 298 Q 200 282 248 298 Q 274 304 276 320 L 284 520 L 292 800 L 108 800 L 116 520 Z" fill={c} {...ln} />
          <path d="M 116 520 L 108 800 L 142 800 L 150 520 Z" fill={shade} opacity={0.45} />
          <path d="M 186 296 L 200 312 L 214 296 L 210 420 L 190 420 Z" fill={shade} />
          {[0, 1, 2].map((i) => <circle key={i} cx={200} cy={340 + i * 26} r={4} fill={trim} />)}
        </g>
      );
    case 'tshirt':
      return (
        <g>
          {isLittle(kind) ? <Shorts color={JEANS} tone={tone} /> : <Trousers color={JEANS} />}
          <Feet color="#f4f4f4" rx={28} />
          <path d="M 126 320 Q 128 304 154 298 Q 200 282 246 298 Q 272 304 274 320 L 282 580 L 118 580 Z" fill={c} {...ln} />
          <path d="M 118 580 L 122 430 Q 136 420 150 430 L 150 580 Z" fill={shade} opacity={0.45} />
          <path d="M 172 292 Q 200 320 228 292" fill="none" stroke={shade} strokeWidth={8} />
          <rect x={160} y={390} width={80} height={60} rx={10} fill={trim} opacity={0.85} />
        </g>
      );
    case 'suit':
      return (
        <g>
          <Trousers color={PANTS} />
          <Feet color="#1d1a18" rx={28} />
          {/* white shirt and the tie (the outfit colour), the blazer open over them */}
          <path d="M 126 320 Q 128 304 154 298 Q 200 282 246 298 Q 272 304 274 320 L 282 600 L 118 600 Z" fill={SHIRT_WHITE} {...ln} />
          <path d="M 192 300 L 208 300 L 214 330 L 222 470 L 200 500 L 178 470 L 186 330 Z" fill={c} />
          <path d="M 126 320 Q 128 304 154 298 L 180 296 L 196 420 L 176 600 L 118 600 Z" fill={BLAZER} {...ln} />
          <path d="M 274 320 Q 272 304 246 298 L 220 296 L 204 420 L 224 600 L 282 600 Z" fill={BLAZER} {...ln} />
          <path d="M 180 296 L 168 380 L 196 420 M 220 296 L 232 380 L 204 420" fill="none" stroke="#202a3c" strokeWidth={5} />
          <circle cx={190} cy={520} r={6} fill="#202a3c" />
        </g>
      );
    case 'lungi':
      return (
        <g>
          {/* the checked lungi to the ankles, knotted at the waist; a genji above */}
          <path d="M 120 520 L 280 520 L 288 944 L 112 944 Z" fill={c} {...ln} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={`h${i}`} d={`M 114 ${560 + i * 50} L 286 ${560 + i * 50}`} stroke={shade} strokeWidth={8} opacity={0.7} />)}
          {[0, 1, 2, 3].map((i) => <path key={`v${i}`} d={`M ${140 + i * 40} 520 L ${136 + i * 42} 944`} stroke={trim} strokeWidth={5} opacity={0.6} />)}
          <path d="M 180 520 Q 200 560 220 520" fill={shade} />
          <Feet color="#7a5233" />
          <path d="M 130 320 Q 132 304 158 298 Q 200 286 242 298 Q 268 304 270 320 L 280 530 L 120 530 Z" fill={GENJI} {...ln} />
          <path d="M 166 296 Q 200 340 234 296" fill="none" stroke="#d9d5c8" strokeWidth={6} />
        </g>
      );
    case 'frock': // a little girl's dress: a round collar, a sash, a wide skirt to the knees
      return (
        <g>
          <Shorts tone={tone} />
          <Feet color={trim} rx={26} />
          <path d="M 130 320 Q 132 304 158 298 Q 200 282 242 298 Q 268 304 270 320 L 266 500 Q 300 640 316 760 Q 200 800 84 760 Q 100 640 134 500 Z" fill={c} {...ln} />
          <path d="M 134 486 L 266 486 L 270 520 L 130 520 Z" fill={trim} {...ln} />
          <path d="M 160 530 Q 146 640 138 764 M 200 530 L 200 782 M 240 530 Q 254 640 262 764" fill="none" stroke={shade} strokeWidth={5} />
          <path d="M 160 298 Q 200 350 240 298 Q 236 338 202 340 Q 164 338 160 298 Z" fill="#ffffff" {...ln} />
        </g>
      );
    case 'teacher': // a shirt, tie and sweater vest, a pen in the pocket (a woman teacher wears a saree: see Person)
      return (
        <g>
          <Trousers color={PANTS} />
          <Feet color="#2a2522" rx={28} />
          <path d="M 126 320 Q 128 304 154 298 Q 200 282 246 298 Q 272 304 274 320 L 282 580 L 118 580 Z" fill={SHIRT_WHITE} {...ln} />
          <path d="M 192 304 L 208 304 L 214 420 L 200 440 L 186 420 Z" fill={trim} />
          <path d="M 148 302 L 172 296 L 200 420 L 228 296 L 252 302 L 262 330 L 276 590 L 124 590 L 138 330 Z" fill={c} {...ln} />
          <path d="M 172 296 L 200 420 L 228 296" fill="none" stroke={shade} strokeWidth={9} />
          <path d="M 125 566 L 275 566" stroke={shade} strokeWidth={6} />
          <rect x={220} y={430} width={36} height={40} rx={4} fill={shade} />
          <path d="M 232 418 L 232 446 M 242 422 L 242 446" stroke="#f1c63d" strokeWidth={5} strokeLinecap="round" />
        </g>
      );
    case 'doctor': // a white coat open over the shirt, a stethoscope round the neck
      return (
        <g>
          <Trousers color={PANTS} />
          <Feet color="#2a2522" rx={28} />
          <path d="M 140 306 Q 200 282 260 306 L 262 590 L 138 590 Z" fill={c} {...ln} />
          <path d="M 200 310 L 200 586" stroke={shade} strokeWidth={4} />
          <path d="M 126 320 Q 128 304 154 298 L 174 294 L 190 440 L 178 740 L 110 740 L 118 520 Z" fill={COAT} {...ln} />
          <path d="M 274 320 Q 272 304 246 298 L 226 294 L 210 440 L 222 740 L 290 740 L 282 520 Z" fill={COAT} {...ln} />
          <path d="M 174 294 L 160 372 L 190 440 M 226 294 L 240 372 L 210 440" fill="none" stroke="#c3ccd6" strokeWidth={5} />
          <rect x={226} y={560} width={44} height={56} rx={5} fill="#eef2f6" stroke="#c3ccd6" strokeWidth={4} />
          <rect x={130} y={560} width={44} height={56} rx={5} fill="#eef2f6" stroke="#c3ccd6" strokeWidth={4} />
          <path d="M 170 292 Q 164 400 200 420 Q 236 400 230 292 M 200 420 L 200 476" fill="none" stroke="#2f3b52" strokeWidth={8} strokeLinecap="round" />
          <circle cx={200} cy={488} r={15} fill="#c7ccd4" {...ln} />
        </g>
      );
    case 'police':
      return (
        <g>
          <Trousers color={POLICE_D} />
          <Feet color="#17161b" rx={28} />
          <path d="M 126 320 Q 128 304 154 298 Q 200 282 246 298 Q 272 304 274 320 L 282 580 L 118 580 Z" fill={POLICE} {...ln} />
          <path d="M 174 292 L 200 334 L 226 292 L 214 286 L 200 304 L 186 286 Z" fill="#48678b" />
          <path d="M 200 334 L 200 548" stroke="#48678b" strokeWidth={4} />
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={200} cy={364 + i * 50} r={4.5} fill="#e9b64a" />)}
          <rect x={146} y={396} width={42} height={44} rx={4} fill="#6d8fb5" stroke="#48678b" strokeWidth={4} />
          <rect x={214} y={396} width={42} height={44} rx={4} fill="#6d8fb5" stroke="#48678b" strokeWidth={4} />
          <path d="M 235 352 L 241 366 L 256 367 L 244 377 L 248 391 L 235 383 L 222 391 L 226 377 L 214 367 L 229 366 Z" fill="#f1c63d" />
          <rect x={146} y={374} width={42} height={13} fill={POLICE_D} />
          <rect x={117} y={546} width={166} height={32} fill="#17161b" />
          <rect x={184} y={544} width={32} height={36} rx={4} fill="#e9b64a" {...ln} />
        </g>
      );
    case 'shopkeeper': // an apron over the shirt, a checked gamcha on the shoulder
      return (
        <g>
          <Trousers color={PANTS} />
          <Feet color="#7a5233" rx={28} />
          <path d="M 126 320 Q 128 304 154 298 Q 200 282 246 298 Q 272 304 274 320 L 282 580 L 118 580 Z" fill={c} {...ln} />
          <path d="M 164 296 L 170 372 M 236 296 L 230 372" stroke={APRON} strokeWidth={12} />
          <path d="M 162 364 L 238 364 L 246 450 L 284 480 L 288 730 Q 200 748 112 730 L 116 480 L 154 450 Z" fill={APRON} {...ln} />
          <path d="M 158 560 L 242 560 L 238 640 Q 200 652 162 640 Z" fill="#e0cfa8" {...ln} />
          <path d="M 116 486 L 284 486" stroke="#c9b48a" strokeWidth={6} />
          <path d="M 218 292 L 254 300 L 268 480 L 222 480 Z" fill="#d9483c" {...ln} />
          <path d="M 222 330 L 257 330 M 222 370 L 260 370 M 222 410 L 262 410 M 222 450 L 265 450 M 236 298 L 244 478" stroke="#fbf6ea" strokeWidth={5} />
        </g>
      );
    case 'burqa':
      return (
        <g>
          {/* one long robe from the shoulders to the feet */}
          <path d="M 124 320 Q 126 304 152 298 Q 200 280 248 298 Q 274 304 276 320 L 288 520 L 306 948 L 94 948 L 112 520 Z" fill={c} {...ln} />
          <path d="M 112 520 L 94 948 L 136 948 L 150 520 Z" fill={shade} opacity={0.6} />
          <path d="M 200 320 L 200 940" stroke={shade} strokeWidth={4} />
          <Feet color="#2a2522" rx={24} />
        </g>
      );
    default:
      // shirt and trousers
      return (
        <g>
          <Trousers color={kind === 'boy' ? '#2f3d5c' : PANTS} />
          <Feet color="#2a2522" rx={28} />
          <path d="M 126 320 Q 128 304 154 298 Q 200 282 246 298 Q 272 304 274 320 L 282 580 L 118 580 Z" fill={c} {...ln} />
          <path d="M 118 580 L 122 430 Q 136 420 150 430 L 150 580 Z" fill={shade} opacity={0.45} />
          <path d="M 176 292 L 200 330 L 224 292 L 214 286 L 200 304 L 186 286 Z" fill={shade} />
          <path d="M 200 330 L 200 576" stroke={shade} strokeWidth={4} />
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={206} cy={360 + i * 52} r={4} fill="#f4f1ea" />)}
          <rect x={140} y={560} width={120} height={14} fill="#2a2522" />
          {cloth[2] === NAVY ? <path d="M 194 300 L 206 300 L 210 420 L 200 440 L 190 420 Z" fill={NAVY} /> : null}
        </g>
      );
  }
};

const BABY = 0.62; // the baby's drawing against a person's

/**
 * The saree's pallu: a wide band from the left shoulder across the chest to the right hip, bordered on both edges.
 * It is its own layer so a shot can lay it over the arm on the viewer's left (it drapes over that shoulder) and
 * under the other arm (that hand holds it).
 */
const Pallu = ({ cloth }) => {
  const ln = useLn();
  const [c, shade, trim] = cloth;
  return (
    <g>
      <path d="M 138 312 Q 140 298 162 294 Q 182 291 204 290 L 296 548 L 236 604 Z" fill={c} {...ln} />
      <path d="M 139 308 L 236 604" stroke={trim} strokeWidth={12} />
      <path d="M 204 290 L 296 548" stroke={trim} strokeWidth={12} />
      <path d="M 168 330 L 252 560 M 184 316 L 272 548" stroke={shade} strokeWidth={4} opacity={0.6} />
    </g>
  );
};

/** What a job puts on the head: a police cap (not over a covered head), a teacher's glasses. */
const JobHead = ({ outfit, covered }) => {
  const ln = useLn();
  if (outfit === 'police' && !covered) {
    return (
      <g>
        <path d="M 132 112 Q 108 62 200 50 Q 292 62 268 112 Z" fill={POLICE_D} {...ln} />
        <path d="M 134 108 L 266 108 L 268 132 L 132 132 Z" fill="#17161b" {...ln} />
        <path d="M 140 130 Q 200 118 260 130 Q 246 152 200 152 Q 154 152 140 130 Z" fill="#17161b" {...ln} />
        <path d="M 200 70 L 214 78 L 211 98 L 200 105 L 189 98 L 186 78 Z" fill="#f1c63d" {...ln} strokeWidth={3} />
      </g>
    );
  }
  if (outfit === 'teacher') {
    return (
      <g fill="rgba(255,255,255,0.18)" stroke="#2a1d18" strokeWidth={5}>
        <rect x={147} y={160} width={44} height={36} rx={12} />
        <rect x={209} y={160} width={44} height={36} rx={12} />
        <path d="M 191 174 Q 200 168 209 174 M 147 172 L 136 168 M 253 172 L 264 168" fill="none" />
      </g>
    );
  }
  return null;
};

/* ---------- one person ---------- */

const SIT_DROP = 170; // a seated person's upper body is this much lower than a standing one's

/**
 * One person in the 400 x 1000 box. `t`: the frame; `seed` keeps blinks and syllables apart between people.
 * `outfit` overrides the kind's usual clothes. `flip` mirrors them to face the other way. `hold`: phone | book |
 * paper | tiffin (hold and phone poses). `gesture`: 0..1, how much the arms move with the talking (fade it out as the
 * voice ends, so a raised hand settles instead of snapping down). Poses sit and walk move the body as well as the arms.
 */
// `grown`: a small child drawn at a grown person's height (a portrait, a call, a bed), so the crop still fits.
const PersonDrawn = ({ kind = 'woman', skin = '2', color = 'blue', outfit = '', mood = 'neutral', pose = 'stand', hold = '', talking = false, gesture = talking ? 1 : 0, t = 0, seed = 1, flip = false, accent, ink = SW, grown = false, shadow = true }) => {
  const ln = { stroke: OUT, strokeWidth: ink, strokeLinejoin: 'round' };
  const [tone, toneShade] = SKIN[skin] || SKIN[2];
  const cloth = CLOTH[color] || CLOTH.blue;
  if (kind === 'baby') {
    // its own drawing, on a cushion on the floor whatever the pose; in a portrait, a call or a bed the head is where a grown one's is
    const place = grown ? `translate(200 ${180 - BABY_HEAD * 0.8}) scale(0.8)` : `translate(200 962) scale(${BABY})`;
    return (
      <g transform={`${flip ? `translate(${PERSON_W} 0) scale(-1 1)` : ''} ${place}`}>
        <Baby tone={tone} shade={toneShade} cloth={cloth} mood={mood} pose={pose} talking={talking} t={t} seed={seed} ink={ink * 1.2} cushion={!(grown && mood === 'sleep')} />
      </g>
    );
  }
  const chosen = OUTFITS.includes(outfit) ? outfit : DEFAULT_OUTFIT[kind] || 'shirt';
  const female = FEMALE.includes(kind);
  const wear = chosen === 'teacher' && female ? (kind === 'hijabi' ? 'salwar' : 'saree') : chosen;
  const little = isLittle(kind);
  const period = 70 + Math.floor(random(`blink-${seed}`) * 30);
  const blink = mood !== 'sleep' && mood !== 'love' && (t + Math.floor(random(`bo-${seed}`) * period)) % period < 3;
  const breathe = Math.sin(t / 10 + seed) * 2;
  const sad = mood === 'sad' || mood === 'cry' || mood === 'tired';
  const lean = sad ? -2 : mood === 'shocked' || mood === 'scared' ? 1.5 : mood === 'proud' ? 1 : 0;
  const arms = armsAt(pose, t, gesture, seed);
  const sleeve = wear === 'tshirt' || wear === 'lungi' || wear === 'frock' || wear === 'shopkeeper' || (wear === 'shirt' && (kind === 'boy' || kind === 'man' || little)) ? 'short' : 'long';
  const sleeveCloth = sleeveColor(wear, cloth, female);
  const holdWhat = pose === 'phone' ? 'phone' : pose === 'hold' ? hold : ''; // nothing named: empty hands, never a stand-in
  const shrink = grown && little ? 1 : heightOf(kind);
  const headSize = little ? `translate(200 285) scale(${LITTLE_HEAD}) translate(-200 -285)` : undefined;
  // a burqa brings its own head covering, in the burqa's colour
  const head = wear === 'burqa' ? 'hijabi' : kind;
  const veil = wear === 'burqa' ? cloth[0] : null;
  const wrapsHead = head === 'mother' || head === 'grandma' || head === 'hijabi';
  const sit = pose === 'sit' || pose === 'bedside';
  const away = pose === 'away';
  const strides = pose === 'walk' || pose === 'run';
  const hem = HEM[wear] || 866;
  const clipId = React.useId().replace(/[^\w-]/g, ''); // two walkers in one shot keep their own clip
  const bob = pose === 'walk' ? -Math.abs(Math.sin(t / 5)) * 8 : pose === 'run' ? -Math.abs(Math.sin(t / 2.6)) * 22 : 0;
  const headTilt = sad ? 4 : mood === 'think' ? -4 : mood === 'shy' ? 6 : mood === 'laugh' ? Math.sin(t / 3) * 3 : mood === 'proud' ? -3 : 0;

  const upper = (
    <g>
      <g transform={headSize}><HairBack kind={head} cloth={cloth} t={t} veil={veil} /></g>
      {strides ? (
        <g>
          <clipPath id={`hem-${clipId}`}><rect x={-200} y={-200} width={800} height={200 + hem} /></clipPath>
          <Stride t={t} run={pose === 'run'} color={seatColors(wear, cloth, female)[1]} shoe={female ? tone : '#2a2522'} female={female} />
          <g clipPath={`url(#hem-${clipId})`}><Body outfit={wear} kind={kind} cloth={cloth} tone={tone} /></g>
        </g>
      ) : <Body outfit={wear} kind={kind} cloth={cloth} tone={tone} />}
      {/* from behind there are no buttons, collar or tie */}
      {away && wear !== 'saree' ? <path d="M 152 300 Q 200 286 248 300 L 254 556 L 146 556 Z" fill={sleeveCloth} /> : null}
      {/* neck and head */}
      <path d="M 178 236 L 222 236 L 226 300 Q 200 316 174 300 Z" fill={toneShade} />
      <path d="M 178 236 L 175 292 M 222 236 L 225 292" fill="none" stroke={OUT} strokeWidth={ink} strokeLinecap="round" />
      <g transform={`${headSize || ''} rotate(${headTilt} 200 260)`}>
        {wrapsHead ? null : <ellipse cx={134} cy={186} rx={12} ry={18} fill={toneShade} {...ln} />}
        {wrapsHead ? null : <ellipse cx={266} cy={186} rx={12} ry={18} fill={toneShade} {...ln} />}
        <path d="M 136 150 Q 136 92 200 90 Q 264 92 264 150 L 262 200 Q 252 262 200 270 Q 148 262 138 200 Z" fill={tone} {...ln} />
        {female && !wrapsHead ? (
          <g fill="#e8b93a">
            <circle cx={134} cy={208} r={6} />
            <circle cx={266} cy={208} r={6} />
          </g>
        ) : null}
        <ellipse cx={162} cy={212} rx={16} ry={9} fill={BLUSH} />
        <ellipse cx={238} cy={212} rx={16} ry={9} fill={BLUSH} />
        <Brows mood={mood} color={kind === 'grandma' || kind === 'grandpa' ? '#9a948b' : HAIR} />
        <Eye x={170} mood={mood} blink={blink} female={female} tone={tone} />
        <Eye x={230} mood={mood} blink={blink} female={female} tone={tone} />
        {lineLook() ? <LineNose /> : <path d="M 200 186 Q 194 206 198 212 Q 203 214 208 210" fill="none" stroke={toneShade} strokeWidth={4} strokeLinecap="round" />}
        {away ? null : <FacialHair kind={kind} />}
        <Mouth shape={mouthShape(mood, talking, t, seed)} />
        {mood === 'cry' ? <Tears t={t} /> : null}
        <MoodMarks mood={mood} toneShade={toneShade} t={t} />
        {kind === 'grandpa' || kind === 'grandma' ? <path d="M 152 170 Q 170 162 186 172 M 214 172 Q 230 162 248 170 M 186 176 L 214 176" fill="none" stroke="#6b5a4c" strokeWidth={3} /> : null}
        {away ? <BackOfHead color={head === 'hijabi' ? veil || cloth[2] : wrapsHead ? cloth[0] : kind === 'grandpa' ? GREY : HAIR} /> : null}
        {away && head !== 'grandpa' ? null : <HairFront kind={head} cloth={cloth} t={t} veil={veil} />}
        <JobHead outfit={chosen} covered={wrapsHead} />
      </g>
    </g>
  );

  const armsAndHeld = (
    <g>
      <Arm pts={arms[0]} cloth={sleeveCloth} tone={tone} sleeve={sleeve} side="l" />
      {wear === 'saree' ? <g clipPath={sit ? 'url(#drama-sit-clip)' : undefined}><Pallu cloth={cloth} /></g> : null}
      {holdWhat ? (
        <g transform={pose === 'phone' ? 'translate(288 200) rotate(-8)' : 'translate(200 470)'}>
          <Held what={holdWhat} accent={accent} />
        </g>
      ) : null}
      <Arm pts={arms[1]} cloth={sleeveCloth} tone={tone} sleeve={sleeve} side="r" thumb={pose === 'thumbs'} />
    </g>
  );

  const inked = (g) => <InkContext.Provider value={ink}>{g}</InkContext.Provider>;
  if (sit) {
    const [lap, shin] = seatColors(wear, cloth, female);
    return inked(
      <g transform={`${flip ? `translate(${PERSON_W} 0) scale(-1 1)` : ''} translate(200 1000) scale(${shrink}) translate(-200 -1000)`}>
        <defs>
          <clipPath id="drama-sit-clip">
            <rect x={-200} y={-200} width={800} height={760} />
          </clipPath>
        </defs>
        <ellipse cx={200} cy={962} rx={140} ry={16} fill="rgba(0,0,0,0.18)" />
        {/* the chair's back behind the body */}
        <rect x={108} y={440} width={184} height={350} rx={16} fill="#7a5233" />
        <rect x={124} y={456} width={152} height={300} rx={10} fill="#8c6440" />
        <g transform={`translate(0 ${SIT_DROP + breathe})`}>
          <g clipPath="url(#drama-sit-clip)">{upper}</g>
        </g>
        {/* the seat, the lap coming towards us, the shins down to the floor */}
        <rect x={96} y={776} width={208} height={24} rx={6} fill="#6d4c30" />
        <rect x={104} y={800} width={16} height={150} fill="#6d4c30" />
        <rect x={280} y={800} width={16} height={150} fill="#6d4c30" />
        <rect x={124} y={712} width={152} height={84} rx={34} fill={lap} />
        <rect x={146} y={790} width={44} height={150} rx={14} fill={shin} />
        <rect x={210} y={790} width={44} height={150} rx={14} fill={shin} />
        <Feet color={wear === 'saree' || wear === 'salwar' ? tone : '#2a2522'} rx={24} />
        <g transform={`translate(0 ${SIT_DROP + breathe})`}>{armsAndHeld}</g>
      </g>
    );
  }

  return inked(
    <g transform={`${flip ? `translate(${PERSON_W} 0) scale(-1 1)` : ''} translate(200 1000) scale(${shrink}) translate(-200 -1000)`}>
      {pose === 'lie' || !shadow ? null : <ellipse cx={200} cy={962} rx={130} ry={16} fill="rgba(0,0,0,0.18)" />}
      <g transform={`translate(0 ${breathe + bob}) rotate(${lean + (pose === 'run' ? 7 : 0)} 200 900)`}>
        {upper}
        {armsAndHeld}
      </g>
    </g>
  );
};

/** A person; a line-art theme redraws them in its few flat colours (./Line.jsx). */
export const Person = lined(PersonDrawn, ({ color = 'blue' }, look) => clothMap(look, color, CLOTH[color] || CLOTH.blue, [JEANS, PANTS, NAVY, BLAZER, '#2f3d5c']));

/** Where to crop the 400 x 1000 person box for each frame: [x, y, width, height] around the person. */
export const frameBox = (frame, kind, pose = 'stand') => {
  const b = FRAME_BOX[frame] || FRAME_BOX.mid;
  const box = pose === 'sit' && frame !== 'full' ? [b[0], b[1] + SIT_DROP, b[2], b[3]] : b; // a seated face is lower
  if (frame === 'full' || !isLittle(kind)) return box;
  // a small child: the same crop around the smaller body (which shrinks towards its feet), a little higher for the big head
  const [x, y, w, h] = box;
  if (kind === 'baby') return frame === 'close' ? [100, 636, 200, 220] : [50, 620, 300, 355];
  const k = heightOf(kind);
  return [200 + (x - 200) * k, 1000 + (y - 45 - 1000) * k, w * k, h * k];
};

export const FRAME_BOX = {
  close: [40, 30, 320, 400],
  mid: [-70, -60, 540, 660],
  full: [-150, -20, 700, 1010],
};
