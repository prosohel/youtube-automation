import React from 'react';
import { AbsoluteFill, continueRender, delayRender } from 'remotion';
import { accentFor, bodyFont, headFont, theme, themeFontsReady } from '../shared';
import { MathStyle, MathText, mathFontsReady } from '../exam/Math';
import { isLittle, Person } from './People';
import { LINE_INK, LinePlace, lineLook } from './Line';

/*
 * The maths shots of a maths story (src/mathStory.js checks them): a worked sum, things to count, a fraction and a
 * labelled figure, drawn big on a card, with a cast member beside it when the shot names one. Each builds over the
 * shot's length (`lf` of `dur` frames) so it keeps pace with the voice, and stays above the subtitles.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const inAt = (lf, from, len = 7) => 1 - (1 - clamp01((lf - from) / len)) ** 3;

/** Holds the frame until the formula fonts are there. */
const Fonts = () => {
  const [handle] = React.useState(() => delayRender('Loading the maths fonts'));
  React.useEffect(() => {
    Promise.all([themeFontsReady(), mathFontsReady()]).then(() => continueRender(handle));
    return () => continueRender(handle);
  }, [handle]);
  return <MathStyle />;
};

const colors = () => {
  const look = lineLook();
  return { ink: LINE_INK, main: accentFor(0), second: look && look.mode === 'color' ? accentFor(1) : look ? LINE_INK : accentFor(2), white: '#ffffff' };
};

/** Characters a line shows (TeX commands are not read). */
const shownLength = (text) => text.replace(/\\[a-z]+/gi, ' ').replace(/[${}ঁ়ু-ৄ্ৢৣ]/g, '').length;

/* ---------- things to count, each in a 100 x 100 box ---------- */

const Thing = ({ name, c }) => {
  const l = { stroke: c.ink, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' };
  const f = { fill: c.main, ...l };
  const w = { fill: c.white, ...l };
  const n = { fill: 'none', ...l };
  switch (name) {
    case 'mango':
      return <g><path d="M 50 20 Q 88 22 84 58 Q 78 92 44 88 Q 12 82 18 54 Q 24 28 50 20 Z" {...f} /><path d="M 50 20 Q 50 10 58 6" {...n} /><path d="M 56 14 Q 74 0 88 12 Q 74 24 56 14 Z" {...w} /></g>;
    case 'apple':
      return <g><path d="M 50 30 Q 30 18 18 36 Q 8 62 32 88 Q 42 94 50 88 Q 58 94 68 88 Q 92 62 82 36 Q 70 18 50 30 Z" {...f} /><path d="M 50 30 Q 48 14 56 8" {...n} /></g>;
    case 'egg':
      return <path d="M 50 10 C 68 10 82 40 82 60 C 82 80 68 92 50 92 C 32 92 18 80 18 60 C 18 40 32 10 50 10 Z" {...w} />;
    case 'book':
      return <g><rect x={18} y={14} width={64} height={74} rx={6} {...f} /><path d="M 32 14 L 32 88 M 44 34 L 70 34 M 44 48 L 64 48" {...n} /></g>;
    case 'coin':
      return <g><circle cx={50} cy={50} r={38} {...f} /><circle cx={50} cy={50} r={26} {...n} strokeWidth={3} /><text x={50} y={64} textAnchor="middle" fontFamily={headFont()} fontSize={38} fill={c.ink}>৳</text></g>;
    case 'note':
      return <g><rect x={6} y={26} width={88} height={50} rx={6} {...f} /><circle cx={50} cy={51} r={16} {...w} strokeWidth={4} /><text x={50} y={60} textAnchor="middle" fontFamily={headFont()} fontSize={24} fill={c.ink}>৳</text></g>;
    case 'fish':
      return <g><path d="M 66 50 L 94 28 L 94 72 Z" {...w} /><path d="M 6 50 Q 36 14 74 50 Q 36 86 6 50 Z" {...f} /><circle cx={26} cy={46} r={4} fill={c.ink} /><path d="M 44 38 Q 52 50 44 62" {...n} /></g>;
    case 'sweet':
      return <g><path d="M 26 50 L 4 34 L 6 68 Z M 74 50 L 96 34 L 94 68 Z" {...w} /><circle cx={50} cy={50} r={27} {...f} /><path d="M 38 32 Q 50 50 38 68 M 58 28 Q 70 50 58 72" {...n} strokeWidth={4} /></g>;
    case 'box':
      return <g><rect x={14} y={34} width={72} height={52} rx={4} {...f} /><path d="M 8 34 L 22 16 L 78 16 L 92 34 Z" {...w} /><path d="M 50 16 L 50 54" {...n} /></g>;
    case 'person':
      return <g><path d="M 16 92 Q 16 54 50 54 Q 84 54 84 92 Z" {...f} /><circle cx={50} cy={32} r={21} {...w} /><path d="M 29 30 Q 30 8 50 8 Q 70 8 71 30 Q 52 24 29 30 Z" fill={c.ink} /></g>;
    case 'pencil':
      return <g transform="rotate(40 50 50)"><rect x={39} y={8} width={22} height={62} {...f} /><path d="M 39 70 L 50 94 L 61 70 Z" {...w} /><path d="M 39 20 L 61 20" {...n} /></g>;
    case 'cup':
      return <g><path d="M 72 40 Q 96 38 92 56 Q 88 70 68 68" {...n} /><path d="M 16 32 L 76 32 L 68 86 L 24 86 Z" {...f} /><path d="M 36 22 Q 30 14 36 6 M 54 22 Q 48 14 54 6" {...n} strokeWidth={4} /></g>;
    case 'flower':
      return <g>{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx={50} cy={24} rx={15} ry={20} transform={`rotate(${r} 50 50)`} {...f} />)}<circle cx={50} cy={50} r={13} {...w} /></g>;
    default: // ball
      return <g><circle cx={50} cy={50} r={38} {...f} /><path d="M 14 42 Q 50 62 86 42 M 50 12 Q 36 50 50 88" {...n} strokeWidth={4} /></g>;
  }
};

/* ---------- the card ---------- */

/** The card with its title, and the person who explains beside it (wide frame) or under it (tall frame). `children(w, h)`. */
const Board = ({ s, W, H, lf, talking, gesture, children }) => {
  const portrait = H > W;
  const T = theme();
  const c = colors();
  const u = Math.min(W, H) / 1080;
  const who = s.a;
  const w = portrait ? W * 0.88 : W * (who ? 0.62 : 0.76);
  const h = portrait ? H * (who ? 0.385 : 0.52) : H * 0.68;
  const x = portrait ? (W - w) / 2 : who ? W * 0.045 : (W - w) / 2;
  const y = portrait ? H * 0.115 : H * 0.12;
  const p = inAt(lf, 0, 8);
  const sc = ((portrait ? 0.6 : 0.8) * H) / 1000;
  return (
    <AbsoluteFill style={{ background: T.bg[0] }}>
      <Fonts />
      {lineLook() ? <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute' }}><LinePlace name="plain" W={W} H={H} /></svg> : null}
      <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: `translateY(${(1 - p) * 40 * u}px)`, opacity: p }}>
        <div style={{ position: 'absolute', left: 14 * u, top: 14 * u, right: -14 * u, bottom: -14 * u, background: c.main, border: `${6 * u}px solid ${c.ink}`, borderRadius: 26 * u }} />
        <div style={{ position: 'absolute', inset: 0, background: '#ffffff', border: `${6 * u}px solid ${c.ink}`, borderRadius: 26 * u, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>{children(w - 12 * u, h - 12 * u - (s.title ? 40 * u : 0), s.title ? 40 * u : 0)}</div>
        {s.title ? (
          <div style={{ position: 'absolute', left: 36 * u, top: -44 * u, background: c.ink, color: '#ffffff', fontFamily: headFont(), fontSize: 50 * u, lineHeight: 1.3, padding: `${8 * u}px ${28 * u}px`, borderRadius: 16 * u, whiteSpace: 'nowrap' }}>{s.title}</div>
        ) : null}
      </div>
      {who ? (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute' }}>
          <g transform={portrait ? `translate(${W * 0.5 - 200 * sc} ${y + h + 26 * u - (isLittle(who.kind) ? 5 : 62) * sc}) scale(${sc})` /* the face between the card and the subtitles */ : `translate(${W * 0.84 - 200 * sc} ${H * 0.92 - 1000 * sc}) scale(${sc})`}>
            <Person kind={who.kind} skin={who.skin} color={who.color} outfit={who.outfit} mood={who.mood} pose={who.pose} t={lf} seed={2} flip={!portrait} grown talking={talking} gesture={gesture} ink={Math.min(6, (W * 0.0075) / sc)} />
          </g>
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

/** The answer, popping in last on a band of the accent colour. */
const Answer = ({ text, size, p }) => {
  if (!text || p <= 0) return null;
  const c = colors();
  return (
    <div style={{ alignSelf: 'center', background: c.main, border: `${size * 0.09}px solid ${c.ink}`, borderRadius: size * 0.4, padding: `${size * 0.14}px ${size * 0.6}px`, fontFamily: headFont(), fontSize: size, lineHeight: 1.3, color: c.ink, whiteSpace: 'nowrap', transform: `scale(${0.7 + 0.3 * p})`, opacity: p }}>{text}</div>
  );
};

export const SumShot = (props) => {
  const { s, W, H, lf, dur } = props;
  const u = Math.min(W, H) / 1080;
  const n = s.lines.length;
  const each = Math.max(5, (dur * 0.72) / n);
  const longest = Math.max(...s.lines.map((l) => shownLength(l.text)), 8);
  const c = colors();
  return (
    <Board {...props}>
      {(w, h, pad) => {
        const size = Math.min(104 * u, (w * 0.84) / (longest * 0.54), h / (n * (s.lines.some((l) => /frac/.test(l.text)) ? 2.1 : 1.75)));
        return (
          <div style={{ flex: 1, paddingTop: pad, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', padding: `${pad + 10 * u}px ${w * 0.06}px ${14 * u}px` }}>
            {s.lines.map((l, i) => {
              const p = inAt(lf, 3 + i * each, 8);
              const last = i === n - 1 && n > 1;
              const mark = last ? inAt(lf, 9 + i * each, 9) : 0;
              return (
                <div key={i} style={{ opacity: p, transform: `translateX(${(1 - p) * -30 * u}px)`, whiteSpace: 'nowrap', lineHeight: 1.35 }}>
                  <span style={{ fontSize: size, background: `linear-gradient(${c.main}, ${c.main}) no-repeat 0 85%`, backgroundSize: `${mark * 100}% 46%`, padding: `0 ${size * 0.18}px` }}>
                    <MathText parts={l.parts} size={size} style={{ color: c.ink, fontWeight: 800 }} />
                  </span>
                </div>
              );
            })}
          </div>
        );
      }}
    </Board>
  );
};

/** Rows and columns that hold n things in a w x h box as big as they go. */
const gridOf = (n, w, h) => {
  let best = { cols: 1, cell: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const cell = Math.min(w / cols, h / Math.ceil(n / cols));
    if (cell > best.cell + 0.01) best = { cols, cell };
  }
  return best;
};

export const CountShot = (props) => {
  const { s, W, H, lf, dur } = props;
  const u = Math.min(W, H) / 1080;
  const c = colors();
  const total = s.groups.reduce((n, g) => n + g.n, 0);
  const step = Math.min(6, (dur * 0.45) / total);
  const takenFrom = 8 + total * step + 6;
  return (
    <Board {...props}>
      {(w, h, pad) => {
        const foot = s.answer ? 118 * u : 10 * u;
        const G = s.groups.length;
        const area = { w: w * 0.94, h: h - foot - 20 * u };
        // the groups' own grid: as square as the card allows
        let cols = 1;
        let best = 0;
        for (let k = 1; k <= G; k++) {
          const gw = area.w / k;
          const gh = area.h / Math.ceil(G / k);
          const cell = gridOf(Math.max(...s.groups.map((g) => g.n)), gw - 40 * u, gh - 92 * u).cell;
          if (cell > best) [best, cols] = [cell, k];
        }
        const gw = area.w / cols;
        const gh = area.h / Math.ceil(G / cols);
        let seen = 0;
        return (
          <div style={{ flex: 1, paddingTop: pad + 10 * u, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ width: area.w, height: area.h, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center' }}>
              {s.groups.map((g, gi) => {
                const from = seen;
                seen += g.n;
                const label = g.label ? 64 * u : 0;
                const grid = gridOf(g.n, gw - 40 * u, gh - 28 * u - label);
                const cell = Math.min(grid.cell, 190 * u);
                return (
                  <div key={gi} style={{ width: gw, height: gh, padding: 8 * u, boxSizing: 'border-box' }}>
                    <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', border: G > 1 ? `${4 * u}px dashed ${c.ink}` : 'none', borderRadius: 20 * u, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                      <div style={{ width: grid.cols * cell, display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
                        {Array.from({ length: g.n }).map((_, i) => {
                          const p = inAt(lf, 4 + (from + i) * step, 6);
                          const gone = from + i >= total - s.take ? inAt(lf, takenFrom + (from + i - (total - s.take)) * 3, 6) : 0;
                          return (
                            <svg key={i} width={cell} height={cell} viewBox="-6 -6 112 112" style={{ transform: `scale(${p})` }}>
                              <g opacity={1 - gone * 0.65}><Thing name={s.thing} c={c} /></g>
                              {gone > 0 ? <path d="M 12 12 L 88 88 M 88 12 L 12 88" stroke="#e23d2e" strokeWidth={10} strokeLinecap="round" opacity={gone} /> : null}
                            </svg>
                          );
                        })}
                      </div>
                      {g.label ? <div style={{ fontFamily: bodyFont(), fontWeight: 800, fontSize: Math.min(46 * u, (gw * 0.9) / (g.label.length * 0.55)), lineHeight: 1.3, color: c.ink, whiteSpace: 'nowrap' }}>{g.label}</div> : null}
                    </div>
                  </div>
                );
              })}
            </div>
            <Answer text={s.answer} size={62 * u} p={inAt(lf, Math.max(takenFrom + s.take * 3, dur * 0.6), 7)} />
          </div>
        );
      }}
    </Board>
  );
};

/** A cake cut in `total` equal slices, or a strip in `total` equal cells; the shaded ones fill in one by one. */
const Part = ({ part, shape, w, h, lf, from, each }) => {
  const c = colors();
  const filled = (i) => (i < part.shaded ? inAt(lf, from + i * each, 6) : 0);
  if (shape === 'bar') {
    const bh = Math.min(h, w * 0.32);
    const cw = w / part.total;
    return (
      <svg width={w} height={bh} viewBox={`-4 -4 ${w + 8} ${bh + 8}`}>
        {Array.from({ length: part.total }).map((_, i) => (
          <g key={i}>
            <rect x={i * cw} y={0} width={cw} height={bh} fill="#ffffff" />
            <rect x={i * cw} y={bh * (1 - filled(i))} width={cw} height={bh * filled(i)} fill={c.main} />
            <rect x={i * cw} y={0} width={cw} height={bh} fill="none" stroke={c.ink} strokeWidth={part.total > 12 ? 4 : 6} />
          </g>
        ))}
      </svg>
    );
  }
  const r = Math.min(w, h) / 2 - 8;
  const at = (i) => { const a = (i / part.total) * Math.PI * 2 - Math.PI / 2; return `${r * Math.cos(a)} ${r * Math.sin(a)}`; };
  return (
    <svg width={2 * r + 16} height={2 * r + 16} viewBox={`${-r - 8} ${-r - 8} ${2 * r + 16} ${2 * r + 16}`}>
      <circle r={r} fill="#ffffff" />
      {Array.from({ length: part.total }).map((_, i) => part.total === 1
        ? <circle key={i} r={r} fill={c.main} opacity={filled(i)} />
        : <path key={i} d={`M 0 0 L ${at(i)} A ${r} ${r} 0 ${part.total < 2 ? 1 : 0} 1 ${at(i + 1)} Z`} fill={c.main} opacity={filled(i)} />)}
      {part.total > 1 ? Array.from({ length: part.total }).map((_, i) => <path key={`l${i}`} d={`M 0 0 L ${at(i)}`} stroke={c.ink} strokeWidth={5} strokeLinecap="round" />) : null}
      <circle r={r} fill="none" stroke={c.ink} strokeWidth={8} />
    </svg>
  );
};

export const PartsShot = (props) => {
  const { s, W, H, lf, dur } = props;
  const u = Math.min(W, H) / 1080;
  const c = colors();
  const many = s.parts.reduce((n, p) => n + p.shaded, 0) || 1;
  const each = Math.min(10, (dur * 0.45) / many);
  return (
    <Board {...props}>
      {(w, h, pad) => {
        const n = s.parts.length;
        const stack = s.shape === 'bar';
        const foot = s.answer ? 118 * u : 10 * u;
        const labels = s.parts.some((p) => p.label);
        const lab = labels ? 104 * u : 0;
        const boxW = stack ? w * 0.86 : (w * 0.92) / n;
        const boxH = (h - foot - 24 * u) / (stack ? n : 1);
        let from = 8;
        return (
          <div style={{ flex: 1, paddingTop: pad + 10 * u, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-evenly' }}>
            <div style={{ display: 'flex', flexDirection: stack ? 'column' : 'row', alignItems: 'center', justifyContent: 'center' }}>
              {s.parts.map((p, i) => {
                const start = from;
                from += p.shaded * each;
                return (
                  <div key={i} style={{ width: boxW, height: boxH, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <Part part={p} shape={s.shape} w={boxW - 30 * u} h={boxH - lab - 10 * u} lf={lf} from={start} each={each} />
                    {p.label ? <div style={{ height: lab, display: 'flex', alignItems: 'center', opacity: inAt(lf, from, 6), whiteSpace: 'nowrap' }}><MathText parts={p.label.parts} size={Math.min(60 * u, boxW / (Math.max(4, shownLength(p.label.text)) * 0.6))} style={{ color: c.ink, fontWeight: 800 }} /></div> : null}
                  </div>
                );
              })}
            </div>
            <Answer text={s.answer} size={62 * u} p={inAt(lf, Math.max(from + 6, dur * 0.6), 7)} />
          </div>
        );
      }}
    </Board>
  );
};

export const FigureShot = (props) => {
  const { s, W, H, lf, dur } = props;
  const u = Math.min(W, H) / 1080;
  const c = colors();
  const draw = inAt(lf, 4, 18);
  const fill = inAt(lf, dur * 0.45, 12);
  const l = { fill: 'none', stroke: c.ink, strokeWidth: 9, strokeLinejoin: 'round', strokeLinecap: 'round' };
  const [a, b, d] = s.sides;
  // drawn in a 1000 x 640 box
  const label = (text, x, y, i, anchor = 'middle') => (text ? <text key={i} x={x} y={y} textAnchor={anchor} fontFamily={headFont()} fontSize={62} fill={c.ink} opacity={inAt(lf, 16 + i * 8, 7)}>{text}</text> : null);
  const shape = (path, extra = null) => (
    <g>
      <path d={path} fill={c.main} opacity={fill} />
      <path d={path} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} {...l} />
      {extra}
    </g>
  );
  const figure = {
    rectangle: () => <>{shape('M 130 90 L 730 90 L 730 490 L 130 490 Z')}{label(a, 430, 575, 0)}{label(b, 756, 312, 1, 'start')}</>,
    square: () => <>{shape('M 270 60 L 710 60 L 710 500 L 270 500 Z')}{label(a, 490, 585, 0)}</>,
    triangle: () => <>{shape('M 430 60 L 800 500 L 130 500 Z', <path d="M 430 66 L 430 496 M 430 456 L 470 456 L 470 496" {...l} strokeWidth={6} strokeDasharray="16 14" opacity={draw} />)}{label(a, 465, 585, 0)}{label(b, 452, 360, 1, 'start')}</>,
    rightTriangle: () => <>{shape('M 250 60 L 250 500 L 830 500 Z', <path d="M 250 450 L 300 450 L 300 500" {...l} strokeWidth={6} opacity={draw} />)}{label(a, 540, 585, 0)}{label(b, 228, 300, 1, 'end')}{label(d, 570, 240, 2, 'start')}</>,
    circle: () => <>{shape('M 760 300 A 260 260 0 1 1 240 300 A 260 260 0 1 1 760 300 Z', <path d="M 500 300 L 760 300 M 500 300 L 500.1 300" {...l} strokeWidth={8} opacity={draw} />)}{label(a, 630, 274, 0)}</>,
    road: () => {
      const go = clamp01((lf - 14) / Math.max(20, dur * 0.7));
      const x = 130 + 740 * go;
      return (
        <>
          <path d="M 130 400 L 870 400" {...l} strokeWidth={14} />
          <path d={`M 130 400 L ${x} 400`} {...l} stroke={c.main} strokeWidth={8} />
          {[130, 870].map((px, i) => <g key={px}><path d={`M ${px} 400 Q ${px - 52} 330 ${px} 296 Q ${px + 52} 330 ${px} 400 Z`} fill={i ? c.second : c.main} stroke={c.ink} strokeWidth={8} strokeLinejoin="round" /><circle cx={px} cy={340} r={12} fill="#ffffff" /></g>)}
          <g transform={`translate(${x} 388)`}>
            <path d="M -62 0 L -62 -52 Q -60 -66 -44 -66 L 34 -66 Q 48 -66 54 -52 L 64 -28 L 64 0 Z" fill={c.main} stroke={c.ink} strokeWidth={8} strokeLinejoin="round" />
            <path d="M -40 -46 L -8 -46 L -8 -28 L -40 -28 Z M 8 -46 L 34 -46 L 42 -28 L 8 -28 Z" fill="#ffffff" stroke={c.ink} strokeWidth={5} strokeLinejoin="round" />
            {[-32, 34].map((k) => <circle key={k} cx={k} cy={2} r={16} fill="#ffffff" stroke={c.ink} strokeWidth={8} />)}
          </g>
          {label(a, 130, 480, 0)}{label(b, 870, 480, 1)}{label(d, 500, 230, 2)}
          {d ? <path d="M 160 262 L 840 262 M 184 244 L 160 262 L 184 280 M 816 244 L 840 262 L 816 280" {...l} strokeWidth={6} opacity={draw} /> : null}
        </>
      );
    },
  }[s.shape];
  return (
    <Board {...props}>
      {(w, h, pad) => {
        const foot = s.answer ? 118 * u : 10 * u;
        return (
          <div style={{ flex: 1, paddingTop: pad + 10 * u, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-evenly' }}>
            <svg width={w * 0.94} height={h - foot - 20 * u} viewBox="0 0 1000 640">{figure()}</svg>
            <Answer text={s.answer} size={62 * u} p={inAt(lf, dur * 0.62, 7)} />
          </div>
        );
      }}
    </Board>
  );
};
