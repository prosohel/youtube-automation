import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { bodyFont, headFont, theme } from '../shared';
import { lineFrames, wordStarts } from '../timeline';
import { frameBox, heightOf, isLittle, PERSON_H, PERSON_W, Person } from './People';
import { BACK, PersonSide } from './LieSide';
import { Items } from './Assets';
import { Objects } from './Objects';
import { Place } from './Places';
import { lined, lineLook, LINE_INK } from './Line';
import { CountShot, FigureShot, PartsShot, SumShot } from './MathShots';
import { AskShot, BigShot, TimerShot, WorldShot } from './WhatIfShots';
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
    const hold = i > 0 && shots[i - 1].kind === 'big' ? 24 : 12; // at least 12 frames per shot; a giant word ("না!") needs time to land
    out.push(i === 0 ? 0 : Math.max(prev + hold, word));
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

/** The y (share of the frame) a head must stay under on a tall frame, so the bubble (up to two lines) never covers a face. */
const BUBBLE_FLOOR = 0.185;

const Bubble = ({ text, side, W, H, lf, from = 0, to = Infinity }) => {
  const p = Math.min(clamp01((lf - from - 3) / 6), clamp01((to - lf) / 6)); // up while the line is spoken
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
 * A person asleep: lying on the back in bed under a printed kantha blanket, head on the pillow, in a night room. Replaces the
 * standing person whenever the mood is sleep (a standing sleeper reads as a mistake).
 */
const SleepWorld = ({ p, W, H, lf, night = true, seed = 1 }) => {
  const w = Math.min(W * 0.76, H * 1.05);
  const floor = H * 0.8;
  const z = H > W ? 1.25 : 1.1;
  return (
    <g transform={`translate(${W / 2} ${H * 0.44}) scale(${z}) translate(${-W / 2} ${w * 0.24 - floor})`}>
      <Place name="bedroom" W={W} H={H} night={night} t={lf} bed={false} />
      <g transform={`translate(${W / 2} ${floor})`}>
        <Lying p={{ ...p, mood: 'sleep' }} place="bedroom" w={w} lf={lf} seed={seed} ink={inkFor(W, (w / PERSON_H) * z)} />
      </g>
      {night ? <rect x={-W} y={-H} width={W * 3} height={H * 3} fill="rgba(10,14,40,0.25)" /> : null}
    </g>
  );
};

const BEDS = ['bedroom', 'hospital', 'home']; // src/dramaVisuals.js keeps the same list

// The bed under and the blanket over a person lying in it (`lined`: a line-art theme recolours them like everything else).
const BedFrame = lined(({ w, top, ward }) => {
  const metal = ward ? '#8b9499' : '#7a5233';
  return (
    <g>
      {[-0.47, 0.44].map((k) => <rect key={k} x={k * w} y={top} width={w * 0.03} height={-top} fill={metal} />)}
      <rect x={-w * 0.52} y={top - w * 0.24} width={w * 0.035} height={w * 0.34} rx={8} fill={metal} />
      <rect x={w * 0.49} y={top - w * 0.1} width={w * 0.035} height={w * 0.2} rx={8} fill={metal} />
      <rect x={-w * 0.5} y={top} width={w} height={w * 0.08} rx={14} fill={ward ? '#ffffff' : '#f3ead8'} stroke={metal} strokeWidth={4} />
      <rect x={-w * 0.49} y={top - w * 0.07} width={w * 0.27} height={w * 0.09} rx={w * 0.035} fill="#ffffff" stroke="#c9d6d4" strokeWidth={4} />
    </g>
  );
});
const Blanket = lined(({ w, top, ward, line }) => (
  <g>
    <path d={`M ${-w * 0.17} ${top + 6} L ${-w * 0.17} ${top - w * 0.12} Q ${-w * 0.16} ${top - w * 0.15} ${-w * 0.1} ${top - w * 0.148} L ${w * 0.08} ${top - w * 0.13} Q ${w * 0.3} ${top - w * 0.09} ${w * 0.39} ${top - w * 0.125} Q ${w * 0.46} ${top - w * 0.15} ${w * 0.475} ${top - w * 0.08} L ${w * 0.485} ${top + 6} Z`} fill={ward ? '#8fc3dc' : '#b8324a'} stroke="#5a3524" strokeWidth={line} strokeLinejoin="round" />
    <path d={`M ${-w * 0.125} ${top + 4} L ${-w * 0.125} ${top - w * 0.144}`} stroke={ward ? '#ffffff' : '#f6e2b3'} strokeWidth={w * 0.03} />
    {ward ? null : [0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={w * (-0.05 + i * 0.09)} cy={top - w * 0.045} r={w * 0.016} fill="#f3c74e" />)}
  </g>
));

/**
 * A person lying on their back, seen from the side: the face to the sky, the back on the ground, head on the viewer's left, `w` long, on a surface at y = 0 (the floor; x = 0 is the middle):
 * in a bed under a blanket at home or in a ward, on the bare ground anywhere else.
 */
const Lying = ({ p, place, w, lf, seed, ink, talking = false }) => {
  const s = w / PERSON_H;
  const bed = BEDS.includes(place);
  const ward = place === 'hospital';
  const top = bed ? -w * 0.24 : 0; // where the body rests
  const breathe = Math.sin(lf / 12) * 2;
  return (
    <g>
      {bed ? <BedFrame w={w} top={top} ward={ward} />
        : <ellipse cx={0} cy={4} rx={w * 0.5} ry={w * 0.035} fill="rgba(0,0,0,0.18)" />}
      {p.kind === 'baby' ? (
        <g transform={`translate(${-w * 0.53} ${top + 92 * s - (bed ? w * 0.02 : 0)}) scale(${s}) rotate(-90)`}>
          <Person kind={p.kind} skin={p.skin} color={p.color} outfit={p.outfit} mood={p.mood} pose="lie" t={lf} seed={seed} ink={ink * 1.1} grown />
        </g>
      ) : (
        <g transform={`translate(${-w * 0.53} ${top + BACK * s}) scale(${s}) rotate(-90)`}>
          <PersonSide kind={p.kind} skin={p.skin} color={p.color} outfit={p.outfit} mood={p.mood} talking={talking} t={lf} seed={seed} ink={ink * 1.1} pillow={bed} />
        </g>
      )}
      {bed ? (
        <g transform={`translate(0 ${breathe})`}>
          <Blanket w={w} top={top} ward={ward} line={ink * s} />
        </g>
      ) : null}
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
const PeopleShot = ({ s, W, H, lf, dur, talking, gesture, spoken }) => {
  const sc = personScale(W, H);
  const two = s.kind === 'two';
  const people = two ? [s.a, s.b] : [s.a];
  // two people stand apart, facing each other; one stands in the middle
  const hug = two && (s.a.pose === 'hug' || s.b.pose === 'hug');
  const hands = two && s.a.pose === 'holdhand' && s.b.pose === 'holdhand'; // near enough for the two hands to meet
  const lyingAt = people.findIndex((p) => p.pose === 'lie');
  const gap = two ? Math.min(W * 0.52, PERSON_W * sc * (hug ? 0.6 : hands ? 0.86 : 1.05)) : 0;
  // someone who runs or walks alone really crosses the frame
  const cross = two ? 0 : { run: 0.3, walk: 0.1 }[s.a.pose] || 0;
  const move = cross * W * (2 * clamp01(lf / Math.max(1, dur)) - 1);
  // someone lying takes the width of the frame; the other one stands or sits behind them
  const xs = two ? (lyingAt >= 0 ? [W * 0.56, W * 0.56] : [W / 2 - gap / 2, W / 2 + gap / 2]) : [W / 2 + move];
  // scenery is laid out around where they stand on average: it must not follow someone who crosses the frame
  const avoid = [Math.min(...xs) - move - PERSON_W * sc * 0.45, Math.max(...xs) - move + PERSON_W * sc * 0.45];
  const box = two ? [-20, 40, 440, 600] : frameBox(s.frame, s.a.kind, s.a.pose);
  const push = clamp01(lf / Math.max(1, dur));
  const tall = Math.max(...people.map((p) => heightOf(p.kind)));
  const low = (two && tall < 0.7) || (people.some((p) => p.kind === 'baby') && (two || s.frame === 'full'));
  // on a tall frame an adult who speaks stays lower, clear of the speech bubble
  const floor = !low ? 0 : H > W ? (s.say && tall > 0.7 ? 0.76 : 0.66) : 0.84;
  const cam = camera({ W, H, px: W / 2, s: sc, tall, floor, box: two ? [box[0] - gap / sc / 2, box[1], box[2] + gap / sc, box[3]] : box, push });
  const portrait = H > W;
  if (lyingAt >= 0) {
    // everyone in view: the one lying down above the captions, with room for a standing person over them
    cam.zoom = (two ? (portrait ? 0.76 : 0.9) : portrait ? 1.02 : 1) * (1 + 0.05 * push);
    cam.fx = W / 2;
    cam.fy = cam.top + 975 * sc - (H * (two ? (portrait ? 0.655 : 0.84) : portrait ? 0.6 : 0.78) - cam.ty) / cam.zoom;
  }
  if (portrait && s.say && lyingAt < 0) {
    // the face stays under the bubble (and under the name tag, when there is one)
    const headTop = (p) => cam.top + (isLittle(p.kind) ? PERSON_H - (p.kind === 'baby' ? 1130 : 1030) * heightOf(p.kind) : (p.pose === 'sit' ? 70 + 170 : 70)) * sc;
    const y = cam.ty + (Math.min(...people.map(headTop)) - cam.fy) * cam.zoom;
    const want = H * (BUBBLE_FLOOR + (s.tag ? 0.045 : 0));
    if (y < want) cam.fy -= (want - y) / cam.zoom;
  }
  const objects = { objects: s.objects, W, H, s: sc, cam, two, say: Boolean(s.say), lf, ink: inkFor(W, sc * cam.zoom) };
  const speaker = s.say ? (two ? (s.sayBy === 'b' ? 1 : 0) : 0) : -1;
  if (!two && s.a.mood === 'sleep' && s.a.pose !== 'lie') {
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
          <Place name={s.place} W={W} H={H} night={s.night} t={lf} bed={lyingAt < 0} />
          <Items items={s.items} W={W} H={H} feet={cam.top + PERSON_H * sc} floorY={H * 0.74} cam={cam} personH={PERSON_H * sc} avoid={avoid} />
          <Objects {...objects} />
          {people.map((p, i) => i === lyingAt ? null : (
            <g key={i} transform={`translate(${xs[i] - (PERSON_W * sc) / 2} ${cam.top}) scale(${sc})`}>
              <Person kind={p.kind} skin={p.skin} color={p.color} outfit={p.outfit} mood={p.mood} pose={p.pose} hold={(i === 0 ? s.hold : s.withHold) || ''} t={lf} seed={i + 1} flip={two && i === 1} talking={talking && i === speaker} gesture={i === speaker ? gesture : 0} ink={inkFor(W, sc * cam.zoom)} />
            </g>
          ))}
          {lyingAt >= 0 ? (
            <g transform={`translate(${W / 2} ${cam.top + 975 * sc})`}>
              <Lying p={people[lyingAt]} place={s.place} w={Math.min(W * 0.86, PERSON_H * sc * 0.95) * heightOf(people[lyingAt].kind)} lf={lf} seed={lyingAt + 1} talking={talking && lyingAt === speaker} ink={inkFor(W, sc * cam.zoom)} />
            </g>
          ) : null}
          <Items items={s.items} front W={W} H={H} feet={cam.top + PERSON_H * sc} floorY={H * 0.74} cam={cam} personH={PERSON_H * sc} avoid={avoid} />
          <Objects {...objects} front />
          {s.tag ? people.map((p, i) => (W > H && i === speaker) || i === lyingAt ? null /* the bubble is there */ : <HeadTag key={`t${i}`} name={p.name} x={xs[i]} y={cam.top + (isLittle(p.kind) ? PERSON_H - (p.kind === 'baby' ? 1130 : 1030) * heightOf(p.kind) : 40) * sc} zoom={cam.zoom} H={H} lf={lf} />) : null}
        </g>
      </svg>
      {s.say ? <Bubble text={s.say} side={two ? (speaker === 1 ? 'right' : 'left') : 'center'} W={W} H={H} lf={lf} {...(spoken || {})} /> : null}
    </AbsoluteFill>
  );
};

/** Two rooms at the same moment: top and bottom on a tall frame, side by side on a wide one. */
const SplitShot = ({ s, W, H, lf }) => {
  const portrait = H > W;
  const pw = portrait ? W : W / 2;
  const ph = portrait ? H / 2 : H;
  const lift = portrait ? H * 0.12 : 0; // the captions cross the lower room: raise its picture so they lie on the chest, not the face
  const panel = (p, label, k, hold) => {
    const sc = personScale(pw, ph) * 0.95;
    const cam = camera({ W: pw, H: ph, px: pw / 2, s: sc, tall: heightOf(p.kind), box: frameBox('mid', p.kind), push: clamp01(lf / 90) });
    return (
      <div key={k} style={{ position: 'relative', width: pw, height: ph, overflow: 'hidden' }}>
        <svg width={pw} height={ph} viewBox={`0 ${k ? lift : 0} ${pw} ${ph}`}>
          {p.mood === 'sleep' ? <SleepWorld p={p} W={pw} H={ph} lf={lf} night={s.night} seed={k + 4} /> : (
          <g transform={`translate(${cam.tx} ${cam.ty}) scale(${cam.zoom}) translate(${-cam.fx} ${-cam.fy})`}>
            <Place name="study" W={pw} H={ph} night={s.night} t={lf} />
            <g transform={`translate(${pw / 2 - (PERSON_W * sc) / 2} ${cam.top}) scale(${sc})`}>
              <Person kind={p.kind} skin={p.skin} color={p.color} outfit={p.outfit} mood={p.mood} pose={p.pose} hold={hold || ''} t={lf} seed={k + 4} />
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
      {panel(s.a, s.labelA, 0, s.hold)}
      <div style={{ position: 'absolute', background: '#ffffff', ...(portrait ? { left: 0, right: 0, top: H / 2 - 3, height: 6 } : { top: 0, bottom: 0, left: W / 2 - 3, width: 6 }) }} />
      {panel(s.b, s.labelB, 1, s.withHold)}
    </AbsoluteFill>
  );
};

const Shot = ({ s, W, H, lf, dur, talking, gesture, spoken }) => {
  switch (s.kind) {
    case 'person':
    case 'two':
      return <PeopleShot s={s} W={W} H={H} lf={lf} dur={dur} talking={talking} gesture={gesture} spoken={spoken} />;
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
    case 'world':
      return <WorldShot s={s} W={W} H={H} lf={lf} dur={dur} gesture={gesture} />;
    case 'big':
      return <BigShot s={s} W={W} H={H} lf={lf} />;
    case 'timer':
      return <TimerShot s={s} W={W} H={H} lf={lf} dur={dur} />;
    case 'ask':
      return <AskShot s={s} W={W} H={H} lf={lf} />;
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
  let talking = f < voiceFrames - 3;
  let gesture = clamp01((voiceFrames - 3 - f) / 12); // the hands settle as the voice ends
  // A character talks, and their bubble is up, while their own quoted words are read, not while the narrator speaks.
  let spoken = null;
  if (shots[i].say) {
    const line = lineFrames({ narration, say: shots[i].say, starts: wordStarts(narration, voiceFrames, wordFrames), first: shots[i].at, last: i + 1 < shots.length ? shots[i + 1].at - 1 : Infinity, end: voiceFrames });
    if (line && line.length) {
      const [from, to] = line;
      talking = talking && f >= from - 1 && f < to - 2;
      gesture *= clamp01((f - from) / 8) * clamp01((to - 2 - f) / 12);
      // up a moment before the first word; it stays to the end of the shot unless the narrator goes on for a while
      spoken = { from: Math.max(0, from - start - 8), to: end - to > 30 ? to - start + 18 : Infinity };
    } else if (line) {
      talking = false;
      gesture = 0;
    }
  }
  // a cut lands with a tiny punch-in, the way edited Shorts do
  const punch = interpolate(lf, [0, 5], [1.04, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: lineLook() ? theme().bg[0] : '#111', transform: `scale(${punch})` }}>
      <Shot s={shots[i]} W={W} H={H} lf={lf} dur={end - start} talking={talking} gesture={gesture} spoken={spoken} />
    </AbsoluteFill>
  );
};
