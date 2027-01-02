import React from 'react';
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { bodyFont, fitSize, headFont } from '../shared';
import { heightOf, isLittle, PERSON_H, PERSON_W, Person } from './People';
import { build } from './Assets';

/*
 * The shots of a "what if?" film (src/whatIf.js checks them), in layered cut paper: a world from space to the sea
 * floor with faces on the sun and the moon and one big drawn thing, a giant number, a countdown, and the closing
 * question. Flat pieces with one offset shadow each (no filters: the renderer is a CPU). A pure function of the shot's
 * own frame `lf` (of `dur`). Faces, words and numbers stay above the subtitles.
 */

const INK = '#101F33';
const CREAM = '#F6EBD3';
const GOLD = '#F7C948';
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => 1 - (1 - clamp01(v)) ** 3;
/** Pops in a little past its size and settles: 0 -> 1. */
const back = (v) => {
  const p = clamp01(v) - 1;
  return v <= 0 ? 0 : 1 + 2.7 * p ** 3 + 1.7 * p ** 2;
};
const rnd = (k, lo = 0, hi = 1) => lo + random(k) * (hi - lo);
const isSea = (place) => place === 'deepsea';
const floats = (place) => place === 'space' || place === 'deepsea' || place === 'dark';

/** A paper piece: the shape, over its own shadow. */
const Cut = ({ d, fill, depth = 8, ...rest }) => (
  <g {...rest}>
    <path d={d} fill="rgba(4,10,20,0.3)" transform={`translate(${depth * 0.5} ${depth})`} />
    <path d={d} fill={fill} />
  </g>
);
const disc = (r) => `M ${-r} 0 A ${r} ${r} 0 1 0 ${r} 0 A ${r} ${r} 0 1 0 ${-r} 0 Z`;

/** A torn strip of paper from x = -W to 2W, its top edge around `y`. */
const torn = (key, W, y, amp, bottom) => {
  const n = 26;
  const pts = Array.from({ length: n + 1 }, (_, i) => `${-W + (3 * W * i) / n} ${y + (random(`${key}-${i}`) - 0.5) * 2 * amp}`);
  return `M ${pts.join(' L ')} L ${2 * W} ${bottom} L ${-W} ${bottom} Z`;
};

/* ---------- the sun, the moon and the planets ---------- */

const Face = ({ r, face, t }) => {
  if (face === 'none') return null;
  const s = r / 205;
  const line = { stroke: INK, strokeWidth: 12, strokeLinecap: 'round', fill: 'none' };
  const blink = t % 78 < 4 ? 0.12 : 1;
  return (
    <g transform={`scale(${s})`}>
      {face === 'dead'
        ? [-70, 70].map((x) => <path key={x} d={`M ${x - 24} -38 L ${x + 24} 6 M ${x + 24} -38 L ${x - 24} 6`} {...line} />)
        : [-70, 70].map((x) => <ellipse key={x} cx={x} cy={-15} rx={face === 'shocked' ? 19 : 15} ry={(face === 'shocked' ? 26 : 20) * blink} fill={INK} />)}
      {face === 'smile' ? <path d="M -60 50 Q 0 116 60 50" {...line} /> : null}
      {face === 'sad' ? <path d="M -52 96 Q 0 46 52 96" {...line} /> : null}
      {face === 'dead' ? <path d="M -52 88 L 0 64 L 52 88" {...line} /> : null}
      {face === 'shocked' ? <ellipse cx={0} cy={76} rx={22} ry={30} fill="#5E120C" /> : null}
    </g>
  );
};

const PLANET = {
  mars: ['#C9623A', '#A84B2B'], venus: ['#E9B65C', '#D49A3C'], jupiter: ['#E2B788', '#B97F52'], saturn: ['#EBCB8B', '#C99F5A'], star: ['#FFF1B8', '#F7C948'],
};

const Body = ({ b, r, t, p, id }) => {
  const off = b.off ? ease((p - 0.4) / 0.2) : 0; // goes dark in the middle of the shot
  const face = off > 0.5 && b.face !== 'none' ? 'dead' : b.face;
  const dim = off ? <path d={disc(r * 1.01)} fill={INK} opacity={off * 0.72} /> : null;
  const spots = (color, list) => list.map(([x, y, q], i) => <circle key={i} cx={x * r} cy={y * r} r={q * r} fill={color} />);
  let look = null;
  if (b.name === 'sun' || b.name === 'star') {
    const n = b.name === 'sun' ? 14 : 8;
    const len = 1.5 - off * 0.36;
    const ray = Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n + t * 0.008 * (1 - off);
      return `M ${Math.cos(a - 0.13) * r * 1.04} ${Math.sin(a - 0.13) * r * 1.04} L ${Math.cos(a) * r * len} ${Math.sin(a) * r * len} L ${Math.cos(a + 0.13) * r * 1.04} ${Math.sin(a + 0.13) * r * 1.04} Z`;
    }).join(' ');
    look = (
      <>
        {[2.3, 1.8].map((k) => <circle key={k} r={r * k} fill="#FFD98A" opacity={0.13 * (1 - off)} />)}
        <Cut d={ray} fill={off > 0.5 ? '#3E3022' : '#F2A93B'} />
        <Cut d={disc(r)} fill={off > 0.5 ? '#54402E' : GOLD} />
      </>
    );
  } else if (b.name === 'moon') {
    look = (
      <>
        <circle r={r * 1.7} fill="#F3E6BE" opacity={0.12 * (1 - off)} />
        <Cut d={disc(r)} fill="#F3E6BE" />
        {spots('#DCCB97', [[-0.45, -0.52, 0.18], [0.6, 0.35, 0.2], [-0.2, 0.74, 0.12], [0.45, -0.62, 0.12]])}
      </>
    );
  } else if (b.name === 'earth') {
    look = (
      <>
        <circle r={r * 1.12} fill="#A9D3DE" opacity={0.25} />
        <Cut d={disc(r)} fill="#2E7E8C" />
        <clipPath id={id}><path d={disc(r)} /></clipPath>
        <g clipPath={`url(#${id})`}>
          {[0, 1].map((k) => (
            <g key={k} transform={`translate(${(((t * 0.0022 + k) % 2) - 1) * r * 2.6} 0) scale(${r / 100})`}>
              <path d="M -78 -58 Q -40 -84 -8 -56 Q 2 -30 -26 -20 Q -34 4 -54 -8 Q -84 -28 -78 -58 Z" fill="#7DB56C" />
              <path d="M -36 10 Q -6 4 -4 30 Q -14 66 -30 78 Q -46 40 -36 10 Z" fill="#5E9F62" />
              <path d="M 30 -60 Q 78 -78 100 -44 Q 96 -10 62 -14 Q 70 30 44 56 Q 22 26 28 -6 Q 10 -34 30 -60 Z" fill="#7DB56C" />
            </g>
          ))}
          <path d={`M ${-r} ${-r} H ${r} V ${-r * 0.83} Q 0 ${-r * 0.66} ${-r} ${-r * 0.83} Z M ${-r} ${r} H ${r} V ${r * 0.86} Q 0 ${r * 0.72} ${-r} ${r * 0.86} Z`} fill={CREAM} />
        </g>
      </>
    );
  } else if (b.name === 'blackhole') {
    look = (
      <>
        <g transform={`rotate(-14) scale(1 0.3)`}>
          {[[1.95, '#D9483C'], [1.65, '#F2A93B'], [1.36, '#FFE08A']].map(([k, c]) => <path key={k} d={disc(r * k)} fill={c} />)}
        </g>
        <circle r={r * 1.08} fill="#FFE08A" />
        <path d={disc(r)} fill="#05080F" />
        <g transform="rotate(-14)">
          <path d={`M ${-r * 1.93} ${r * 0.02} A ${r * 1.95} ${r * 0.56} 0 0 0 ${r * 1.93} ${r * 0.02} L ${r * 1.36} ${r * 0.02} A ${r * 1.36} ${r * 0.34} 0 0 1 ${-r * 1.36} ${r * 0.02} Z`} fill="#F2A93B" />
        </g>
      </>
    );
  } else {
    const [a, d] = PLANET[b.name];
    look = (
      <>
        {b.name === 'saturn' ? <g transform="rotate(-16)"><path d={`M ${-r * 2} 0 A ${r * 2} ${r * 0.55} 0 0 1 ${r * 2} 0 L ${r * 1.4} 0 A ${r * 1.4} ${r * 0.35} 0 0 0 ${-r * 1.4} 0 Z`} fill="#B98F55" /></g> : null}
        <Cut d={disc(r)} fill={a} />
        {b.name === 'jupiter' || b.name === 'saturn' || b.name === 'venus' ? (
          <>
            <clipPath id={id}><path d={disc(r)} /></clipPath>
            <g clipPath={`url(#${id})`}>
              {[-0.72, -0.34, 0.24, 0.62].map((y, i) => <rect key={y} x={-r} y={y * r} width={r * 2} height={r * (i % 2 ? 0.13 : 0.19)} fill={d} />)}
              {b.name === 'jupiter' ? <ellipse cx={r * 0.55} cy={r * 0.52} rx={r * 0.23} ry={r * 0.13} fill="#C9482F" /> : null}
            </g>
          </>
        ) : spots(d, [[-0.5, -0.5, 0.2], [0.55, 0.45, 0.24], [0.1, -0.74, 0.12], [-0.55, 0.55, 0.13]])}
        {b.name === 'saturn' ? <g transform="rotate(-16)"><path d={`M ${-r * 2} 0 A ${r * 2} ${r * 0.55} 0 0 0 ${r * 2} 0 L ${r * 1.4} 0 A ${r * 1.4} ${r * 0.35} 0 0 1 ${-r * 1.4} 0 Z`} fill="#D9B676" /></g> : null}
      </>
    );
  }
  return <>{look}{b.name === 'sun' ? null : dim}<Face r={r * (b.name === 'blackhole' ? 0 : 1)} face={face} t={t} /></>;
};

/* ---------- the places ---------- */

const SKY = {
  space: ['#0E1A30', '#16294A'], night: ['#122546', '#1D3A63'], sky: ['#8FD0E3', '#BFE6EA'], sea: ['#F2C073', '#F8DDA4'], deepsea: ['#1B5672', '#0E3049'],
  ice: ['#2A4A6B', '#5C86A4'], desert: ['#F0B45E', '#F7D38F'], lava: ['#3A1420', '#7A2A22'], city: ['#F2C98A', '#F8E2B5'], village: ['#9AD3DF', '#D3EDE4'], dark: ['#060A12', '#0A111D'],
};
const GROUND = {
  sky: ['#7DB56C', '#5E9F62'], night: ['#1D3A44', '#152C36'], sea: ['#2E7E8C', '#1D5A73'], deepsea: ['#2B4A52', '#1B3038'], ice: ['#DCEFF2', '#A9D3DE'],
  desert: ['#D99A4E', '#BF7D38'], lava: ['#4A2A2A', '#2C181C'], city: ['#8A8378', '#6E685F'], village: ['#7DA35C', '#5E8A4E'],
};

const World = ({ place, W, H, t, floor }) => {
  const [a, b] = SKY[place];
  const u = Math.min(W, H) / 1080;
  const g = GROUND[place];
  const stars = ['space', 'night', 'ice', 'dark'].includes(place) ? (place === 'dark' ? 18 : 80) : 0;
  const cloud = (i) => {
    const x = ((rnd(`c${i}`) * W * 1.6 + t * (0.6 + i * 0.25)) % (W * 1.6)) - W * 0.3;
    return <Cut key={i} d="M -110 20 Q -120 -34 -62 -36 Q -40 -76 10 -56 Q 60 -70 76 -26 Q 124 -20 112 22 Q 60 40 -110 20 Z" fill={place === 'lava' ? '#5A3036' : CREAM} transform={`translate(${x} ${H * (0.1 + i * 0.085)}) scale(${u * (1 - i * 0.12)})`} />;
  };
  return (
    <g>
      <rect x={-W} y={-H} width={3 * W} height={3 * H} fill={a} />
      <path d={torn(`${place}-sky`, W, H * 0.36, H * 0.012, 2 * H)} fill={b} opacity={0.55} />
      {Array.from({ length: stars }, (_, i) => <circle key={i} cx={rnd(`x${i}`, 0, W)} cy={rnd(`y${i}`, 0, place === 'space' || place === 'dark' ? H : floor)} r={rnd(`r${i}`, 1.6, 4.6) * u} fill="#F3E6BE" opacity={0.35 + 0.5 * Math.abs(Math.sin(t * 0.05 + i))} />)}
      {['sky', 'village', 'city', 'sea', 'lava'].includes(place) ? [0, 1, 2].map(cloud) : null}
      {place === 'deepsea' ? [0, 1, 2].map((i) => <path key={i} d={torn(`deep${i}`, W, H * (0.34 + i * 0.13), H * 0.012, 2 * H)} fill="#0A2338" opacity={0.28} />) : null}
      {place === 'city' ? [0, 1, 2, 3, 4, 5].map((i) => {
        const w = W * 0.2;
        const h = Math.min(W, H) * rnd(`b${i}`, 0.3, 0.62);
        const x = (i - 0.4) * W * 0.18;
        return (
          <g key={i}>
            <Cut d={`M ${x} ${floor + 20} V ${floor - h} H ${x + w * 0.86} V ${floor + 20} Z`} fill={['#D9693A', '#C9A66B', '#7E9A8C', '#B9503F'][i % 4]} />
            {Array.from({ length: 8 }, (_, k) => <rect key={k} x={x + w * (0.12 + (k % 2) * 0.36)} y={floor - h + 34 * u + Math.floor(k / 2) * 74 * u} width={w * 0.24} height={42 * u} fill="#F8E2B5" opacity={floor - h + 80 * u + Math.floor(k / 2) * 74 * u < floor ? 0.9 : 0} />)}
          </g>
        );
      }) : null}
      {place === 'village' ? (
        <>
          <g transform={`translate(${W * 0.84} ${floor + 14}) scale(${u * 2})`}><Cut d="M -60 0 V -90 H 60 V 0 Z" fill={CREAM} /><Cut d="M -82 -86 L 0 -160 L 82 -86 Z" fill="#D9483C" /><path d="M -18 0 V -56 H 18 V 0 Z" fill="#6E4A22" /></g>
          <g transform={`translate(${W * 0.13} ${floor + 10}) scale(${u * 2})`}><path d="M -10 0 V -90 H 10 V 0 Z" fill="#6E4A22" />{[[-34, -110, 44, '#7DB56C'], [34, -115, 44, '#7DB56C'], [0, -155, 52, '#5E9F62']].map(([x, y, r, c], i) => <Cut key={i} d={disc(r)} fill={c} transform={`translate(${x} ${y})`} />)}</g>
        </>
      ) : null}
      {place === 'ice' ? [0.12, 0.5, 0.86].map((x, i) => <Cut key={x} d={`M ${-190 * u} 40 L ${-60 * u} ${-300 * u} L ${10 * u} ${-190 * u} L ${70 * u} ${-250 * u} L ${190 * u} 40 Z`} fill={i % 2 ? '#8FBFD0' : '#BBDDE5'} transform={`translate(${W * x} ${floor})`} />) : null}
      {place === 'lava' ? [0.18, 0.8].map((x, i) => (
        <g key={x} transform={`translate(${W * x} ${floor + 20}) scale(${u * (i ? 1.1 : 1.4)})`}>
          <Cut d="M -210 0 L -66 -330 L 66 -330 L 210 0 Z" fill="#2C181C" />
          <path d={`M -66 -330 L 66 -330 L 40 -210 L 20 -${250 + 20 * Math.sin(t * 0.1)} L 0 -150 L -22 -240 L -40 -200 Z`} fill="#F2703A" />
        </g>
      )) : null}
      {g ? (place === 'sea' ? [0, 1, 2].map((i) => {
        const y = floor + i * H * 0.045;
        const wave = Array.from({ length: 25 }, (_, k) => `${-W + (3 * W * k) / 24} ${y + 13 * u * Math.sin(k * 1.4 + t * (0.07 + i * 0.02))}`).join(' L ');
        return <Cut key={i} d={`M ${wave} L ${2 * W} ${2 * H} L ${-W} ${2 * H} Z`} fill={[g[0], '#256A7F', g[1]][i]} depth={-6} />;
      }) : (
        <>
          <Cut d={torn(`${place}-g`, W, floor, 12 * u, 2 * H)} fill={g[0]} depth={-6} />
          <Cut d={torn(`${place}-h`, W, floor + H * 0.07, 11 * u, 2 * H)} fill={g[1]} depth={-6} />
        </>
      )) : null}
    </g>
  );
};

const Effect = ({ name, W, H, t }) => {
  if (name === 'none') return null;
  const u = Math.min(W, H) / 1080;
  const up = name === 'bubbles' || name === 'embers';
  const speed = { snow: 7, rain: 40, bubbles: 6, embers: 7, dust: 3 }[name] * u;
  return (
    <g>
      {Array.from({ length: name === 'rain' ? 70 : 56 }, (_, i) => {
        const y0 = rnd(`ey${i}`, 0, H) + t * speed * rnd(`ev${i}`, 0.6, 1.3) * (up ? -1 : 1);
        const y = ((y0 % H) + H) % H;
        const x = rnd(`ex${i}`, 0, W) + (name === 'rain' ? 0 : 26 * u * Math.sin(t * 0.05 + i));
        const r = rnd(`er${i}`, 4, 11) * u;
        if (name === 'rain') return <path key={i} d={`M ${x} ${y} l ${-8 * u} ${44 * u}`} stroke="#CFE4F2" strokeWidth={4 * u} opacity={0.6} strokeLinecap="round" />;
        if (name === 'bubbles') return <circle key={i} cx={x} cy={y} r={r * 1.3} fill="none" stroke="#DCEFF2" strokeWidth={3 * u} opacity={0.6} />;
        return <circle key={i} cx={x} cy={y} r={name === 'dust' ? r * 0.8 : r} fill={{ snow: '#F4FBFD', embers: i % 2 ? '#F2A93B' : '#F2703A', dust: '#D9B27A' }[name]} opacity={name === 'dust' ? 0.5 : 0.85} />;
      })}
    </g>
  );
};

/* ---------- a world shot ---------- */

const AT_X = { left: 0.26, center: 0.5, right: 0.74 };
const RADIUS = { small: 0.085, medium: 0.15, large: 0.23, huge: 0.36 };
const HERO_H = { small: 0.17, medium: 0.27, large: 0.38, huge: 0.5 }; // of the frame's height
const HERO_W = { small: 0.34, medium: 0.52, large: 0.78, huge: 0.96 }; // and at most this much of its width

/** Where a moving thing is `p` (0-1) into its shot: dx, dy in shares of the frame, k its scale, r its turn. */
const moved = (move, p, t) => {
  const bob = Math.sin(t * 0.07) * 0.008;
  switch (move) {
    case 'still': return { dx: 0, dy: 0, k: 1, r: 0 };
    case 'rise': return { dx: 0, dy: 0.24 * (1 - ease(p * 1.3)), k: 1, r: 0 };
    case 'fall': return { dx: 0, dy: -0.4 * (1 - clamp01(p * 1.6) ** 2), k: 1, r: 8 * (1 - clamp01(p * 1.6)) };
    case 'near': return { dx: 0, dy: bob, k: 0.55 + 0.55 * ease(p * 1.1), r: 0 };
    case 'cross': return { dx: -0.34 + 0.68 * p, dy: bob, k: 1, r: 0 };
    case 'shake': return { dx: 0.008 * Math.sin(t * 2.1), dy: 0.004 * Math.cos(t * 2.7), k: 1, r: Math.sin(t * 1.7) * 1.2 };
    case 'spin': return { dx: 0, dy: 0, k: 1, r: t * 1.6 };
    default: return { dx: 0, dy: bob, k: 1, r: Math.sin(t * 0.05) * 2 };
  }
};

const Sign = ({ text, W, H, lf, top }) => {
  const p = back((lf - 3) / 9);
  if (!text || p <= 0) return null;
  const fs = fitSize(text, Math.min(W, H) * 0.072, 14, 0.55);
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${p}) rotate(-1.6deg)`, background: GOLD, color: INK, fontFamily: headFont(), fontWeight: 800, fontSize: fs, lineHeight: 1.3, padding: `${fs * 0.14}px ${fs * 0.6}px`, borderRadius: 14, boxShadow: '4px 9px 0 rgba(4,10,20,0.35)', whiteSpace: 'nowrap' }}>{text}</div>
    </div>
  );
};

export const WorldShot = ({ s, W, H, lf, dur, gesture }) => {
  const m = Math.min(W, H);
  const tall = H > W;
  const p = clamp01(lf / Math.max(1, dur));
  const hero = s.hero && s.hero.tree ? s.hero : null;
  const floating = floats(s.place);
  const floor = H * (tall ? 0.6 : 0.72); // where the ground begins
  const feet = H * (tall ? 0.665 : 0.82); // where people and things stand
  const mid = H * (tall ? 0.42 : 0.46);
  const bodies = s.bodies || [];
  const alone = !hero && !s.a;
  // two bodies asked for on the same side spread out
  const xs = bodies.map((b, i) => (bodies.some((o, k) => k !== i && o.at === b.at) ? (bodies.length === 2 ? [0.27, 0.73] : [0.2, 0.5, 0.8])[i] : AT_X[b.at]));
  // the person gives way to the hero: the other side of the frame, and the hero moves off the middle
  let personX = 0.5;
  let heroX = hero ? AT_X[hero.at] : 0.5;
  if (hero && s.a) {
    personX = hero.at === 'left' ? 0.78 : 0.22;
    heroX = hero.at === 'left' ? 0.34 : 0.66;
  } else if (s.a && !tall && floating && bodies.some((b) => b.at === 'center')) personX = 0.78; // a wide frame has room beside the planet, not under it
  else if (hero && HERO_W[hero.size] > 0.7) heroX = 0.5; // too wide to stand on a side
  const zoom = 1 + 0.05 * p;
  const drawHero = () => {
    const [x0, y0, x1, y1] = hero.box || [0, 0, 400, 400];
    const bw = Math.max(1, x1 - x0);
    const bh = Math.max(1, y1 - y0);
    const k = Math.min((H * HERO_H[hero.size] * (tall ? 1 : 1.3)) / bh, (W * Math.min(HERO_W[hero.size], s.a ? 0.62 : 1) * (tall ? 1 : 0.7)) / bw);
    const mv = moved(hero.move, p, lf);
    const lifted = floating || ['near', 'cross', 'fall', 'float', 'spin'].includes(hero.move);
    const cy = lifted ? mid + (bodies.length && !floating ? H * 0.05 : 0) : feet - (bh * k) / 2;
    // whole inside the frame, also when it has come near
    const half = Math.min(W * 0.49, (bw * k * (hero.move === 'near' ? 1.1 : 1) * zoom) / 2 + W * 0.015);
    const cx = hero.move === 'cross' ? W * 0.5 : Math.min(W - half, Math.max(half, W * heroX));
    return <g transform={`translate(${cx + mv.dx * W} ${cy + mv.dy * H}) rotate(${mv.r}) scale(${mv.k * back((lf + 4) / 9)})`}><g transform={`scale(${k}) translate(${-(x0 + x1) / 2} ${-(y0 + y1) / 2})`}>{build(hero.tree, Math.min(6, Math.max(2, (m * 0.005) / k)), 'r')}</g></g>;
  };
  const drawPerson = () => {
    const a = s.a;
    const sc = (H * (tall ? (hero ? 0.34 : bodies.length ? 0.31 : 0.42) : 0.56)) / PERSON_H;
    const drift = floating ? { y: Math.sin(lf * 0.06) * H * 0.012, r: Math.sin(lf * 0.045) * 7 - 5 } : { y: 0, r: 0 };
    // a face in the sky is never covered: with a body above, the person floats lower
    const high = floating ? mid + H * (bodies.length ? (tall ? 0.27 : 0.32) : 0.17) : feet;
    return (
      <g transform={`translate(${W * personX} ${high + drift.y}) rotate(${drift.r} 0 ${-PERSON_H * sc * 0.5}) scale(${sc}) translate(${-PERSON_W / 2} ${-975})`}>
        {floating ? null : <ellipse cx={PERSON_W / 2} cy={975} rx={130 * (isLittle(a.kind) ? heightOf(a.kind) : 1)} ry={16} fill="rgba(4,10,20,0.3)" />}
        <Person kind={a.kind} skin={a.skin} color={a.color} outfit={a.outfit} mood={a.mood} pose={floating && a.pose === 'sit' ? 'stand' : a.pose} hold="" shadow={false} t={lf} seed={1} flip={personX > 0.6} talking={false} gesture={gesture * 0.5} ink={Math.min(8, Math.max(3, (m * 0.005) / sc))} />
      </g>
    );
  };
  return (
    <AbsoluteFill>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <g transform={`translate(${W / 2} ${mid}) scale(${zoom}) translate(${-W / 2} ${-mid})`}>
          <World place={s.place} W={W} H={H} t={lf} floor={floor} />
          {bodies.map((b, i) => {
            const r = m * RADIUS[b.size] * (alone ? 1.12 : b.size === 'huge' ? 0.8 : 1) * (bodies.length > 1 ? 0.86 : 1);
            const y = alone ? mid : Math.max(H * (s.label ? 0.17 : 0.11) + r, H * (tall ? 0.24 : 0.25));
            return <g key={i} transform={`translate(${W * xs[i]} ${y + Math.sin(lf * 0.05 + i * 2) * m * 0.008}) scale(${back((lf + 5) / 9)})`}><Body b={b} r={r} t={lf} p={p} id={`w-${b.name}-${i}`} /></g>;
          })}
          {hero ? drawHero() : null}
          {s.a ? drawPerson() : null}
          <Effect name={isSea(s.place) && s.effect === 'none' ? 'bubbles' : s.effect} W={W} H={H} t={lf} />
        </g>
      </svg>
      <Sign text={s.label} W={W} H={H} lf={lf} top={H * (tall ? 0.115 : 0.07)} />
    </AbsoluteFill>
  );
};

/* ---------- the giant number, the countdown, the question ---------- */

const TONE = {
  cold: ['#1B3654', '#24507A', '#DCEFF2'], hot: ['#8E2A22', '#B8402C', '#FFE08A'], dark: ['#0B1626', '#16294A', CREAM], bright: ['#2E7E8C', '#3C97A4', CREAM], gold: ['#D9693A', '#E68A45', CREAM],
};

/** Rays of paper turning slowly behind the words. */
const Rays = ({ tone, W, H, lf }) => {
  const [a, b] = TONE[tone];
  const R = Math.hypot(W, H);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute' }}>
      <rect width={W} height={H} fill={a} />
      <g transform={`translate(${W / 2} ${H * 0.4}) rotate(${lf * 0.25})`}>
        {Array.from({ length: 14 }, (_, i) => {
          const t = (i * 2 * Math.PI) / 14;
          return <path key={i} d={`M 0 0 L ${Math.cos(t - 0.11) * R} ${Math.sin(t - 0.11) * R} L ${Math.cos(t + 0.11) * R} ${Math.sin(t + 0.11) * R} Z`} fill={b} />;
        })}
      </g>
    </svg>
  );
};

const Center = ({ W, H, gap, children }) => (
  <div style={{ position: 'absolute', left: W * 0.05, right: W * 0.05, top: H * 0.16, height: H * (H > W ? 0.45 : 0.58), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap }}>{children}</div>
);

/** Letters a word shows (Bangla signs sit on their letter and take no width of their own). */
const wide = (text) => Math.max(1, [...String(text).replace(/[ঁ়ু-ৄ্ৢৣ]/g, '')].length);

export const BigShot = ({ s, W, H, lf }) => {
  const m = Math.min(W, H);
  const lines = wide(s.value) > 6 && /\s/.test(s.value) ? s.value.split(/\s+/) : [s.value];
  const size = Math.min(m * 0.36, (H * (H > W ? 0.45 : 0.4)) / lines.length / 1.12, (W * 0.86) / (Math.max(...lines.map(wide)) * 0.66));
  const p = back((lf + 2) / 8);
  const shake = Math.exp(-lf / 5) * m * 0.02 * Math.sin(lf * 2.4);
  const q = back((lf - 8) / 9);
  return (
    <AbsoluteFill>
      <Rays tone={s.tone} W={W} H={H} lf={lf} />
      <Center W={W} H={H} gap={m * 0.05}>
        <div style={{ transform: `translateX(${shake}px) scale(${p * (1 + lf * 0.0006)})`, fontFamily: headFont(), fontWeight: 800, fontSize: size, lineHeight: 1.12, color: TONE[s.tone][2], textAlign: 'center', whiteSpace: 'nowrap', textShadow: `${size * 0.03}px ${size * 0.055}px 0 ${INK}` }}>
          {lines.map((l, i) => <div key={i}>{l}</div>)}
        </div>
        {s.label ? <div style={{ transform: `scale(${q})`, background: INK, color: CREAM, fontFamily: bodyFont(), fontWeight: 700, fontSize: fitSize(s.label, m * 0.058, 18, 0.65), padding: `${m * 0.012}px ${m * 0.045}px`, borderRadius: 99, whiteSpace: 'nowrap' }}>{s.label}</div> : null}
      </Center>
    </AbsoluteFill>
  );
};

const bn = (v) => String(v).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

export const TimerShot = ({ s, W, H, lf, dur }) => {
  const m = Math.min(W, H);
  const p = clamp01((lf - 4) / Math.max(1, dur - 10));
  const left = Math.max(0, Math.ceil(s.seconds * (1 - p) - 1e-6));
  const two = (v) => String(v).padStart(2, '0');
  const digits = s.seconds >= 3600 ? `${Math.floor(left / 3600)}:${two(Math.floor((left % 3600) / 60))}:${two(left % 60)}` : s.seconds >= 60 ? `${Math.floor(left / 60)}:${two(left % 60)}` : String(left);
  const bangla = /[ঀ-৿]/.test(s.label) || !s.label;
  const r = m * (H > W ? 0.33 : 0.2);
  const c = 2 * Math.PI * r;
  const [, , light] = TONE[s.tone];
  const size = r * (digits.length > 5 ? 0.4 : digits.length > 2 ? 0.6 : 1.1);
  return (
    <AbsoluteFill>
      <Rays tone={s.tone} W={W} H={H} lf={lf} />
      <Center W={W} H={H} gap={m * 0.04}>
        <div style={{ position: 'relative', width: r * 2.4, height: r * 2.4, transform: `scale(${back((lf + 3) / 9)})`, flex: 'none' }}>
          <svg width={r * 2.4} height={r * 2.4} viewBox={`${-r * 1.2} ${-r * 1.2} ${r * 2.4} ${r * 2.4}`} style={{ position: 'absolute' }}>
            <Cut d={disc(r * 1.12)} fill={INK} depth={14} />
            <circle r={r} fill="none" stroke="rgba(246,235,211,0.18)" strokeWidth={m * 0.035} />
            <circle r={r} fill="none" stroke={light} strokeWidth={m * 0.035} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * p} transform="rotate(-90)" />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: headFont(), fontWeight: 800, fontSize: size, lineHeight: 1, color: light, paddingTop: size * 0.12, whiteSpace: 'nowrap' }}>{bangla ? bn(digits) : digits}</div>
        </div>
        {s.label ? <div style={{ background: INK, color: CREAM, fontFamily: bodyFont(), fontWeight: 700, fontSize: fitSize(s.label, m * 0.058, 18, 0.65), padding: `${m * 0.012}px ${m * 0.045}px`, borderRadius: 99, whiteSpace: 'nowrap' }}>{s.label}</div> : null}
      </Center>
    </AbsoluteFill>
  );
};

export const AskShot = ({ s, W, H, lf }) => {
  const m = Math.min(W, H);
  const size = m * (wide(s.text) > 22 ? 0.088 : 0.112);
  return (
    <AbsoluteFill>
      <Rays tone={s.tone} W={W} H={H} lf={lf} />
      <Center W={W} H={H} gap={m * 0.075}>
        <div style={{ transform: `scale(${back((lf + 2) / 9)}) rotate(-1.5deg)`, background: CREAM, color: INK, fontFamily: headFont(), fontWeight: 800, fontSize: size, lineHeight: 1.25, textAlign: 'center', padding: `${size * 0.35}px ${size * 0.55}px`, borderRadius: 34, boxShadow: '6px 14px 0 rgba(4,10,20,0.35)', maxWidth: W * 0.88 }}>{s.text}</div>
        <div style={{ display: 'flex', gap: m * 0.035, justifyContent: 'center' }}>
          {s.items.map((t, i) => (
            <div key={i} style={{ transform: `scale(${back((lf - 9 - i * 5) / 9)}) rotate(${[-3, 2, -2][i]}deg) translateY(${Math.sin(lf * 0.09 + i * 1.7) * m * 0.006}px)`, background: ['#F7C948', '#7DB56C', '#4FA3C7'][i], color: INK, fontFamily: headFont(), fontWeight: 800, fontSize: fitSize(t, m * 0.075, 6, 0.5), minWidth: m * 0.24, textAlign: 'center', padding: `${m * 0.04}px ${m * 0.028}px`, borderRadius: 26, boxShadow: '4px 10px 0 rgba(4,10,20,0.35)', whiteSpace: 'nowrap' }}>{t}</div>
          ))}
        </div>
      </Center>
    </AbsoluteFill>
  );
};

/** The small sign on the first picture: this is imagined. Drawn over the scene (src/remotion/Visuals.jsx), so a bespoke scene has it too. */
export const PremiseNote = ({ text }) => {
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const m = Math.min(W, H);
  const p = back((f + 6) / 9);
  return (
    <div style={{ position: 'absolute', top: H * (H > W ? 0.058 : 0.02), left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${p})`, background: INK, border: `3px solid ${CREAM}`, color: CREAM, fontFamily: bodyFont(), fontWeight: 700, fontSize: m * 0.04, lineHeight: 1.3, padding: `${m * 0.008}px ${m * 0.035}px`, borderRadius: 99 }}>{text}</div>
    </div>
  );
};
