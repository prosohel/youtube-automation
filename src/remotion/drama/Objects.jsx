import React from 'react';
import { lined } from './Line';
import { build } from './Assets';

/*
 * The drama's ready-made objects (names and kinds: src/dramaObjects.js), drawn in the cast's own units (a person is
 * 1000 tall) and with the cast's outline, so they belong to the same picture. Each is drawn with its foot in the middle
 * at 0,0 and goes up (-y); flying things are centred on 0,0. Living things face right and move a little, a pure
 * function of `t`. Sizes are a little larger than life for the small ones: they must read on a phone.
 */

const OUT = '#5a3524';
const WOOD = '#b57d4c';
const WOOD_D = '#8a5a38';

const KIND = {
  bird: 'air', crow: 'air', parrot: 'air', flyingBat: 'air', butterfly: 'air', kite: 'air',
  snacks: 'top', tea: 'top', fruits: 'top', pencil: 'top', books: 'top', medicine: 'top', gift: 'top',
  frog: 'low', snake: 'low', ball: 'low',
}; // the rest stand beside the people
const WIDTH = { table: 250, chair: 170, cat: 190, dog: 230, goat: 240, hen: 170, plant: 160, schoolBag: 160, cricketBat: 150, bicycle: 330 };
const TABLE_H = 330;
const PERSON = 880; // a grown person from head to foot
const MOST = { air: 200, top: 130, big: 340, low: 230 }; // the widest an object drawn to order gets

const kindOf = (o) => KIND[o.name] || (o.tree ? o.where : 'big');
/** The scale of an object drawn to order (its box is in its own 400 x 400 units): by its height against a person, within MOST. */
const scaleOf = (o) => {
  const [x0, y0, x1, y1] = o.box;
  return Math.min((PERSON * o.tall) / 100 / (y1 - y0), MOST[o.where] / (x1 - x0));
};
const widthOf = (o) => (o.tree ? (o.box[2] - o.box[0]) * scaleOf(o) : WIDTH[o.name] || 200);

/** An object Claude drew for this story (src/dramaAssets.js drawMissing): foot in the middle at 0,0, or centred when it flies. */
const Drawn = ({ o, t, ink }) => {
  const [x0, y0, x1, y1] = o.box;
  const k = scaleOf(o);
  const air = o.where === 'air';
  return (
    <g transform={`rotate(${air ? Math.sin(t / 13) * 4 : 0}) scale(${k}) translate(${-(x0 + x1) / 2} ${-(air ? (y0 + y1) / 2 : y1)})`}>
      {build(o.tree, ink / Math.max(k, 0.55), 'd')}
    </g>
  );
};

const Eye = ({ x, y, r = 5 }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#1d1512" />
    <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill="#ffffff" />
  </g>
);

/** A small bird on the wing: the far wing, the body, the near wing, both beating. */
const Bird = ({ t, ln, body, wing, belly, beak, tail = 0 }) => {
  const a = Math.sin(t / 2.6); // -1 down .. 1 up
  const tip = -a * 62;
  return (
    <g>
      <path d={`M 2 -8 Q 22 ${tip * 0.7 - 14} 4 ${tip - 8} Q -24 ${tip * 0.6} -22 -6 Z`} fill={wing} {...ln} opacity={0.85} />
      <path d={`M -38 2 L ${-78 - tail} -8 L ${-72 - tail} 6 L ${-80 - tail} 18 L -34 14 Z`} fill={wing} {...ln} />
      <path d="M -44 6 Q -30 -20 14 -22 Q 26 -42 46 -34 Q 62 -26 56 -10 Q 42 26 0 28 Q -32 26 -44 6 Z" fill={body} {...ln} />
      <path d="M -24 16 Q 10 14 40 2 Q 24 24 0 24 Q -14 24 -24 16 Z" fill={belly} />
      <path d="M 57 -24 L 80 -15 L 55 -11 Z" fill={beak} {...ln} />
      <Eye x={44} y={-22} />
      <path d={`M 12 -6 Q 10 ${tip * 0.7} -22 ${tip * 1.15} Q -40 ${tip * 0.55} -26 0 Q -8 10 12 -6 Z`} fill={wing} {...ln} />
    </g>
  );
};

/** One object, facing right. */
export const DramaObject = ({ name, t = 0, ink = 5 }) => {
  const ln = { stroke: OUT, strokeWidth: ink, strokeLinejoin: 'round', strokeLinecap: 'round' };
  const line = { fill: 'none', ...ln };
  switch (name) {
    /* ---- in the air ---- */
    case 'bird':
      return <Bird t={t} ln={ln} body="#4f9bd9" wing="#2f74b5" belly="#fbf0dc" beak="#f1a62d" />;
    case 'crow':
      return <Bird t={t} ln={{ ...ln, stroke: '#17161b' }} body="#4b4a55" wing="#2b2a32" belly="#8a8894" beak="#1d1c22" />;
    case 'parrot':
      return <Bird t={t} ln={ln} body="#58b947" wing="#36913a" belly="#b9dd6c" beak="#d9483c" tail={34} />;
    case 'flyingBat': {
      const a = Math.sin(t / 2.4) * 26;
      const wing = `M 10 -8 Q 40 ${-44 - a} 100 ${-34 - a} Q 92 ${-6 - a * 0.6} 96 ${14 - a * 0.4} Q 78 ${-4 - a * 0.3} 66 ${16 - a * 0.2} Q 48 0 36 20 Q 24 10 10 16 Z`;
      return (
        <g>
          <path d={wing} fill="#57456b" {...ln} />
          <path d={wing} fill="#57456b" {...ln} transform="scale(-1 1)" />
          <path d="M -18 -26 L -20 -54 L -4 -38 L 4 -38 L 20 -54 L 18 -26 Q 24 4 0 32 Q -24 4 -18 -26 Z" fill="#7a6391" {...ln} />
          <circle cx={-8} cy={-20} r={5.5} fill="#ffe27a" />
          <circle cx={8} cy={-20} r={5.5} fill="#ffe27a" />
          <circle cx={-8} cy={-20} r={2.4} fill="#1d1512" />
          <circle cx={8} cy={-20} r={2.4} fill="#1d1512" />
          <path d="M -7 -7 L -4 1 L -1 -7 M 1 -7 L 4 1 L 7 -7" fill="#ffffff" />
        </g>
      );
    }
    case 'butterfly': {
      const k = 0.35 + 0.65 * Math.abs(Math.cos(t / 4));
      return (
        <g transform="rotate(14)">
          {[1, -1].map((s) => (
            <g key={s} transform={`scale(${s * k} 1)`}>
              <path d="M 4 -4 Q 22 -58 58 -46 Q 74 -14 4 2 Z" fill="#ef8d3d" {...ln} />
              <path d="M 4 2 Q 54 0 46 34 Q 24 52 4 8 Z" fill="#f1c63d" {...ln} />
              <circle cx={42} cy={-30} r={8} fill="#fbf0dc" />
              <circle cx={30} cy={22} r={6} fill="#d9483c" />
            </g>
          ))}
          <path d="M 0 -24 Q -4 -44 -14 -48 M 0 -24 Q 4 -44 14 -48" {...line} strokeWidth={ink * 0.7} />
          <ellipse cx={0} cy={2} rx={6} ry={28} fill="#4a3328" />
        </g>
      );
    }
    case 'kite': {
      const w = Math.sin(t / 7) * 12;
      return (
        <g transform={`rotate(${18 + Math.sin(t / 15) * 5})`}>
          <path d={`M 0 72 Q ${18 + w} 112 ${-4 + w} 146 T ${6 + w * 2} 214`} {...line} strokeWidth={ink * 0.7} />
          <path d="M 0 -76 L 60 0 L 0 72 L -60 0 Z" fill="#d9483c" {...ln} />
          <path d="M 0 -76 L 60 0 L 0 0 Z M 0 72 L -60 0 L 0 0 Z" fill="#f1c63d" />
          <path d="M 0 -76 L 0 72 M -60 0 L 60 0" {...line} strokeWidth={ink * 0.7} />
          <path d="M 0 -76 L 60 0 L 0 72 L -60 0 Z" {...line} />
          <path d="M 0 72 L -20 100 L 20 100 Z" fill="#3b7bd4" {...ln} />
        </g>
      );
    }

    /* ---- on a table ---- */
    case 'snacks': // a plate of singara and samosa with a bowl of chutney
      return (
        <g>
          {[[-36, -14], [6, -14], [-15, -42]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <path d="M -30 0 Q -26 -14 0 -44 Q 26 -14 30 0 Q 0 10 -30 0 Z" fill={i === 2 ? '#e0a04a' : '#d28f3c'} {...ln} />
              <path d="M -10 -8 Q -4 -20 0 -34" {...line} stroke="#a9692a" strokeWidth={ink * 0.6} />
            </g>
          ))}
          <path d="M 40 -34 L 82 -34 Q 78 -8 61 -8 Q 44 -8 40 -34 Z" fill="#fbf6ea" {...ln} />
          <ellipse cx={61} cy={-34} rx={21} ry={6} fill="#b5352b" {...ln} />
          <path d="M -86 -14 L 92 -14 Q 78 0 50 0 L -44 0 Q -72 0 -86 -14 Z" fill="#fbf6ea" {...ln} />
          <path d="M -70 -8 L 76 -8" stroke="#3b7bd4" strokeWidth={ink * 0.7} />
        </g>
      );
    case 'tea': {
      const s = Math.sin(t / 9) * 5;
      return (
        <g>
          <path d={`M -10 -74 q ${-10 + s} -14 0 -28 t 0 -26 M 12 -74 q ${10 + s} -14 0 -28 t 0 -26`} fill="none" stroke="#ffffff" strokeWidth={ink} strokeLinecap="round" opacity={0.75} />
          <path d="M 28 -52 Q 58 -52 52 -32 Q 46 -18 24 -22" {...line} strokeWidth={ink * 1.6} />
          <path d="M -36 -64 L 34 -64 Q 34 -12 14 -8 L -16 -8 Q -36 -12 -36 -64 Z" fill="#fbf6ea" {...ln} />
          <path d="M -34 -46 L 33 -46 L 31 -36 L -33 -36 Z" fill="#d9483c" />
          <ellipse cx={-1} cy={-64} rx={35} ry={8} fill="#a65e2e" {...ln} />
          <path d="M -58 -8 L 56 -8 Q 44 0 20 0 L -22 0 Q -46 0 -58 -8 Z" fill="#fbf6ea" {...ln} />
        </g>
      );
    }
    case 'fruits': // a basket: mango, apple, banana
      return (
        <g>
          <path d="M -58 -46 Q -66 -96 -22 -92 Q 6 -82 -4 -44 Z" fill="#f1b32d" {...ln} />
          <circle cx={20} cy={-62} r={30} fill="#d9483c" {...ln} />
          <path d="M 20 -90 Q 20 -102 30 -108" {...line} />
          <path d="M 36 -50 Q 66 -62 62 -106 Q 74 -108 76 -96 Q 88 -54 54 -36 Z" fill="#f6d84a" {...ln} />
          <path d="M -78 -50 L 82 -50 L 62 0 L -58 0 Z" fill="#c99a5b" {...ln} />
          <path d="M -72 -34 L 76 -34 M -66 -17 L 69 -17 M -44 -50 L -34 0 M -8 -50 L -6 0 M 28 -50 L 22 0 M 60 -50 L 48 0" {...line} stroke={WOOD_D} strokeWidth={ink * 0.6} />
        </g>
      );
    case 'pencil': // two pencils and a pen standing in a cup, one lying beside it
      return (
        <g>
          {[[-16, -10, '#f1c63d'], [2, 3, '#d9483c'], [18, 14, '#3b7bd4']].map(([x, r, c], i) => (
            <g key={i} transform={`translate(${x - 14} -40) rotate(${r})`}>
              <rect x={-8} y={-78} width={16} height={90} fill={c} {...ln} />
              <path d="M -8 -78 L 0 -104 L 8 -78 Z" fill="#f3d9b1" {...ln} />
              <path d="M -3 -94 L 0 -104 L 3 -94 Z" fill="#2a1d18" />
            </g>
          ))}
          <path d="M -50 -60 L 22 -60 L 16 0 L -44 0 Z" fill="#2f9c9c" {...ln} />
          <path d="M -48 -42 L 20 -42 L 18 -30 L -47 -30 Z" fill="#fbf6ea" />
          <g transform="translate(66 -9)">
            <rect x={-30} y={-9} width={70} height={18} fill="#f1c63d" {...ln} />
            <rect x={36} y={-9} width={14} height={18} rx={4} fill="#f2a1bb" {...ln} />
            <path d="M -30 -9 L -52 0 L -30 9 Z" fill="#f3d9b1" {...ln} />
            <path d="M -45 -3 L -52 0 L -45 3 Z" fill="#2a1d18" />
          </g>
        </g>
      );
    case 'books':
      return (
        <g>
          {[['#d9483c', -76, 150, -30], ['#3b7bd4', -62, 132, -60], ['#3f9a72', -70, 126, -88]].map(([c, x, w, y], i) => (
            <g key={i}>
              <rect x={x} y={y} width={w} height={i ? 28 : 30} rx={5} fill={c} {...ln} />
              <rect x={x + w - 26} y={y + 6} width={26} height={i ? 16 : 18} fill="#fbf6ea" {...ln} strokeWidth={ink * 0.6} />
              <path d={`M ${x + 16} ${y + 2} L ${x + 16} ${y + 27}`} stroke="#fbe3a2" strokeWidth={ink} />
            </g>
          ))}
        </g>
      );
    case 'medicine':
      return (
        <g>
          <rect x={-52} y={-84} width={54} height={84} rx={10} fill="#a8562b" {...ln} />
          <rect x={-42} y={-108} width={34} height={26} rx={4} fill="#fbf6ea" {...ln} />
          <rect x={-52} y={-62} width={54} height={40} fill="#ffffff" {...ln} strokeWidth={ink * 0.7} />
          <path d="M -25 -56 L -25 -28 M -39 -42 L -11 -42" stroke="#d9483c" strokeWidth={8} />
          <rect x={14} y={-44} width={74} height={44} rx={6} fill="#c7ccd4" {...ln} />
          {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={29 + (i % 3) * 22} cy={-31 + Math.floor(i / 3) * 18} r={6.5} fill={i % 2 ? '#fbf6ea' : '#ef8d3d'} />)}
        </g>
      );
    case 'gift':
      return (
        <g>
          <rect x={-54} y={-78} width={108} height={78} fill="#8d63c9" {...ln} />
          <rect x={-62} y={-98} width={124} height={26} rx={4} fill="#a47fdb" {...ln} />
          <rect x={-10} y={-98} width={20} height={98} fill="#f1c63d" />
          <path d="M 0 -98 Q -46 -136 -40 -104 Q -30 -94 0 -98 Q 46 -136 40 -104 Q 30 -94 0 -98 Z" fill="#f1c63d" {...ln} />
        </g>
      );

    /* ---- standing beside the people ---- */
    case 'table':
      return (
        <g>
          <path d="M -104 -290 L -80 -290 L -86 0 L -104 0 Z M 104 -290 L 80 -290 L 86 0 L 104 0 Z" fill={WOOD_D} {...ln} />
          <rect x={-108} y={-306} width={216} height={44} fill={WOOD} {...ln} />
          <circle cx={0} cy={-284} r={7} fill="#e9b64a" {...ln} strokeWidth={ink * 0.6} />
          <rect x={-124} y={-TABLE_H} width={248} height={26} rx={7} fill="#c99261" {...ln} />
        </g>
      );
    case 'chair': // seen from the front, a little to the side
      return (
        <g>
          <path d="M -66 -470 L -46 -470 L -44 0 L -62 0 Z M 66 -470 L 46 -470 L 44 0 L 62 0 Z" fill={WOOD_D} {...ln} />
          <rect x={-72} y={-478} width={144} height={48} rx={12} fill={WOOD} {...ln} />
          <rect x={-50} y={-398} width={100} height={26} fill={WOOD} {...ln} />
          <rect x={-50} y={-342} width={100} height={26} fill={WOOD} {...ln} />
          <path d="M -80 -214 L -62 -214 L -64 14 L -80 14 Z M 80 -214 L 62 -214 L 64 14 L 80 14 Z" fill={WOOD} {...ln} />
          <path d="M -68 -258 L 68 -258 L 84 -222 L -84 -222 Z" fill="#d6a06b" {...ln} />
          <rect x={-84} y={-222} width={168} height={24} rx={4} fill={WOOD} {...ln} />
        </g>
      );
    case 'cat': {
      const s = Math.sin(t / 11) * 12;
      return (
        <g>
          <path d={`M -54 -16 Q -104 -18 ${-92 + s} -84 Q ${-88 + s} -106 ${-76 + s} -92 Q -80 -48 -40 -40 Z`} fill="#e08a3a" {...ln} />
          <path d="M -58 0 Q -72 -92 -6 -122 L 38 -112 Q 56 -60 50 0 Z" fill="#ef9f4c" {...ln} />
          <path d="M 8 0 Q 8 -70 26 -92 Q 48 -60 46 0 Z" fill="#fbe9cf" />
          <path d="M 4 0 L 6 -40 M 28 0 L 28 -36" {...line} />
          <path d="M -26 -184 L -18 -226 L 8 -200 L 38 -200 L 64 -226 L 70 -182 Q 74 -112 22 -110 Q -32 -112 -26 -184 Z" fill="#ef9f4c" {...ln} />
          <path d="M 14 -198 L 15 -180 M 24 -198 L 24 -178 M 34 -198 L 33 -180" stroke="#b8651f" strokeWidth={ink} strokeLinecap="round" />
          <ellipse cx={24} cy={-136} rx={22} ry={15} fill="#fbe9cf" />
          {t % 80 < 4 ? <path d="M -4 -162 L 10 -162 M 38 -162 L 52 -162" {...line} /> : <g><Eye x={3} y={-162} r={7.5} /><Eye x={45} y={-162} r={7.5} /></g>}
          <path d="M 18 -146 L 30 -146 L 24 -138 Z" fill="#d9626a" />
          <path d="M 24 -138 Q 16 -126 8 -132 M 24 -138 Q 32 -126 40 -132 M -2 -142 L -34 -148 M -2 -134 L -32 -130 M 50 -142 L 82 -148 M 50 -134 L 80 -130" {...line} strokeWidth={ink * 0.6} />
        </g>
      );
    }
    case 'dog': {
      const s = Math.sin(t / 3) * 16;
      return (
        <g>
          <path d={`M -88 -118 Q -124 -140 ${-112 + s} -186 Q ${-98 + s} -190 ${-96 + s} -176 Q -98 -146 -70 -134 Z`} fill="#c08a52" {...ln} />
          <path d="M -70 -80 L -76 0 L -50 0 L -40 -70 Z M 34 -80 L 36 0 L 62 0 L 62 -90 Z" fill="#a8733f" {...ln} />
          <path d="M -96 -128 Q -86 -150 -30 -146 L 50 -160 Q 78 -130 66 -76 L 60 0 L 32 0 L 26 -66 L -46 -62 L -60 0 L -88 0 L -90 -70 Q -104 -98 -96 -128 Z" fill="#c9935a" {...ln} />
          <path d="M 36 -160 Q 30 -224 76 -228 Q 100 -226 106 -204 L 134 -196 Q 142 -176 124 -166 L 96 -160 Q 82 -128 52 -136 Z" fill="#c9935a" {...ln} />
          <path d="M 58 -222 Q 28 -224 28 -178 Q 38 -158 54 -176 Z" fill="#8a5a30" {...ln} />
          <ellipse cx={130} cy={-190} rx={9} ry={7} fill="#2a1d18" />
          <path d="M 128 -170 Q 112 -168 104 -174" {...line} strokeWidth={ink * 0.7} />
          <Eye x={86} y={-200} r={6} />
          <path d="M 42 -142 Q 60 -128 82 -138" fill="none" stroke="#d9483c" strokeWidth={11} strokeLinecap="round" />
        </g>
      );
    }
    case 'goat':
      return (
        <g>
          <path d="M -72 -90 L -74 0 L -54 0 L -44 -80 Z M 26 -90 L 30 0 L 50 0 L 54 -90 Z" fill="#3a322f" {...ln} />
          <path d="M -98 -150 Q -120 -170 -116 -186 Q -98 -184 -84 -168 Q -20 -178 48 -168 Q 76 -130 60 -90 L 60 0 L 40 0 L 26 -84 L -48 -78 L -70 0 L -90 0 L -92 -84 Q -108 -112 -98 -150 Z" fill="#5a4e49" {...ln} />
          <path d="M -40 -170 Q 0 -178 20 -168 Q 16 -112 -22 -112 Q -48 -130 -40 -170 Z" fill="#f3ece0" />
          <path d="M 66 -244 Q 50 -286 26 -286 M 80 -246 Q 72 -290 50 -300" fill="none" stroke="#8d8073" strokeWidth={13} strokeLinecap="round" />
          <path d="M 34 -160 Q 36 -240 74 -248 Q 98 -244 126 -200 Q 126 -182 108 -182 L 86 -184 Q 80 -140 60 -126 Z" fill="#5a4e49" {...ln} />
          <path d="M 58 -228 Q 24 -226 14 -206 Q 34 -194 60 -210 Z" fill="#3a322f" {...ln} />
          <path d="M 98 -182 Q 98 -156 90 -148 Q 82 -162 84 -184 Z" fill="#f3ece0" {...ln} />
          <circle cx={84} cy={-220} r={7} fill="#f1c63d" />
          <rect x={79} y={-222} width={10} height={4} fill="#1d1512" />
        </g>
      );
    case 'hen': {
      const peck = Math.max(0, Math.sin(t / 7)) * 10;
      return (
        <g>
          <path d="M -10 -44 L -12 -2 L -24 0 M -12 -2 L 2 0 M 16 -44 L 18 -2 L 6 0 M 18 -2 L 32 0" {...line} stroke="#d9861f" strokeWidth={ink * 1.3} />
          <path d="M -56 -74 Q -96 -118 -86 -150 Q -66 -146 -58 -126 Q -58 -150 -44 -154 Q -30 -130 -26 -108 Z" fill="#7d3520" {...ln} />
          <g transform={`rotate(${peck} 30 -90)`}>
            <path d="M 34 -166 Q 30 -186 42 -184 Q 46 -196 56 -186 Q 68 -192 66 -176 L 62 -164 Z" fill="#d9483c" {...ln} />
            <path d="M 72 -150 L 94 -142 L 70 -134 Z" fill="#f1a62d" {...ln} />
            <path d="M 64 -134 Q 76 -112 60 -114 Z" fill="#d9483c" {...ln} />
            <path d="M 10 -100 Q 22 -170 52 -170 Q 80 -164 72 -132 Q 60 -112 66 -84 Z" fill="#c9683a" {...ln} />
            <Eye x={58} y={-150} r={5} />
          </g>
          <path d="M -68 -92 Q -20 -116 22 -108 L 66 -92 Q 70 -36 8 -32 Q -54 -34 -68 -92 Z" fill="#c9683a" {...ln} />
          <path d="M -40 -84 Q 0 -96 24 -78 Q 8 -48 -20 -54 Q -34 -62 -40 -84 Z" fill="#9c4726" {...ln} />
        </g>
      );
    }
    case 'plant': {
      const s = Math.sin(t / 22) * 2;
      return (
        <g>
          <g transform={`rotate(${s} 0 -90)`}>
            {[-62, 62, -34, 34, 0].map((r, i) => (
              <g key={i} transform={`translate(0 -84) rotate(${r})`}>
                <path d="M 0 0 Q -36 -80 0 -170 Q 36 -80 0 0 Z" fill={i % 2 ? '#3f9a72' : '#5bb36b'} {...ln} />
                <path d="M 0 -10 L 0 -140" stroke="#2f7c5a" strokeWidth={ink * 0.7} />
              </g>
            ))}
          </g>
          <path d="M -50 -80 L 50 -80 L 38 0 L -38 0 Z" fill="#c4633a" {...ln} />
          <rect x={-58} y={-100} width={116} height={28} rx={4} fill="#d9764a" {...ln} />
        </g>
      );
    }
    case 'schoolBag':
      return (
        <g>
          <path d="M -24 -172 Q -24 -204 0 -204 Q 24 -204 24 -172" {...line} strokeWidth={ink * 2} />
          <path d="M -66 0 Q -78 -170 0 -178 Q 78 -170 66 0 Z" fill="#3b7bd4" {...ln} />
          <path d="M -64 -100 Q -62 -172 0 -174 Q 62 -172 64 -100 Q 0 -78 -64 -100 Z" fill="#2c62b0" {...ln} />
          <rect x={-44} y={-70} width={88} height={58} rx={12} fill="#5b95e4" {...ln} />
          <path d="M -36 -52 L 36 -52" {...line} strokeWidth={ink * 0.7} />
          <rect x={-9} y={-104} width={18} height={28} rx={4} fill="#f1c63d" {...ln} />
        </g>
      );
    case 'cricketBat': // leaning on the three stumps, the red ball beside them
      return (
        <g>
          {[-52, -22, 8].map((x) => <rect key={x} x={x} y={-300} width={14} height={300} rx={4} fill="#e6c48e" {...ln} />)}
          <path d="M -50 -304 L -20 -304 M -14 -304 L 18 -304" stroke="#d9483c" strokeWidth={9} strokeLinecap="round" />
          <g transform="translate(66 -2) rotate(-14)">
            <rect x={-9} y={-374} width={18} height={130} rx={8} fill="#3b7bd4" {...ln} />
            <path d="M -8 -345 L 8 -338 M -8 -322 L 8 -315 M -8 -299 L 8 -292" stroke="#fbf6ea" strokeWidth={ink * 0.7} />
            <path d="M -9 -262 L 9 -262 Q 14 -246 28 -238 L 28 -14 Q 26 0 0 0 Q -26 0 -28 -14 L -28 -238 Q -14 -246 -9 -262 Z" fill="#ecc98f" {...ln} />
            <path d="M 0 -236 L 0 -10" stroke="#c99a5b" strokeWidth={ink * 0.7} />
            <rect x={-20} y={-196} width={40} height={54} fill="#d9483c" />
          </g>
          <circle cx={-72} cy={-22} r={22} fill="#c0312b" {...ln} />
          <path d="M -86 -37 Q -68 -22 -84 -6" fill="none" stroke="#fbf6ea" strokeWidth={ink * 0.7} strokeDasharray="6 5" />
        </g>
      );
    case 'bicycle':
      return (
        <g>
          {[-100, 100].map((x) => (
            <g key={x}>
              <path d={`M ${x} -146 L ${x} -2 M ${x - 72} -74 L ${x + 72} -74 M ${x - 51} -125 L ${x + 51} -23 M ${x + 51} -125 L ${x - 51} -23`} stroke="#9aa0a8" strokeWidth={ink * 0.5} />
              <circle cx={x} cy={-74} r={70} fill="none" stroke="#2a2522" strokeWidth={13} />
              <circle cx={x} cy={-74} r={9} fill="#6f747c" />
            </g>
          ))}
          <path d="M -100 -74 L -48 -186 L 66 -186 L -4 -74 Z M -48 -186 L -4 -74 M 100 -74 L 58 -232" fill="none" stroke={OUT} strokeWidth={13 + ink} strokeLinejoin="round" strokeLinecap="round" />
          <path d="M -100 -74 L -48 -186 L 66 -186 L -4 -74 Z M -48 -186 L -4 -74 M 100 -74 L 58 -232" fill="none" stroke="#d9483c" strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" />
          <path d="M -48 -186 L -56 -212 M 58 -232 L 92 -244 Q 104 -228 92 -218" fill="none" stroke="#4a4f57" strokeWidth={11} strokeLinecap="round" />
          <path d="M -88 -222 Q -56 -232 -22 -216 Q -34 -204 -62 -206 Z" fill="#2a2522" {...ln} />
          <circle cx={-4} cy={-74} r={19} fill="#8b9098" {...ln} />
          <path d="M -4 -74 L 14 -40 L 32 -40" fill="none" stroke="#4a4f57" strokeWidth={9} strokeLinecap="round" />
        </g>
      );

    /* ---- on the floor ---- */
    case 'frog': {
      const f = t % 54; // a hop every 54 frames
      const h = f < 14 ? Math.sin((Math.PI * f) / 14) : 0;
      const throat = 1 + 0.06 * Math.sin(t / 4);
      return (
        <g>
          <ellipse cx={0} cy={2} rx={62 - h * 18} ry={8} fill="rgba(0,0,0,0.18)" />
          <g transform={`translate(0 ${-h * 74}) scale(1 ${1 + h * 0.12})`}>
            <path d="M -40 -40 Q -86 -40 -74 -6 L -92 0 L -34 0 Z M 40 -40 Q 86 -40 74 -6 L 92 0 L 34 0 Z" fill="#4c9a3f" {...ln} />
            <path d="M -54 -40 Q -52 -82 0 -84 Q 52 -82 54 -40 Q 50 -2 0 -2 Q -50 -2 -54 -40 Z" fill="#6cbf4b" {...ln} />
            <ellipse cx={0} cy={-22} rx={32 * throat} ry={18 * throat} fill="#e6f0b4" />
            <path d="M -26 -14 L -30 2 M -26 0 L -40 3 M 26 -14 L 30 2 M 26 0 L 40 3" {...line} strokeWidth={ink * 1.2} />
            {[-28, 28].map((x) => (
              <g key={x}>
                <circle cx={x} cy={-84} r={19} fill="#6cbf4b" {...ln} />
                <circle cx={x} cy={-86} r={11} fill="#ffffff" />
                <Eye x={x} y={-86} r={7} />
              </g>
            ))}
            <path d="M -36 -52 Q 0 -30 36 -52" {...line} />
          </g>
        </g>
      );
    }
    case 'snake': {
      const y = (x) => -14 - Math.sin(x / 19 + t / 6) * 12;
      const pts = Array.from({ length: 25 }, (_, i) => -130 + i * 8);
      const back = pts.map((x, i) => `${i ? 'L' : 'M'} ${x} ${y(x).toFixed(1)}`).join(' ');
      const d = `${back} Q 98 ${(y(62) - 4).toFixed(1)} 92 -66`; // the neck rises from the last coil
      const tongue = t % 30 < 9;
      return (
        <g>
          <path d={d} fill="none" stroke={OUT} strokeWidth={24 + ink * 1.6} strokeLinecap="round" strokeLinejoin="round" />
          <path d={d} fill="none" stroke="#6f9a3a" strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" />
          <path d={back} fill="none" stroke="#e9d25a" strokeWidth={9} strokeDasharray="14 14" />
          {tongue ? <path d="M 134 -76 L 154 -74 L 164 -82 M 154 -74 L 164 -67" fill="none" stroke="#d9483c" strokeWidth={ink * 0.8} strokeLinecap="round" /> : null}
          <path d="M 76 -66 Q 74 -100 104 -98 Q 136 -92 138 -78 Q 132 -62 102 -58 Q 82 -56 76 -66 Z" fill="#7fae45" {...ln} />
          <Eye x={108} y={-84} r={6} />
        </g>
      );
    }
    case 'ball': {
      const r = Math.sin(t / 16) * 40; // rolls a little to and fro
      return (
        <g transform={`translate(${r * 0.9} 0)`}>
          <ellipse cx={0} cy={2} rx={46} ry={7} fill="rgba(0,0,0,0.18)" />
          <g transform={`translate(0 -48) rotate(${r * 1.1})`}>
            <circle r={48} fill="#ffffff" {...ln} />
            <path d="M 0 -18 L 17 -5 L 11 15 L -11 15 L -17 -5 Z" fill="#2a2522" />
            <path d="M 0 -18 L 0 -46 M 17 -5 L 44 -14 M 11 15 L 27 38 M -11 15 L -27 38 M -17 -5 L -44 -14" {...line} strokeWidth={ink * 0.7} />
          </g>
        </g>
      );
    }
    default:
      return null;
  }
};

const FEET = 962; // where the people's feet are in their own 1000 units

/**
 * The objects of a shot: those behind the people, or with `front` the small ones on the floor before their feet.
 * `s`: the world size of a person unit; `cam`: the shot's camera (its `top` is the world y of the person units' 0);
 * `two`: two people, so the middle is free. Everything is placed inside what the camera shows.
 */
const ObjectsDrawn = ({ objects, front = false, W, H, s, cam, two = false, say = false, lf = 0, ink }) => {
  const list = (objects || []).filter((o) => (KIND[o.name] || o.tree) || WIDTH[o.name]).filter((o) => (kindOf(o) === 'low') === front);
  if (!list.length) return null;
  const half = W / 2 / cam.zoom / s; // half the view's width, in person units
  const top = (cam.fy - cam.ty / cam.zoom - cam.top) / s;
  const height = H / cam.zoom / s;
  const mid = W / 2 / s; // the people stand around the middle of the world
  const side = (at) => (at === 'left' ? -1 : at === 'right' ? 1 : 0);
  // beside one person; with two, at the edges behind them or in the gap between them
  const bigX = (at, w) => side(at) * (two ? half - w / 2 - 8 : Math.min(half - w / 2 - 8, 150 + w / 2));
  const bottom = top + height - 24;
  const floor = FEET + Math.max(0, Math.min(110, (top + height - FEET) * 0.5));
  const tops = list.filter((o) => kindOf(o) === 'top');
  return (
    <g transform={`translate(0 ${cam.top}) scale(${s})`}>
      {list.map((o) => {
        const kind = kindOf(o);
        const k = side(o.at);
        let x;
        let y;
        let scale = 1;
        let seed = 0;
        if (kind === 'air') {
          seed = k * 23 + 40;
          x = k * Math.max(two ? 0 : 150, half - 128) + Math.sin((lf + seed) / 34) * 22;
          y = top + height * (say ? 0.2 : 0.15) + Math.sin((lf + seed) / 11) * 12;
        } else if (kind === 'low') {
          // a wide frame's subtitles sit low in the middle: keep out from under them
          x = half * (W > H ? { left: -0.75, center: -0.47, right: 0.6 }[o.at] : k * 0.54);
          y = Math.min(floor, bottom);
        } else if (kind === 'top') {
          const i = tops.indexOf(o);
          x = bigX(o.at, WIDTH.table) + (i - (tops.length - 1) / 2) * (tops.length > 2 ? 80 : 118);
          y = FEET - 32 - TABLE_H;
          scale = [1, 0.95, 0.66, 0.46][tops.length];
        } else {
          x = bigX(o.at, widthOf(o));
          // feet out of view (two people in a wide frame): it stands further back, on the floor that shows
          y = o.name === 'table' ? FEET - 32 : Math.min(FEET - 22, bottom);
        }
        // living things look towards the people; squeezed in half behind one of two people they look out, or the head would be hidden
        const tight = two && kind === 'big' && half - widthOf(o) < 330;
        const flip = kind !== 'top' && (tight ? k < 0 : k > 0) ? -1 : 1;
        return (
          <g key={o.name} transform={`translate(${mid + x} ${y}) scale(${flip * scale} ${scale})`}>
            {kind === 'big' ? <ellipse cx={0} cy={2} rx={widthOf(o) * 0.5} ry={11} fill="rgba(0,0,0,0.16)" /> : null}
            {o.tree ? <Drawn o={o} t={lf + seed} ink={ink} /> : <DramaObject name={o.name} t={lf + seed} ink={ink} />}
          </g>
        );
      })}
    </g>
  );
};

export const Objects = lined(ObjectsDrawn);
