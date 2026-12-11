import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont } from '@remotion/google-fonts/JetBrainsMono';
import { accentFor, bodyFont, fitSize, isVox, pop, theme, twos } from '../shared';
import { ITEM_STAGGER } from '../library/timing';
import { tokenize } from './highlight';

/*
 * Developer scenes (shapes: src/devVisuals.js): a code editor window, a terminal that types its commands and a flow of
 * steps. The editor and the terminal keep one dark look in every theme (code reads best that way); the accent and the
 * text of the video's theme only colour the highlight and the flow. Everything is a function of the frame.
 */

/** Scene types that have a component. A test keeps this in step with DEV_TYPES in src/devVisuals.js. */
export const DEV_RENDERED = ['codeBlock', 'terminal', 'flowDiagram'];

const { fontFamily: MONO_FAMILY } = loadFont('normal', { weights: ['400', '700'], subsets: ['latin'] });
const MONO = `"${MONO_FAMILY}", "DejaVu Sans Mono", Menlo, Consolas, monospace`;

const EDITOR = { bg: '#0d1117', bar: '#161b22', line: '#30363d', text: '#e6edf3', dim: '#7d8590', kw: '#ff7b72', str: '#a5d6ff', num: '#79c0ff', fn: '#d2a8ff', com: '#7d8590', punct: '#9da7b3', prompt: '#3fb950', err: '#ff7b72' };
const CLASS_COLOR = { plain: EDITOR.text, kw: EDITOR.kw, str: EDITOR.str, num: EDITOR.num, fn: EDITOR.fn, com: EDITOR.com, punct: EDITOR.punct };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const CHAR_W = 0.6; // JetBrains Mono advance, in em

/** A #rgb / #rrggbb colour with an opacity, as rgba() (anything else: white). */
const alpha = (color, a) => {
  const m = String(color).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return `rgba(255,255,255,${a})`;
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
};

/** Font size that fits `cols` columns and `rows` rows into the window: wide enough for the longest line, short enough for the stage. */
const monoSize = (cols, rows, isShort, extra = 0) => {
  const innerW = isShort ? 860 : 1360;
  const budgetH = (isShort ? 800 : 560) - extra;
  return Math.floor(Math.min(isShort ? 42 : 46, innerW / (Math.max(cols, 14) * CHAR_W), budgetH / (Math.max(rows, 1) * 1.5)));
};

/** The window both scenes sit in: three dots, a title, and the body. */
const Window = ({ title, width, s, children }) => (
  <div style={{ width, background: EDITOR.bg, borderRadius: 16, border: `1px solid ${EDITOR.line}`, overflow: 'hidden', boxShadow: '0 18px 50px rgba(0,0,0,0.45)', opacity: clamp01(s * 3), transform: `translateY(${(1 - clamp01(s)) * 24}px)` }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 20px', background: EDITOR.bar, borderBottom: `1px solid ${EDITOR.line}` }}>
      {['#ff5f56', '#ffbd2e', '#27c93f'].map((c) => <span key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
      <span style={{ marginLeft: 12, fontFamily: MONO, fontSize: 22, color: EDITOR.dim }}>{title}</span>
    </div>
    {children}
  </div>
);

/** A caption under the window, in the video's language. */
const Caption = ({ text, isShort, f, start }) =>
  text ? (
    <div style={{ marginTop: isShort ? 30 : 22, maxWidth: isShort ? 880 : 1300, textAlign: 'center', fontFamily: bodyFont(), fontSize: fitSize(text, isShort ? 44 : 38, 30, 0.7), color: theme().text, opacity: clamp01((f - start - 24) / 10) }}>{text}</div>
  ) : null;

/** Lines of code, revealed one after another; the lines the narration is about stay lit, the rest dim. */
const CodeBlock = ({ visual, accent, isShort, start }) => {
  const f0 = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = isVox() ? twos(f0) : f0;
  const lines = visual.code.split('\n');
  const cols = Math.max(...lines.map((l) => l.length));
  const fs = monoSize(cols, lines.length, isShort, visual.label ? 90 : 0);
  const lh = fs * 1.5;
  const width = Math.min(isShort ? 940 : 1500, Math.ceil(cols * fs * CHAR_W) + 150);
  const shown = (i) => clamp01((f - start - 4 - i * 3) / 7);
  const lit = clamp01((f - start - 10 - lines.length * 3) / 10); // the focus lines light up once the code is in
  const focus = visual.focus || [];
  const ac = accent || accentFor(0);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Window title={visual.file || visual.lang} width={width} s={clamp01(pop(f0, fps, start, 14))}>
        <div style={{ padding: `${fs * 0.7}px 0` }}>
          {lines.map((l, i) => {
            const on = focus.length && focus.includes(i + 1);
            const dim = focus.length && !on ? 1 - 0.55 * lit : 1;
            return (
              <div key={i} style={{ display: 'flex', height: lh, alignItems: 'center', fontFamily: MONO, fontSize: fs, opacity: clamp01(shown(i) * 1.4) * dim, background: on ? alpha(ac, (lit * 0.19).toFixed(2)) : 'transparent', boxShadow: on ? `inset 5px 0 0 ${alpha(ac, lit.toFixed(2))}` : 'none' }}>
                <span style={{ width: fs * 2.4, textAlign: 'right', paddingRight: fs * 0.7, color: EDITOR.dim, flexShrink: 0 }}>{i + 1}</span>
                <span style={{ whiteSpace: 'pre', clipPath: `inset(0 ${(1 - shown(i)) * 100}% 0 0)` }}>
                  {tokenize(l, visual.lang).map((tk, k) => <span key={k} style={{ color: CLASS_COLOR[tk.c] }}>{tk.t}</span>)}
                </span>
              </div>
            );
          })}
        </div>
      </Window>
      <Caption text={visual.label} isShort={isShort} f={f} start={start} />
    </div>
  );
};

const TERM_COLOR = { cmd: EDITOR.text, out: '#b6bec9', ok: EDITOR.prompt, err: EDITOR.err };
const TYPE_SPEED = 2.4; // characters per frame
const OUT_GAP = 3; // frames between output lines

/** When each line starts and how long it takes: a command types, an output line just appears. */
export const termSchedule = (lines, start) => {
  let t = start + 4;
  return lines.map((l) => {
    const at = t;
    t += l.k === 'cmd' ? Math.ceil(l.t.length / TYPE_SPEED) + 6 : OUT_GAP;
    return at;
  });
};

/** A terminal: commands type out after a $ prompt, their output follows. */
const Terminal = ({ visual, isShort, start }) => {
  const f0 = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = isVox() ? twos(f0) : f0;
  const lines = visual.lines;
  const cols = Math.max(...lines.map((l) => l.t.length + (l.k === 'cmd' ? 2 : 0)));
  const fs = monoSize(cols, lines.length, isShort, visual.label ? 90 : 0);
  const width = Math.min(isShort ? 940 : 1500, Math.ceil(cols * fs * CHAR_W) + 110);
  const at = termSchedule(lines, start);
  const lastCmd = lines.reduce((n, l, i) => (l.k === 'cmd' && f >= at[i] ? i : n), 0);
  const cursorOn = Math.floor(f / 15) % 2 === 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Window title={visual.file || 'bash'} width={width} s={clamp01(pop(f0, fps, start, 14))}>
        <div style={{ padding: `${fs * 0.7}px ${fs * 0.9}px`, fontFamily: MONO, fontSize: fs, lineHeight: 1.5 }}>
          {lines.map((l, i) => {
            if (f < at[i]) return null;
            const text = l.k === 'cmd' ? l.t.slice(0, Math.floor((f - at[i]) * TYPE_SPEED)) : l.t;
            const typing = l.k === 'cmd' && text.length < l.t.length;
            return (
              <div key={i} style={{ whiteSpace: 'pre', color: TERM_COLOR[l.k] }}>
                {l.k === 'cmd' ? <span style={{ color: EDITOR.prompt }}>{'$ '}</span> : null}
                {text}
                {(typing || (i === lastCmd && l.k === 'cmd' && i === lines.length - 1)) && cursorOn ? <span style={{ background: EDITOR.text, color: EDITOR.bg }}>{' '}</span> : null}
              </div>
            );
          })}
        </div>
      </Window>
      <Caption text={visual.label} isShort={isShort} f={f} start={start} />
    </div>
  );
};

/** Steps joined by arrows, popping in one after another, with a dot travelling along the way. */
const FlowDiagram = ({ visual, accent, isShort, start }) => {
  const f0 = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = theme();
  const items = visual.items;
  const n = items.length;
  const ac = accent || accentFor(0);
  const vertical = isShort;
  const boxW = vertical ? 520 : Math.min(250, (1500 - 70 * (n - 1)) / n);
  // Shorts: the stack stays under ~700 px so it clears the headline above and the caption below
  const gap = vertical ? (n > 4 ? 34 : 52) : 70;
  const boxH = vertical ? Math.min(120, Math.floor((700 - gap * (n - 1)) / n)) : 120;
  const pos = (i) => i * ((vertical ? boxH : boxW) + gap);
  const total = pos(n - 1) + (vertical ? boxH : boxW);
  const W = vertical ? boxW : total;
  const H = vertical ? total : boxH;
  const nodeAt = (i) => clamp01(pop(f0, fps, start + 4 + i * ITEM_STAGGER, 11));
  const doneAt = start + 4 + n * ITEM_STAGGER + 8;
  // the dot rides the line from the first step to the last, then starts again
  const cycle = Math.max(36, n * 14);
  const t = f0 >= doneAt ? ((f0 - doneAt) % cycle) / cycle : -1;
  const dot = t < 0 ? null : t * (total - (vertical ? boxH : boxW)) + (vertical ? boxH : boxW) / 2;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: W, height: H }}>
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          {items.slice(0, -1).map((_, i) => {
            const a = pos(i) + (vertical ? boxH : boxW);
            const b = pos(i + 1);
            const draw = clamp01(interpolate(f0, [start + 8 + i * ITEM_STAGGER, start + 8 + i * ITEM_STAGGER + 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
            const mid = vertical ? W / 2 : H / 2;
            const e = a + (b - a) * draw;
            const head = 14;
            const [x1, y1, x2, y2] = vertical ? [mid, a, mid, e] : [a, mid, e, mid];
            return (
              <g key={i} opacity={draw} stroke={T.text} strokeWidth={4} strokeLinecap="round" fill="none">
                <line x1={x1} y1={y1} x2={x2} y2={y2} />
                {draw > 0.95 ? <path d={vertical ? `M ${mid - head} ${b - head} L ${mid} ${b} L ${mid + head} ${b - head}` : `M ${b - head} ${mid - head} L ${b} ${mid} L ${b - head} ${mid + head}`} /> : null}
              </g>
            );
          })}
          {dot === null ? null : <circle cx={vertical ? W / 2 : dot} cy={vertical ? dot : H / 2} r={11} fill={ac} />}
        </svg>
        {items.map((label, i) => {
          const s = nodeAt(i);
          const strong = visual.highlight === i;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: vertical ? 0 : pos(i),
                top: vertical ? pos(i) : 0,
                width: boxW,
                height: boxH,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '0 14px',
                boxSizing: 'border-box',
                background: strong ? ac : T.surface,
                color: strong ? T.onAccent : T.text,
                border: `3px solid ${strong ? ac : T.text}`,
                borderRadius: 14,
                boxShadow: T.shadow,
                fontFamily: bodyFont(),
                fontWeight: 700,
                fontSize: fitSize(label, vertical ? 44 : 34, 10, 0.6),
                lineHeight: 1.2,
                opacity: s,
                transform: `scale(${0.85 + 0.15 * s})`,
              }}
            >
              {label}
            </div>
          );
        })}
      </div>
      <Caption text={visual.label} isShort={isShort} f={f0} start={start} />
    </div>
  );
};

/** One checked developer visual (shapes: src/devVisuals.js). */
export const DevVisual = ({ visual, accent, isShort, start }) => {
  const props = { visual, accent, isShort, start };
  switch (visual.type) {
    case 'codeBlock':
      return <CodeBlock {...props} />;
    case 'terminal':
      return <Terminal {...props} />;
    case 'flowDiagram':
      return <FlowDiagram {...props} />;
    default:
      return null;
  }
};
