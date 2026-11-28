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

export const PERSON_W = 400;
export const PERSON_H = 1000;

const SKIN = { 1: ['#f6cfac', '#e3b089'], 2: ['#dda277', '#c4845a'], 3: ['#a9714a', '#8c5a38'] };
// Outfit colour: [main, shade, the orna / border that goes with it].
const CLOTH = {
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
const HAIR = '#231815';
const GREY = '#cfcac2';
const INK = '#2a1d18';
const LIP = '#b4564f';
const BLUSH = 'rgba(235,110,110,0.28)';

const FEMALE = ['girl', 'woman', 'mother', 'grandma', 'hijabi'];
// What people can wear (src/dramaVisuals.js OUTFITS keeps the same list).
export const OUTFITS = ['salwar', 'saree', 'panjabi', 'shirt', 'tshirt', 'school', 'suit', 'lungi', 'burqa'];
const YOUNG = ['girl', 'boy'];

/* ---------- arms ---------- */

// Each pose: [arm on the viewer's left, arm on the viewer's right], as shoulder -> elbow -> hand.
const ARMS = {
  stand: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [300, 440], [288, 560]]],
  wave: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [352, 250], [342, 140]]],
  point: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [350, 360], [430, 330]]],
  chest: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [300, 440], [214, 380]]],
  face: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [304, 400], [250, 205]]],
  phone: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [316, 390], [262, 196]]],
  hold: [[[122, 312], [108, 430], [168, 470]], [[278, 312], [292, 430], [232, 470]]],
  arms: [[[122, 312], [126, 440], [262, 420]], [[278, 312], [274, 452], [140, 432]]],
  head: [[[122, 312], [64, 230], [146, 118]], [[278, 312], [336, 230], [254, 118]]],
  cover: [[[122, 312], [112, 340], [172, 196]], [[278, 312], [288, 340], [228, 196]]],
  pray: [[[122, 312], [128, 450], [162, 370]], [[278, 312], [272, 450], [238, 370]]],
  clap: [[[122, 312], [118, 440], [192, 392]], [[278, 312], [282, 440], [208, 392]]],
  thumbs: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [336, 430], [334, 336]]],
  shrug: [[[122, 312], [66, 420], [22, 352]], [[278, 312], [334, 420], [378, 352]]],
  hips: [[[122, 312], [58, 424], [128, 520]], [[278, 312], [342, 424], [272, 520]]],
  hug: [[[122, 312], [150, 420], [214, 430]], [[278, 312], [352, 360], [428, 336]]],
  sit: [[[122, 312], [108, 440], [150, 548]], [[278, 312], [292, 440], [250, 548]]],
  walk: [[[122, 312], [100, 440], [112, 560]], [[278, 312], [300, 440], [288, 560]]], // swung by the frame in armsAt
};

/** The pose's arms for this frame: walking swings them, clapping brings the hands together and apart. */
function armsAt(pose, t) {
  if (pose === 'walk') {
    const sw = Math.sin(t / 5);
    return [
      [[122, 312], [108 + sw * 22, 440], [116 + sw * 48, 556]],
      [[278, 312], [292 - sw * 22, 440], [284 - sw * 48, 556]],
    ];
  }
  if (pose === 'clap') {
    const k = Math.abs(Math.sin(t / 3)) * 20;
    return [
      [[122, 312], [118, 440], [192 - k, 392]],
      [[278, 312], [282, 440], [208 + k, 392]],
    ];
  }
  return ARMS[pose] || ARMS.stand;
}

const Arm = ({ pts, cloth, tone, w = 44, sleeve, thumb = false }) => {
  const [a, b, c] = pts;
  const cuff = sleeve === 'short' ? 0.45 : 0.86; // how far down the forearm the sleeve goes
  const cx = b[0] + (c[0] - b[0]) * cuff;
  const cy = b[1] + (c[1] - b[1]) * cuff;
  return (
    <g>
      {/* a darker edge, so a sleeve reads over clothes of the same colour */}
      <path d={`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} L ${cx} ${cy}`} fill="none" stroke="rgba(40,20,10,0.35)" strokeWidth={w + 6} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} L ${c[0]} ${c[1]}`} fill="none" stroke={tone} strokeWidth={w * 0.72} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} L ${cx} ${cy}`} fill="none" stroke={cloth} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={c[0]} cy={c[1]} rx={w * 0.42} ry={w * 0.5} fill={tone} />
      {thumb ? <rect x={c[0] - 7} y={c[1] - w * 0.95} width={14} height={w * 0.6} rx={7} fill={tone} stroke="rgba(40,20,10,0.3)" strokeWidth={2} /> : null}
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
function mouthShape(mood, talking, t, seed) {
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
  const rx = big ? 15 : 13;
  const ry = big ? 14 : mood === 'angry' || mood === 'proud' ? 8 : mood === 'shy' ? 9 : 11;
  const look = mood === 'think' ? 5 : mood === 'worried' ? -3 : 0;
  const down = mood === 'shy' ? 4 : 0; // a shy look drops to the floor
  const r = mood === 'scared' ? 4.5 : big ? 6 : 8;
  return (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#ffffff" />
      <circle cx={x + look} cy={y + 1 + down} r={r} fill="#3a2418" />
      <circle cx={x + look} cy={y + 1 + down} r={r * 0.55} fill="#120b08" />
      <circle cx={x + look + 3} cy={y - 3 + down} r={2.6} fill="#ffffff" />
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
  const sway = Math.sin(t / 14) * 3;
  if (kind === 'girl') {
    // long hair down the back with a braid falling over the front shoulder
    return <path d="M 128 170 Q 120 90 200 84 Q 280 90 272 170 L 276 300 L 124 300 Z" fill={HAIR} />;
  }
  if (kind === 'woman') return <path d="M 130 170 Q 122 88 200 82 Q 278 88 270 170 L 280 330 Q 200 350 120 330 Z" fill={HAIR} />;
  if (kind === 'mother' || kind === 'grandma') {
    // the anchal behind the head, falling to the shoulders
    return <path d={`M 118 190 Q 110 70 200 64 Q 290 70 282 190 L ${300 + sway} 330 L ${100 - sway} 330 Z`} fill={cloth[0]} />;
  }
  if (kind === 'hijabi') return <path d="M 116 180 Q 112 66 200 60 Q 288 66 284 180 L 300 320 Q 200 350 100 320 Z" fill={veil || cloth[2]} />;
  return null;
};

const HairFront = ({ kind, cloth, t, veil }) => {
  switch (kind) {
    case 'girl':
      return (
        <g>
          <path d="M 134 160 Q 140 92 200 92 Q 260 92 266 160 Q 248 118 204 116 L 200 104 L 196 116 Q 152 118 134 160 Z" fill={HAIR} />
          {/* the braid over the right shoulder (viewer's right), swaying a little */}
          <g transform={`rotate(${Math.sin(t / 16) * 1.5} 262 230)`}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <ellipse key={i} cx={268 + (i % 2 ? 4 : -4)} cy={250 + i * 34} rx={20 - i * 1.2} ry={22} fill={HAIR} stroke="#3a2a24" strokeWidth={2} />
            ))}
            <rect x={258} y={448} width={22} height={12} rx={4} fill={cloth[0]} />
            <path d="M 264 460 L 258 492 M 270 460 L 270 494 M 276 460 L 282 492" stroke={HAIR} strokeWidth={5} strokeLinecap="round" />
          </g>
        </g>
      );
    case 'woman':
      return (
        <g>
          <path d="M 132 166 Q 136 90 200 90 Q 264 90 268 166 Q 250 112 200 114 Q 150 112 132 166 Z" fill={HAIR} />
          <circle cx={200} cy={78} r={30} fill={HAIR} />
        </g>
      );
    case 'mother':
    case 'grandma': {
      const hair = kind === 'grandma' ? GREY : HAIR;
      return (
        <g>
          <path d="M 140 156 Q 150 112 200 110 Q 250 112 260 156 Q 236 130 200 130 Q 164 130 140 156 Z" fill={hair} />
          {/* the anchal over the head, framing the face */}
          <path d="M 120 196 Q 112 74 200 70 Q 288 74 280 196 Q 272 104 200 100 Q 128 104 120 196 Z" fill={cloth[0]} />
          <path d="M 124 150 Q 130 84 200 80 Q 270 84 276 150" fill="none" stroke={cloth[2]} strokeWidth={8} />
          {kind === 'mother' ? <circle cx={200} cy={138} r={4} fill="#c0392b" /> : null}
        </g>
      );
    }
    case 'hijabi':
      return (
        <g>
          <path d="M 126 200 Q 118 76 200 70 Q 282 76 274 200 Q 268 112 200 106 Q 132 112 126 200 Z" fill={veil || cloth[2]} />
          <path d="M 128 200 Q 150 286 200 292 Q 250 286 272 200 L 290 300 Q 200 340 110 300 Z" fill={veil || cloth[2]} />
        </g>
      );
    case 'boy':
      return <path d="M 132 168 Q 124 88 200 84 Q 276 88 268 166 Q 262 120 236 110 Q 214 128 170 118 Q 146 128 132 168 Z" fill={HAIR} />;
    case 'man':
    case 'father':
      return <path d="M 134 160 Q 128 92 200 88 Q 272 92 266 160 Q 256 116 200 112 Q 144 116 134 160 Z" fill={HAIR} />;
    case 'grandpa':
      return (
        <g>
          <path d="M 134 150 Q 140 100 200 98 Q 260 100 266 150 Q 236 128 200 128 Q 164 128 134 150 Z" fill={GREY} />
          {/* the tupi (prayer cap) */}
          <path d="M 138 128 Q 140 76 200 74 Q 260 76 262 128 Z" fill="#fbfaf6" stroke="#d8d4c8" strokeWidth={3} />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${150 + i * 34} 120 L ${150 + i * 34} 88`} stroke="#e4e0d4" strokeWidth={3} />)}
        </g>
      );
    default:
      return null;
  }
};

const FacialHair = ({ kind }) => {
  if (kind === 'father') return <path d="M 176 216 Q 200 206 224 216 Q 212 224 200 220 Q 188 224 176 216 Z" fill={HAIR} />;
  if (kind === 'grandpa') {
    return (
      <g>
        <path d="M 140 196 Q 146 290 200 300 Q 254 290 260 196 Q 246 252 200 254 Q 154 252 140 196 Z" fill="#f1efea" />
        <path d="M 176 218 Q 200 208 224 218 Q 212 226 200 222 Q 188 226 176 218 Z" fill="#f1efea" />
      </g>
    );
  }
  return null;
};

/* ---------- bodies ---------- */

/** The outfit a kind of person wears when the cast gives none. */
export const DEFAULT_OUTFIT = { girl: 'salwar', woman: 'salwar', hijabi: 'salwar', mother: 'saree', grandma: 'saree', father: 'panjabi', grandpa: 'panjabi', boy: 'shirt', man: 'shirt' };

const NAVY = '#26407a';
const SHIRT_WHITE = '#f5f6f8';
const BLAZER = '#2f3b52';
const PANTS = '#3b3f4a';
const JEANS = '#3d5a80';
const GENJI = '#f3f1ea';

/** Colours of the parts a seated person shows: [lap, shins]. */
function seatColors(outfit, cloth, female) {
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
    default:
      return [c, c]; // saree, lungi, burqa reach the feet
  }
}

/** The colour of the sleeves (a blazer, a school shirt, a genji are not the outfit colour). */
function sleeveColor(outfit, cloth, female) {
  if (outfit === 'suit') return BLAZER;
  if (outfit === 'school') return female ? NAVY : SHIRT_WHITE;
  if (outfit === 'lungi') return GENJI;
  return cloth[0];
}

const Feet = ({ color, rx = 26 }) => (
  <g>
    <ellipse cx={170} cy={952} rx={rx} ry={12} fill={color} />
    <ellipse cx={230} cy={952} rx={rx} ry={12} fill={color} />
  </g>
);

/** Trousers with a crease (shirt, suit, t-shirt, a school boy). */
const Trousers = ({ color, top = 560 }) => (
  <g>
    <path d={`M 142 ${top} L 258 ${top} L 256 944 L 212 944 L 200 ${top + 80} L 188 944 L 144 944 Z`} fill={color} />
    <path d={`M 172 ${top + 60} L 168 940 M 228 ${top + 60} L 232 940`} stroke="rgba(0,0,0,0.12)" strokeWidth={3} />
  </g>
);

const Body = ({ outfit, kind, cloth, tone }) => {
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
          <path d="M 150 720 L 250 720 L 248 940 L 212 940 L 200 800 L 188 940 L 152 940 Z" fill={school ? '#ffffff' : long ? ks : '#f7f1e6'} />
          <Feet color={tone} />
          {/* kameez to the knees (a hijabi's to the ankles) */}
          <path d={`M 128 300 Q 200 280 272 300 L 286 520 L ${long ? 300 : 296} ${hem} L ${long ? 100 : 104} ${hem} L 114 520 Z`} fill={k} />
          <path d="M 200 300 L 200 360" stroke={ks} strokeWidth={4} />
          <path d={`M 114 520 L 104 ${hem} L 140 ${hem} L 150 520 Z`} fill={ks} opacity={0.5} />
          {school ? <rect x={118} y={520} width={164} height={18} fill="#ffffff" /> : null}
          {!long ? (
            // the orna: across both shoulders and hanging down the front (a school orna is folded into a white cross)
            school ? (
              <path d="M 124 304 L 276 540 M 276 304 L 124 540" stroke="#ffffff" strokeWidth={26} />
            ) : (
              <g>
                <path d="M 120 306 Q 200 380 280 306 L 292 330 Q 200 420 108 330 Z" fill={orna} />
                <path d="M 108 318 L 96 640 L 136 640 L 140 360 Z" fill={orna} />
                <path d="M 108 330 Q 200 420 292 330" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth={4} />
              </g>
            )
          ) : null}
        </g>
      );
    }
    case 'saree':
      return (
        <g>
          {/* the saree from the waist down, pleats in front, a border at the hem */}
          <path d="M 124 500 L 276 500 L 300 950 L 100 950 Z" fill={c} />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${184 + i * 10} 560 L ${172 + i * 14} 950`} stroke={shade} strokeWidth={4} />)}
          <rect x={100} y={920} width={200} height={30} fill={trim} />
          <ellipse cx={168} cy={958} rx={24} ry={10} fill={tone} />
          <ellipse cx={232} cy={958} rx={24} ry={10} fill={tone} />
          {/* blouse and bare midriff, then the pallu crossing from the hip over the left shoulder */}
          <path d="M 130 300 Q 200 284 270 300 L 276 500 L 124 500 Z" fill={shade} />
          <path d="M 150 450 L 250 450 L 252 500 L 148 500 Z" fill={tone} />
          {/* the pallu: a wide band from the left shoulder down across the chest to the right hip, bordered on both edges */}
          <path d="M 118 300 L 204 290 L 296 548 L 236 604 Z" fill={c} />
          <path d="M 118 300 L 236 604" stroke={trim} strokeWidth={12} />
          <path d="M 204 290 L 296 548" stroke={trim} strokeWidth={12} />
          <path d="M 150 330 L 250 560 M 176 316 L 270 548" stroke={shade} strokeWidth={4} opacity={0.6} />
          {/* and its end falling down the back, seen past the shoulder */}
          <path d="M 108 304 L 90 640 L 126 640 L 132 330 Z" fill={c} />
          <path d="M 90 640 L 126 640" stroke={trim} strokeWidth={14} />
        </g>
      );
    case 'panjabi':
      return (
        <g>
          {/* pajama */}
          <path d="M 156 760 L 244 760 L 244 944 L 208 944 L 200 820 L 192 944 L 156 944 Z" fill={kind === 'grandpa' ? '#ecebe5' : '#efe9dc'} />
          <Feet color="#5a4033" />
          {/* panjabi to the knees, with the placket */}
          <path d="M 124 300 Q 200 282 276 300 L 284 520 L 292 800 L 108 800 L 116 520 Z" fill={c} />
          <path d="M 116 520 L 108 800 L 142 800 L 150 520 Z" fill={shade} opacity={0.45} />
          <path d="M 186 296 L 200 312 L 214 296 L 210 420 L 190 420 Z" fill={shade} />
          {[0, 1, 2].map((i) => <circle key={i} cx={200} cy={340 + i * 26} r={4} fill={trim} />)}
        </g>
      );
    case 'tshirt':
      return (
        <g>
          <Trousers color={JEANS} />
          <Feet color="#f4f4f4" rx={28} />
          <path d="M 126 300 Q 200 282 274 300 L 282 580 L 118 580 Z" fill={c} />
          <path d="M 118 580 L 126 300 L 150 300 L 150 580 Z" fill={shade} opacity={0.45} />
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
          <path d="M 126 300 Q 200 282 274 300 L 282 600 L 118 600 Z" fill={SHIRT_WHITE} />
          <path d="M 192 300 L 208 300 L 214 330 L 222 470 L 200 500 L 178 470 L 186 330 Z" fill={c} />
          <path d="M 126 300 L 180 296 L 196 420 L 176 600 L 118 600 Z" fill={BLAZER} />
          <path d="M 274 300 L 220 296 L 204 420 L 224 600 L 282 600 Z" fill={BLAZER} />
          <path d="M 180 296 L 168 380 L 196 420 M 220 296 L 232 380 L 204 420" fill="none" stroke="#202a3c" strokeWidth={5} />
          <circle cx={190} cy={520} r={6} fill="#202a3c" />
        </g>
      );
    case 'lungi':
      return (
        <g>
          {/* the checked lungi to the ankles, knotted at the waist; a genji above */}
          <path d="M 120 520 L 280 520 L 288 944 L 112 944 Z" fill={c} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={`h${i}`} d={`M 114 ${560 + i * 50} L 286 ${560 + i * 50}`} stroke={shade} strokeWidth={8} opacity={0.7} />)}
          {[0, 1, 2, 3].map((i) => <path key={`v${i}`} d={`M ${140 + i * 40} 520 L ${136 + i * 42} 944`} stroke={trim} strokeWidth={5} opacity={0.6} />)}
          <path d="M 180 520 Q 200 560 220 520" fill={shade} />
          <Feet color="#7a5233" />
          <path d="M 130 300 Q 200 286 270 300 L 280 530 L 120 530 Z" fill={GENJI} />
          <path d="M 166 296 Q 200 340 234 296" fill="none" stroke="#d9d5c8" strokeWidth={6} />
        </g>
      );
    case 'burqa':
      return (
        <g>
          {/* one long robe from the shoulders to the feet */}
          <path d="M 124 300 Q 200 280 276 300 L 288 520 L 306 948 L 94 948 L 112 520 Z" fill={c} />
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
          <path d="M 126 300 Q 200 282 274 300 L 282 580 L 118 580 Z" fill={c} />
          <path d="M 118 580 L 126 300 L 150 300 L 150 580 Z" fill={shade} opacity={0.45} />
          <path d="M 176 292 L 200 330 L 224 292 L 214 286 L 200 304 L 186 286 Z" fill={shade} />
          <path d="M 200 330 L 200 576" stroke={shade} strokeWidth={4} />
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={206} cy={360 + i * 52} r={4} fill="#f4f1ea" />)}
          <rect x={140} y={560} width={120} height={14} fill="#2a2522" />
          {cloth[2] === NAVY ? <path d="M 194 300 L 206 300 L 210 420 L 200 440 L 190 420 Z" fill={NAVY} /> : null}
        </g>
      );
  }
};

/* ---------- one person ---------- */

const SIT_DROP = 170; // a seated person's upper body is this much lower than a standing one's

/**
 * One person in the 400 x 1000 box. `t`: the frame; `seed` keeps blinks and syllables apart between people.
 * `outfit` overrides the kind's usual clothes. `flip` mirrors them to face the other way. `hold`: phone | book |
 * paper | tiffin (hold and phone poses). Poses sit and walk move the body as well as the arms.
 */
export const Person = ({ kind = 'woman', skin = '2', color = 'blue', outfit = '', mood = 'neutral', pose = 'stand', hold = '', talking = false, t = 0, seed = 1, flip = false, accent }) => {
  const [tone, toneShade] = SKIN[skin] || SKIN[2];
  const cloth = CLOTH[color] || CLOTH.blue;
  const wear = OUTFITS.includes(outfit) ? outfit : DEFAULT_OUTFIT[kind] || 'shirt';
  const female = FEMALE.includes(kind);
  const young = YOUNG.includes(kind);
  const period = 70 + Math.floor(random(`blink-${seed}`) * 30);
  const blink = mood !== 'sleep' && mood !== 'love' && (t + Math.floor(random(`bo-${seed}`) * period)) % period < 3;
  const breathe = Math.sin(t / 10 + seed) * 2;
  const sad = mood === 'sad' || mood === 'cry' || mood === 'tired';
  const lean = sad ? -2 : mood === 'shocked' || mood === 'scared' ? 1.5 : mood === 'proud' ? 1 : 0;
  const arms = armsAt(pose, t);
  const sleeve = wear === 'tshirt' || wear === 'lungi' || (wear === 'shirt' && (kind === 'boy' || kind === 'man')) ? 'short' : 'long';
  const sleeveCloth = sleeveColor(wear, cloth, female);
  const holdWhat = pose === 'phone' ? 'phone' : pose === 'hold' ? hold || 'book' : '';
  const shrink = young ? 0.94 : 1;
  // a burqa brings its own head covering, in the burqa's colour
  const head = wear === 'burqa' ? 'hijabi' : kind;
  const veil = wear === 'burqa' ? cloth[0] : null;
  const wrapsHead = head === 'mother' || head === 'grandma' || head === 'hijabi';
  const sit = pose === 'sit';
  const bob = pose === 'walk' ? -Math.abs(Math.sin(t / 5)) * 8 : 0;
  const headTilt = sad ? 4 : mood === 'think' ? -4 : mood === 'shy' ? 6 : mood === 'laugh' ? Math.sin(t / 3) * 3 : mood === 'proud' ? -3 : 0;

  const upper = (
    <g>
      <HairBack kind={head} cloth={cloth} t={t} veil={veil} />
      <Body outfit={wear} kind={kind} cloth={cloth} tone={tone} />
      {/* neck and head */}
      <path d="M 178 236 L 222 236 L 226 300 Q 200 316 174 300 Z" fill={toneShade} />
      <g transform={`rotate(${headTilt} 200 260)`}>
        {wrapsHead ? null : <ellipse cx={134} cy={186} rx={12} ry={18} fill={toneShade} />}
        {wrapsHead ? null : <ellipse cx={266} cy={186} rx={12} ry={18} fill={toneShade} />}
        <path d="M 136 150 Q 136 92 200 90 Q 264 92 264 150 L 262 200 Q 252 262 200 270 Q 148 262 138 200 Z" fill={tone} />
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
        <path d="M 200 186 Q 194 206 198 212 Q 203 214 208 210" fill="none" stroke={toneShade} strokeWidth={4} strokeLinecap="round" />
        <FacialHair kind={kind} />
        <Mouth shape={mouthShape(mood, talking, t, seed)} />
        {mood === 'cry' ? <Tears t={t} /> : null}
        <MoodMarks mood={mood} toneShade={toneShade} t={t} />
        {kind === 'grandpa' || kind === 'grandma' ? <path d="M 152 170 Q 170 162 186 172 M 214 172 Q 230 162 248 170 M 186 176 L 214 176" fill="none" stroke="#6b5a4c" strokeWidth={3} /> : null}
        <HairFront kind={head} cloth={cloth} t={t} veil={veil} />
      </g>
    </g>
  );

  const armsAndHeld = (
    <g>
      <Arm pts={arms[0]} cloth={sleeveCloth} tone={tone} sleeve={sleeve} />
      {holdWhat ? (
        <g transform={pose === 'phone' ? 'translate(262 204) rotate(-12)' : 'translate(200 470)'}>
          <Held what={holdWhat} accent={accent} />
        </g>
      ) : null}
      <Arm pts={arms[1]} cloth={sleeveCloth} tone={tone} sleeve={sleeve} thumb={pose === 'thumbs'} />
    </g>
  );

  if (sit) {
    const [lap, shin] = seatColors(wear, cloth, female);
    return (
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

  return (
    <g transform={`${flip ? `translate(${PERSON_W} 0) scale(-1 1)` : ''} translate(200 1000) scale(${shrink}) translate(-200 -1000)`}>
      <ellipse cx={200} cy={962} rx={130} ry={16} fill="rgba(0,0,0,0.18)" />
      <g transform={`translate(0 ${breathe + bob}) rotate(${lean} 200 900)`}>
        {upper}
        {armsAndHeld}
      </g>
    </g>
  );
};

/** Where to crop the 400 x 1000 person box for each frame: [x, y, width, height] around the person. */
export const FRAME_BOX = {
  close: [40, 30, 320, 400],
  mid: [-70, -60, 540, 660],
  full: [-150, -20, 700, 1010],
};
