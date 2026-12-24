import React from 'react';
import { random } from 'remotion';

/**
 * A baby on a soft cushion: a big round head with huge eyes, a dummy, a vest in the cast's colour, a nappy and socks.
 * Drawn around x = 0 with the floor at y = 0 (up is negative), about 400 wide and 490 tall; a pure function of `t`.
 */
export const BABY_HEAD = -322; // the middle of the head

const LINE = '#5a3524';
const DARK = '#2a1d18';
const HAIR = '#5b3a22';
const OPEN = ['laugh', 'cry', 'angry', 'shocked', 'scared', 'surprised']; // too loud for a dummy
const DOWN = ['sad', 'worried', 'tired', 'sleep', 'shy', 'think'];

/** A chubby limb: an outlined thick line. */
const Tube = ({ d, w, fill, ink }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={LINE} strokeWidth={w + ink * 2} />
    <path d={d} stroke={fill} strokeWidth={w} />
  </g>
);

/** An open little hand, fingers pointing up; `turn` leans it outwards. */
const BabyHand = ({ x, y, turn, tone, ink }) => {
  const fingers = 'M -13 -12 L -23 -31 M -3 -16 L -6 -40 M 8 -14 L 12 -37 M 15 -4 L 31 -17';
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`} fill="none" strokeLinecap="round">
      <path d={fingers} stroke={LINE} strokeWidth={13 + ink * 2} />
      <circle r={20} fill={tone} stroke={LINE} strokeWidth={ink} />
      <path d={fingers} stroke={tone} strokeWidth={13} />
      <circle r={17} fill={tone} />
    </g>
  );
};

const BabyEye = ({ x, mood, blink, look, ink }) => {
  const line = { fill: 'none', stroke: DARK, strokeWidth: 7, strokeLinecap: 'round' };
  if (mood === 'sleep' || blink) return <path d={`M ${x - 24} 14 Q ${x} 34 ${x + 24} 14`} {...line} />;
  if (mood === 'laugh' || mood === 'love') return <path d={`M ${x - 25} 24 Q ${x} -12 ${x + 25} 24`} {...line} />;
  if (mood === 'cry') return <path d={x < 0 ? `M ${x - 22} 0 L ${x + 18} 14 L ${x - 20} 28` : `M ${x + 22} 0 L ${x - 18} 14 L ${x + 20} 28`} strokeLinejoin="round" {...line} />;
  const wide = mood === 'shocked' || mood === 'scared' ? 1.1 : 1;
  return (
    <g transform={`translate(${x} 12) scale(${wide})`}>
      <ellipse rx={30} ry={35} fill="#ffffff" stroke={LINE} strokeWidth={ink} />
      <g transform={`translate(${look} 2)`}>
        <ellipse rx={21} ry={25} fill="#6b3f22" />
        <ellipse rx={14} ry={18} fill={DARK} />
        <circle cx={7} cy={-10} r={8} fill="#ffffff" />
        <circle cx={-8} cy={10} r={4} fill="#ffffff" />
      </g>
      {mood === 'tired' ? <path d="M -30 -4 Q 0 -14 30 -4" fill="none" stroke={LINE} strokeWidth={ink} /> : null}
    </g>
  );
};

const BabyMouth = ({ mood, talking, t, dummy, ink }) => {
  if (talking || OPEN.includes(mood)) {
    const big = mood === 'cry' ? 1 + Math.sin(t / 3) * 0.12 : talking ? 0.55 + 0.35 * Math.abs(Math.sin(t / 4)) : 0.9;
    const frown = mood === 'cry' || mood === 'angry' || mood === 'scared';
    return (
      <g transform={`translate(2 66) scale(1 ${big})`}>
        <path d={frown ? 'M -30 26 Q -28 -12 0 -12 Q 28 -12 30 26 Q 0 14 -30 26 Z' : 'M -32 -10 Q 0 0 32 -10 Q 30 32 0 32 Q -30 32 -32 -10 Z'} fill="#8e2f35" stroke={LINE} strokeWidth={ink} strokeLinejoin="round" />
        <ellipse cy={frown ? 10 : 22} rx={14} ry={6} fill="#ec8a8a" />
        {frown ? null : <rect x={-7} y={-6} width={13} height={11} rx={4} fill="#ffffff" />}
      </g>
    );
  }
  if (mood === 'sad' || mood === 'worried') return <path d="M -18 76 Q 2 58 22 76" fill="none" stroke={DARK} strokeWidth={6} strokeLinecap="round" />;
  const suck = Math.sin(t / 5) * 2; // it sucks on the dummy
  return (
    <g transform={`translate(2 ${68 + suck})`} stroke={LINE} strokeWidth={ink}>
      {mood === 'sleep' ? null : <path d="M -44 -14 Q -36 2 -20 4 M 44 -14 Q 36 2 20 4" fill="none" strokeLinecap="round" />}
      <ellipse rx={33} ry={23} fill="#ffffff" />
      <circle cy={16} r={17} fill="none" strokeWidth={8 + ink * 2} />
      <circle cy={16} r={17} fill="none" stroke={dummy} strokeWidth={8} />
      <ellipse cy={0} rx={13} ry={10} fill={dummy} />
    </g>
  );
};

export const Baby = ({ tone, shade, cloth, mood = 'neutral', pose = 'stand', talking = false, t = 0, seed = 1, ink = 5, cushion = true }) => {
  const [c, cd] = cloth;
  const period = 80 + Math.floor(random(`baby-${seed}`) * 30);
  const blink = (t + 20) % period < 3;
  const look = Math.sin(t / 40 + seed) * 5;
  const clap = pose === 'clap' || pose === 'pray';
  const rest = !clap && DOWN.includes(mood) && pose !== 'wave';
  const lively = mood === 'laugh' || mood === 'cry' || mood === 'happy' || pose === 'wave';
  const swing = Math.sin(t / (lively ? 4 : 12)) * (lively ? 12 : 5);
  const near = Math.abs(Math.sin(t / 5)) * 26;
  // [shoulder, elbow, hand, the hand's turn] on each side
  const arm = (k) => {
    const [ex, ey, hx, hy, turn] = clap ? [104, -172, 14 + near, -188, -12] : rest ? [104, -150, 66, -112, -60] : [118, -186, 172, -238 + swing * (k > 0 ? -1 : 1), 26];
    return { d: `M ${k * 56} -206 Q ${k * ex} ${ey} ${k * hx} ${hy}`, sleeve: `M ${k * 54} -206 L ${k * 78} -197`, hx: k * hx, hy, turn: k * turn, k };
  };
  const arms = [arm(-1), arm(1)];
  const kick = lively ? Math.sin(t / 4) * 7 : 0;
  const brow = mood === 'cry' || mood === 'sad' || mood === 'worried' || mood === 'scared' ? -14 : mood === 'angry' ? 18 : 0;
  const soft = c === '#cdbfe8' ? '#bfe3d6' : '#cdbfe8';
  const line = { stroke: LINE, strokeWidth: ink, strokeLinejoin: 'round' };
  const tilt = Math.sin(t / 18 + seed) * 2 - 3;
  const drawArm = (a) => (
    <g key={a.k}>
      <Tube d={a.d} w={35} fill={tone} ink={ink} />
      <g transform={a.k < 0 ? `translate(${a.hx} ${a.hy}) scale(-1 1) translate(${-a.hx} ${-a.hy})` : undefined}>
        <BabyHand x={a.hx} y={a.hy} turn={a.k * a.turn} tone={tone} ink={ink} />
      </g>
      <Tube d={a.sleeve} w={48} fill={c} ink={ink} />
    </g>
  );
  return (
    <g>
      {cushion ? (
        <g>
          <ellipse cy={-2} rx={215} ry={20} fill="rgba(0,0,0,0.18)" />
          <path d="M -150 -372 Q -196 -372 -196 -300 Q -204 -130 -168 -34 Q -156 -2 -100 -2 L 150 -4 Q 212 -8 208 -40 Q 200 -74 142 -78 L 150 -300 Q 150 -372 100 -376 Z" fill={soft} {...line} />
          <path d="M -150 -372 Q -196 -372 -196 -300 Q -204 -130 -168 -34 Q -150 -60 -146 -120 Q -166 -260 -150 -372 Z" fill="#ffffff" opacity={0.35} />
          <path d="M -146 -86 Q 0 -56 142 -78 M -120 -40 Q -60 -28 -20 -30 M 120 -34 Q 160 -30 184 -42" fill="none" stroke={LINE} strokeOpacity={0.45} strokeWidth={ink} strokeLinecap="round" />
        </g>
      ) : null}
      {/* the body in its vest, and the nappy */}
      <path d="M -58 -232 Q 0 -250 58 -232 Q 92 -140 78 -66 Q 0 -30 -78 -66 Q -92 -140 -58 -232 Z" fill={c} {...line} />
      <path d="M -72 -84 Q -84 -140 -60 -210 Q -62 -130 -44 -78 Z" fill={cd} opacity={0.6} />
      <path d="M -84 -104 Q 0 -82 84 -104 Q 96 -50 60 -28 Q 0 -12 -60 -28 Q -96 -50 -84 -104 Z" fill="#eef7fb" {...line} />
      {/* bent knees and socks */}
      {[-1, 1].map((k) => {
        const lift = k * kick;
        return (
          <g key={k} transform={`rotate(${lift} ${k * 50} -60)`}>
            <Tube d={`M ${k * 50} -56 Q ${k * 84} -150 ${k * 100} -112 Q ${k * 108} -84 ${k * 98} -42`} w={50} fill={tone} ink={ink} />
            <path d={`M ${k * 72} -62 Q ${k * 98} -52 ${k * 124} -62 L ${k * 126} -34 Q ${k * 152} -20 ${k * 140} -6 Q ${k * 104} 6 ${k * 76} -6 Q ${k * 66} -30 ${k * 72} -62 Z`} fill={cd} {...line} />
            <path d={`M ${k * 73} -50 Q ${k * 98} -40 ${k * 125} -50`} fill="none" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={6} />
          </g>
        );
      })}
      {rest || clap ? null : arms.map(drawArm)}
      {/* the head */}
      <g transform={`translate(0 ${BABY_HEAD}) rotate(${tilt} 0 90)`}>
        {[-1, 1].map((k) => (
          <g key={k}>
            <ellipse cx={k * 124} cy={26} rx={24} ry={28} fill={tone} {...line} />
            <path d={`M ${k * 132} 14 Q ${k * 116} 20 ${k * 124} 38`} fill="none" stroke={shade} strokeWidth={6} strokeLinecap="round" />
          </g>
        ))}
        <path d="M 0 -122 C 78 -122 122 -72 122 -12 C 124 18 118 40 112 58 C 98 96 52 108 0 108 C -52 108 -98 96 -112 58 C -118 40 -124 18 -122 -12 C -122 -72 -78 -122 0 -122 Z" fill={tone} {...line} />
        <path d="M -40 -116 C -92 -100 -119 -62 -119 -12 C -121 18 -115 40 -109 56 C -100 80 -76 94 -48 101 C -92 66 -104 -40 -40 -116 Z" fill={shade} opacity={0.5} />
        <ellipse cx={-82} cy={54} rx={21} ry={13} fill="rgba(240,110,120,0.42)" />
        <ellipse cx={82} cy={54} rx={21} ry={13} fill="rgba(240,110,120,0.42)" />
        <path d={`M -64 ${-44 - brow / 2} Q -50 ${-54} -36 ${-44 + brow / 2} M 36 ${-44 + brow / 2} Q 50 ${-54} 64 ${-44 - brow / 2}`} transform={mood === 'cry' || mood === 'sad' || mood === 'worried' ? undefined : 'translate(0 -2)'} fill="none" stroke={HAIR} strokeWidth={11} strokeLinecap="round" />
        <BabyEye x={-50} mood={mood} blink={blink} look={look} ink={ink} />
        <BabyEye x={50} mood={mood} blink={blink} look={look} ink={ink} />
        <path d="M -8 38 Q 0 46 9 38" fill="none" stroke={LINE} strokeWidth={5} strokeLinecap="round" />
        <BabyMouth mood={mood} talking={talking} t={t} dummy={cd} ink={ink} />
        {mood === 'cry' ? [-1, 1].map((k) => {
          const p = ((t + (k > 0 ? 9 : 0)) % 18) / 18;
          return <path key={k} transform={`translate(${k * (78 + p * 16)} ${28 + p * 58}) scale(${1 - p * 0.3})`} d="M 0 -16 Q 13 4 0 12 Q -13 4 0 -16 Z" fill="#7cc4f2" stroke="#4d9fd6" strokeWidth={2} />;
        }) : null}
        <path d="M -46 -112 Q -40 -150 4 -158 Q -4 -148 0 -146 Q 34 -160 62 -140 Q 46 -140 44 -134 Q 60 -130 66 -114 Q 48 -120 40 -112 Q 28 -98 16 -112 Q 4 -96 -8 -110 Q -28 -98 -46 -112 Z" fill={HAIR} {...line} />
      </g>
      {rest || clap ? arms.map(drawArm) : null}
    </g>
  );
};
