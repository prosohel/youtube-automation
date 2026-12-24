import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { bodyFont, headFont, theme } from '../shared';
import { wordStarts } from '../timeline';
import { frameBox, heightOf, isLittle, PERSON_H, PERSON_W, Person } from './People';
import { Items } from './Assets';
import { Objects } from './Objects';
import { Place } from './Places';
import { lineLook, LINE_INK } from './Line';
import { CountShot, FigureShot, PartsShot, SumShot } from './MathShots';
import { CallScreen, CalendarScreen, ChatScreen, ClockScreen, IncomingScreen, NotebookScreen, ResultsScreen, ScoreScreen, TextScreen } from './Screens';

/*
 * A drama scene: its shots, each cutting in on a word of the narration (src/dramaVisuals.js sets `at`, the word
 * index). Cuts use the same word timing as the subtitles (wordStarts), so the picture and the words never disagree.
 * People shots are a small world (a place and the cast) seen through a camera that crops close / mid / full and
 * pushes in slowly; screens fill the frame. Hard cuts only.
 */

export const DRAMA_RENDERED = ['drama'];

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Start frame of every shot inside the scene (shot 0 at 0; later ones a frame before their word). */
export function shotStarts(shots, narration, voiceFrames, wordFrames) {
  const starts = wordStarts(narration, voiceFrames, wordFrames);
  const out = [];
  shots.forEach((s, i) => {
    const word = i === 0 ? 0 : Math.round(starts[Math.min(s.at, starts.length - 1)] ?? 0) - 1;
    const prev = i === 0 ? -Infinity : out[i - 1];
    out.push(i === 0 ? 0 : Math.max(prev + 12, word)); // at least 12 frames per shot
  });
  return out;
}

/* ---------- the people's world ---------- */

/** The outline's width in person units that comes out the same ~0.75% of the frame's width at any crop (and zoom). */
const inkFor = (W, scale) => (lineLook() ? 1.15 : 1) * Math.min(6, Math.max(2.2, (W * 0.0075) / scale));

/** Scale of a person in the world: a standing person is 62% of the frame's height (a wide frame: 80%). */
const personScale = (W, H) => ((H > W ? 0.62 : 0.8) * H) / PERSON_H;

/**
 * The camera over the world: zoom so `box` (in person units, around the person placed at `px`) fills the frame,
 * centred a little above the middle (the subtitles sit lower down), pushing in by 5% over the shot.
 */
function camera({ W, H, px, s, box, push, tall = 1, floor = 0 }) {
  const [bx, by, bw, bh] = box;
  const top = H * (H > W ? 0.86 : 0.92) - PERSON_H * s; // the person's box top in the world
  // a wide frame already shows the person big (80% of its height): it only leans in a little
  const fit = Math.max(1, Math.min((W * 0.96) / (bw * s), (H * 0.9) / (bh * s)));
  // (a small child may be leaned in on more: `tall` is the height of the tallest one in the shot)
  let zoom = (H > W ? fit : Math.min(fit, Math.min(3, 1.3 / tall))) * (1 + 0.05 * push);
  const fx = px + (bx + bw / 2 - PERSON_W / 2) * s;
  const ty = H * (H > W ? 0.4 : 0.48);
  let fy = top + (by + bh / 2) * s;
  if (floor) {
    // a baby on the floor, or only small children: everyone from head to feet, with the feet at `floor` of the frame, above the captions
    zoom = Math.max(1, Math.min((W * 0.92) / (bw * s), (H * (H > W ? 0.4 : 0.6)) / (1000 * tall * s), 2.2)) * (1 + 0.05 * push);
    fy = top + 975 * s - (H * floor - ty) / zoom;
  }
  return { zoom, fx, fy, top, tx: W / 2, ty };
}

const Bubble = ({ text, side, W, H, lf }) => {
  const p = clamp01((lf - 3) / 6);
  if (p <= 0) return null;
  const portrait = H > W;
  const fs = Math.min(W, H) * (portrait ? 0.05 : 0.045);
  return (
    <div style={{ position: 'absolute', top: portrait ? H * 0.055 : H * 0.05, left: 0, right: 0, display: 'flex', justifyContent: side === 'right' ? 'flex-end' : side === 'left' ? 'flex-start' : 'center', padding: `0 ${W * 0.07}px` }}>
      <div style={{ position: 'relative', maxWidth: portrait ? W * 0.78 : W * 0.45, background: '#ffffff', color: '#1d1b24', borderRadius: fs * 0.8, padding: `${fs * 0.5}px ${fs * 0.85}px`, fontFamily: headFont(), fontSize: fs, lineHeight: 1.35, ...(lineLook() ? { border: `${fs * 0.09}px solid ${LINE_INK}` } : { boxShadow: '0 10px 30px rgba(0,0,0,0.3)' }), transform: `scale(${0.7 + 0.3 * p})`, opacity: p, transformOrigin: side === 'right' ? '80% 100%' : '20% 100%' }}>
        {text}
        <div style={{ position: 'absolute', bottom: -fs * 0.55, [side === 'right' ? 'right' : 'left']: fs * 1.4, width: 0, height: 0, borderLeft: `${fs * 0.45}px solid transparent`, borderRight: `${fs * 0.45}px solid transparent`, borderTop: `${fs * 0.6}px solid ${lineLook() ? LINE_INK : '#ffffff'}` }} />
      </div>
    </div>
  );
};

const NameTag = ({ name, W, H, lf }) => {
  const p = clamp01((lf - 4) / 6);
  if (!name || p <= 0) return null;
  const fs = Math.min(W, H) * 0.045;
  return (
    <div style={{ position: 'absolute', top: H > W ? H * 0.2 : H * 0.12, left: W * 0.08, fontFamily: headFont(), fontSize: fs, color: '#ffffff', background: lineLook() ? LINE_INK : '#1f5c46', padding: `${fs * 0.25}px ${fs * 0.8}px`, borderRadius: 10, boxShadow: '0 6px 16px rgba(0,0,0,0.3)', opacity: p, transform: `translateX(${(1 - p) * -40}px)` }}>
      {name}
    </div>
  );
};

/**
 * A person asleep: lying in bed under a printed kantha blanket, head on the pillow, in a night room. Replaces the
 * standing person whenever the mood is sleep (a standing sleeper reads as a mistake).
 */
const SleepWorld = ({ p, W, H, lf, night = true, seed = 1 }) => {
  const sl = (W * 0.78) / PERSON_H;
  const yb = H * 0.56; // bed top
  const tx = W * 0.1;
  const ty = yb + 30 + 100 * sl;
  const z = H > W ? 1.25 : 1.1;
  const breathe = Math.sin(lf / 12) * 3;
  return (
    <g transform={`translate(${W / 2} ${H * 0.44}) scale(${z}) translate(${-W / 2} ${-yb})`}>
      <Place name="bedroom" W={W} H={H} night={night} t={lf} />
      <rect x={W * 0.04} y={yb - H * 0.16} width={W * 0.06} height={H * 0.3} rx={10} fill="#7a5233" />
      <rect x={W * 0.06} y={yb} width={W * 0.9} height={H * 0.14} rx={12} fill="#9a6a43" />
      <rect x={W * 0.06} y={yb - 20} width={W * 0.9} height={50} rx={16} fill="#f3ead8" />
      <ellipse cx={tx + 150 * sl} cy={ty - 210 * sl} rx={150 * sl} ry={70 * sl} fill="#ffffff" />
      <g transform={`translate(${tx} ${ty}) scale(${sl}) rotate(-90)`}>
        <Person kind={p.kind} skin={p.skin} color={p.color} outfit={p.outfit} mood="sleep" pose="stand" t={lf} seed={seed} grown />
      </g>
      <g transform={`translate(0 ${breathe})`}>
        <rect x={tx + 300 * sl} y={ty - 330 * sl} width={W * 0.96 - tx - 300 * sl} height={330 * sl + 40} rx={30} fill="#b8324a" />
        {Array.from({ length: 7 }).map((_, i) => <circle key={i} cx={tx + 360 * sl + i * W * 0.085} cy={ty - 170 * sl} r={W * 0.018} fill="#f3c74e" />)}
        <path d={`M ${tx + 310 * sl} ${ty - 250 * sl} L ${W * 0.95} ${ty - 250 * sl}`} stroke="#f6e2b3" strokeWidth={6} strokeDasharray="14 10" />
      </g>
      {night ? <rect x={-W} y={-H} width={W * 3} height={H * 3} fill="rgba(10,14,40,0.25)" /> : null}
    </g>
  );
};

/** A person's name over their head, drawn in the world so it stays with them through the camera's zoom. */
const HeadTag = ({ name, x, y, zoom, H, lf }) => {
  const p = clamp01((lf - 4) / 6);
  if (!name || p <= 0) return null;
  const fs = (H * 0.026) / zoom;
  const w = fs * (0.62 * [...name].length + 1.6);
  return (
    <g opacity={p} transform={`translate(${x} ${y - (1 - p) * fs})`}>
      <rect x={-w / 2} y={-fs * 1.25} width={w} height={fs * 1.6} rx={fs * 0.35} fill={lineLook() ? LINE_INK : '#1f5c46'} />
      <text x={0} y={0} textAnchor="middle" fontFamily={headFont()} fontSize={fs} fill="#ffffff">{name}</text>
    </g>
  );
};

/** One person, or two facing each other, in a place. */
const PeopleShot = ({ s, W, H, lf, dur, talking, gesture }) => {
  const sc = personScale(W, H);
  const two = s.kind === 'two';
  const people = two ? [s.a, s.b] : [s.a];
  // two people stand apart, facing each other; one stands in the middle
  const hug = two && (s.a.pose === 'hug' || s.b.pose === 'hug');
  const gap = two ? Math.min(W * 0.52, PERSON_W * sc * (hug ? 0.6 : 1.05)) : 0;
  const xs = two ? [W / 2 - gap / 2, W / 2 + gap / 2] : [W / 2];
  const box = two ? [-20, 40, 440, 600] : frameBox(s.frame, s.a.kind);
  const push = clamp01(lf / Math.max(1, dur));
  const tall = Math.max(...people.map((p) => heightOf(p.kind)));
  const low = (two && tall < 0.7) || (people.some((p) => p.kind === 'baby') && (two || s.frame === 'full'));
  // on a tall frame an adult who speaks stays lower, clear of the speech bubble
  const floor = !low ? 0 : H > W ? (s.say && tall > 0.7 ? 0.76 : 0.66) : 0.84;
  const cam = camera({ W, H, px: W / 2, s: sc, tall, floor, box: two ? [box[0] - gap / sc / 2, box[1], box[2] + gap / sc, box[3]] : box, push });
  const objects = { objects: s.objects, W, H, s: sc, cam, two, say: Boolean(s.say), lf, ink: inkFor(W, sc * cam.zoom) };
  const speaker = s.say ? (two ? (s.sayBy === 'b' ? 1 : 0) : 0) : -1;
  if (!two && s.a.mood === 'sleep') {
    return (
      <AbsoluteFill>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <SleepWorld p={s.a} W={W} H={H} lf={lf} night={s.night !== false} />
        </svg>
        {s.tag ? <NameTag name={s.a.name} W={W} H={H} lf={lf} /> : null}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <g transform={`translate(${cam.tx} ${cam.ty}) scale(${cam.zoom}) translate(${-cam.fx} ${-cam.fy})`}>
          <Place name={s.place} W={W} H={H} night={s.night} t={lf} />
          <Items items={s.items} W={W} H={H} feet={cam.top + PERSON_H * sc} floorY={H * 0.74} cam={cam} personH={PERSON_H * sc} avoid={[Math.min(...xs) - PERSON_W * sc * 0.45, Math.max(...xs) + PERSON_W * sc * 0.45]} />
          <Objects {...objects} />
          {people.map((p, i) => (
            <g key={i} transform={`translate(${xs[i] - (PERSON_W * sc) / 2} ${cam.top}) scale(${sc})`}>
              <Person kind={p.kind} skin={p.skin} color={p.color} outfit={p.outfit} mood={p.mood} pose={p.pose} hold={i === 0 ? s.hold : ''} t={lf} seed={i + 1} flip={two && i === 1} talking={talking && i === speaker} gesture={i === speaker ? gesture : 0} ink={inkFor(W, sc * cam.zoom)} />
            </g>
          ))}
          <Items items={s.items} front W={W} H={H} feet={cam.top + PERSON_H * sc} floorY={H * 0.74} cam={cam} personH={PERSON_H * sc} avoid={[Math.min(...xs) - PERSON_W * sc * 0.45, Math.max(...xs) + PERSON_W * sc * 0.45]} />
          <Objects {...objects} front />
          {s.tag ? people.map((p, i) => W > H && i === speaker ? null /* the bubble is there */ : <HeadTag key={`t${i}`} name={p.name} x={xs[i]} y={cam.top + (isLittle(p.kind) ? PERSON_H - (p.kind === 'baby' ? 1130 : 1030) * heightOf(p.kind) : 40) * sc} zoom={cam.zoom} H={H} lf={lf} />) : null}
        </g>
      </svg>
      {s.say ? <Bubble text={s.say} side={two ? (speaker === 1 ? 'right' : 'left') : 'center'} W={W} H={H} lf={lf} /> : null}
    </AbsoluteFill>
  );
};

/** Two rooms at the same moment: top and bottom on a tall frame, side by side on a wide one. */
const SplitShot = ({ s, W, H, lf }) => {
  const portrait = H > W;
  const pw = portrait ? W : W / 2;
  const ph = portrait ? H / 2 : H;
  const panel = (p, label, k) => {
    const sc = personScale(pw, ph) * 0.95;
    const cam = camera({ W: pw, H: ph, px: pw / 2, s: sc, tall: heightOf(p.kind), box: frameBox('mid', p.kind), push: clamp01(lf / 90) });
    return (
      <div key={k} style={{ position: 'relative', width: pw, height: ph, overflow: 'hidden' }}>
        <svg width={pw} height={ph} viewBox={`0 0 ${pw} ${ph}`}>
          {p.mood === 'sleep' ? <SleepWorld p={p} W={pw} H={ph} lf={lf} night={s.night} seed={k + 4} /> : (
          <g transform={`translate(${cam.tx} ${cam.ty}) scale(${cam.zoom}) translate(${-cam.fx} ${-cam.fy})`}>
            <Place name="study" W={pw} H={ph} night={s.night} t={lf} />
            <g transform={`translate(${pw / 2 - (PERSON_W * sc) / 2} ${cam.top}) scale(${sc})`}>
              <Person kind={p.kind} skin={p.skin} color={p.color} outfit={p.outfit} mood={p.mood} pose={p.pose} t={lf} seed={k + 4} />
            </g>
          </g>
          )}
        </svg>
        {label ? (
          <div style={{ position: 'absolute', left: 24, bottom: portrait ? 24 : 120, fontFamily: bodyFont(), fontSize: Math.min(pw, ph) * 0.07, color: '#ffffff', background: 'rgba(0,0,0,0.6)', padding: '6px 18px', borderRadius: 8 }}>{label}</div>
        ) : null}
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ flexDirection: portrait ? 'column' : 'row', background: '#111' }}>
      {panel(s.a, s.labelA, 0)}
      <div style={{ position: 'absolute', background: '#ffffff', ...(portrait ? { left: 0, right: 0, top: H / 2 - 3, height: 6 } : { top: 0, bottom: 0, left: W / 2 - 3, width: 6 }) }} />
      {panel(s.b, s.labelB, 1)}
    </AbsoluteFill>
  );
};

const Shot = ({ s, W, H, lf, dur, talking, gesture }) => {
  switch (s.kind) {
    case 'person':
    case 'two':
      return <PeopleShot s={s} W={W} H={H} lf={lf} dur={dur} talking={talking} gesture={gesture} />;
    case 'split':
      return <SplitShot s={s} W={W} H={H} lf={lf} />;
    case 'chat':
      return <ChatScreen s={s} W={W} H={H} lf={lf} dur={dur} />;
    case 'call':
      return <CallScreen s={s} W={W} H={H} lf={lf} />;
    case 'incoming':
      return <IncomingScreen s={s} W={W} H={H} lf={lf} />;
    case 'results':
      return <ResultsScreen s={s} W={W} H={H} lf={lf} dur={dur} />;
    case 'calendar':
      return <CalendarScreen s={s} W={W} H={H} lf={lf} dur={dur} />;
    case 'score':
      return <ScoreScreen s={s} W={W} H={H} lf={lf} dur={dur} />;
    case 'notebook':
      return <NotebookScreen s={s} W={W} H={H} lf={lf} dur={dur} />;
    case 'clock':
      return <ClockScreen s={s} W={W} H={H} lf={lf} />;
    case 'sum':
      return <SumShot s={s} W={W} H={H} lf={lf} dur={dur} talking={talking} gesture={gesture} />;
    case 'count':
      return <CountShot s={s} W={W} H={H} lf={lf} dur={dur} talking={talking} gesture={gesture} />;
    case 'parts':
      return <PartsShot s={s} W={W} H={H} lf={lf} dur={dur} talking={talking} gesture={gesture} />;
    case 'figure':
      return <FigureShot s={s} W={W} H={H} lf={lf} dur={dur} talking={talking} gesture={gesture} />;
    case 'text':
      return <TextScreen s={s} W={W} H={H} lf={lf} />;
    default:
      return null;
  }
};

/** The scene: the shot on screen now, by its start frame. */
export const DramaVisual = ({ visual, voiceFrames, frames, narration, wordFrames }) => {
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const shots = (visual && visual.shots) || [];
  if (!shots.length) return null;
  const starts = shotStarts(shots, narration, voiceFrames, wordFrames);
  let i = 0;
  for (let k = 0; k < shots.length; k++) if (f >= starts[k]) i = k;
  const start = starts[i];
  const end = i + 1 < shots.length ? starts[i + 1] : Math.max(start + 12, frames + 15);
  const lf = f - start;
  const talking = f < voiceFrames - 3;
  const gesture = clamp01((voiceFrames - 3 - f) / 12); // the hands settle as the voice ends
  // a cut lands with a tiny punch-in, the way edited Shorts do
  const punch = interpolate(lf, [0, 5], [1.04, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: lineLook() ? theme().bg[0] : '#111', transform: `scale(${punch})` }}>
      <Shot s={shots[i]} W={W} H={H} lf={lf} dur={end - start} talking={talking} gesture={gesture} />
    </AbsoluteFill>
  );
};
