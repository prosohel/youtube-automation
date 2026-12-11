import React from 'react';
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { bodyFont, dottedPaths, estWidth, fitSize, headFont, isVox, pop, theme, twos } from '../shared';
import { Panel } from './Panel';
import { MATH_DRAW_FRAMES } from './timing';

/*
 * A curve that draws itself across labelled axes (the "draw-on" grammar of maths-explainer animation, written
 * from scratch here). It shows the SHAPE of an idea (a slow start, a plateau, a peak), never real data: the
 * numbers belong to `line`. Every pixel is a function of the frame; the curves are plain maths on t in [0, 1].
 * A test keeps MATH_CURVES in step with src/graphics.js.
 */

const sigmoid = (t) => 1 / (1 + Math.exp(-10 * (t - 0.5)));
const S0 = sigmoid(0);
const S1 = sigmoid(1);
const grow = (t) => (Math.exp(3 * t) - 1) / (Math.exp(3) - 1);

/** Each curve maps t in [0, 1] to a height in [0, 1]. */
export const CURVES = {
  line: (t) => t,
  fall: (t) => 1 - t,
  valley: (t) => (2 * t - 1) ** 2,
  hill: (t) => 1 - (2 * t - 1) ** 2,
  wave: (t) => 0.5 + 0.5 * Math.sin(2 * Math.PI * t),
  growth: grow,
  decay: (t) => 1 - grow(t),
  sCurve: (t) => (sigmoid(t) - S0) / (S1 - S0),
};
export const MATH_CURVES = ['line', 'fall', 'valley', 'hill', 'wave', 'growth', 'decay', 'sCurve'];

const SAMPLES = 72;
const TOP = 70; // room above the curve for a callout over its highest point
const BOTTOM = 18;
const LEFT = 26;

export const MathDraw = ({ visual, accent, isShort, start }) => {
  const f0 = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = theme();
  const vox = isVox();
  const f = vox ? twos(f0) : f0;
  const s = Math.min(1, pop(f0, fps, start, 12));
  const p = interpolate(f, [start + 6, start + 6 + MATH_DRAW_FRAMES], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad) });

  const { curve, formula, xLabel, yLabel, callouts = [] } = visual;
  const fn = CURVES[curve] || CURVES.line;
  const W = isShort ? 920 : 1400;
  const pad = isShort ? 44 : 56;
  const plotW = W - 2 * pad;
  const plotH = isShort ? 460 : 340;
  const x = (t) => LEFT + t * (plotW - LEFT - 14);
  const y = (t) => TOP + (1 - fn(t)) * (plotH - TOP - BOTTOM);
  const path = Array.from({ length: SAMPLES + 1 }, (_, i) => `${i ? 'L' : 'M'} ${x(i / SAMPLES).toFixed(1)} ${y(i / SAMPLES).toFixed(1)}`).join(' ');
  const stroke = T.dark ? accent : T.text;
  const sw = isShort ? 8 : 7;
  const labelSize = isShort ? 30 : 28;
  const formulaSize = isShort ? fitSize(formula || '', 76, 9, 0.62) : 72;

  return (
    <Panel accent={accent} style={{ width: W, padding: `${isShort ? 34 : 26}px ${pad}px ${isShort ? 28 : 22}px`, opacity: Math.min(1, s * 2), transform: `scale(${0.9 + 0.1 * s}) rotate(${vox ? -1 : 0}deg)` }}>
      {formula ? (
        <div style={{ textAlign: 'center', fontFamily: headFont(), fontSize: Math.min(formulaSize, 76), lineHeight: 1.2, color: T.dark ? accent : T.text, whiteSpace: 'nowrap', opacity: Math.min(1, p * 4) }}>{formula}</div>
      ) : null}
      <svg width={plotW} height={plotH} style={{ display: 'block', overflow: 'visible' }}>
        {/* the axes: an L with a small arrowhead on each end, drawn before the curve */}
        <path d={`M ${LEFT} ${TOP - 20} L ${LEFT} ${plotH - BOTTOM} L ${plotW - 6} ${plotH - BOTTOM}`} fill="none" stroke={T.muted} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <path d={`M ${LEFT - 9} ${TOP - 8} L ${LEFT} ${TOP - 22} L ${LEFT + 9} ${TOP - 8} M ${plotW - 20} ${plotH - BOTTOM - 9} L ${plotW - 6} ${plotH - BOTTOM} L ${plotW - 20} ${plotH - BOTTOM + 9}`} fill="none" stroke={T.muted} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        {dottedPaths() ? (
          <>
            <clipPath id="math-reveal"><rect x={-20} y={-40} width={20 + (plotW + 20) * p} height={plotH + 80} /></clipPath>
            <path d={path} fill="none" stroke={accent} strokeWidth={sw} strokeLinecap="round" strokeDasharray="2 16" clipPath="url(#math-reveal)" />
          </>
        ) : (
          <path
            d={path}
            fill="none"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - p}
            style={{ filter: T.dark ? `drop-shadow(0 0 10px ${accent})` : 'none' }}
          />
        )}
        {/* the pen: a dot riding the head of the line */}
        {p > 0 && p < 1 ? <circle cx={x(p)} cy={y(p)} r={isShort ? 13 : 11} fill={accent} stroke={T.surface} strokeWidth={4} /> : null}
        {callouts.map((c, i) => {
          const d = Math.min(1.1, pop(f0, fps, start + 6 + MATH_DRAW_FRAMES * c.at, 10));
          const cx = x(c.at);
          const cy = y(c.at);
          const half = estWidth(c.text, labelSize) / 2 + 6;
          // the label sits on the empty side of the curve: up-left where it climbs, up-right where it falls
          const slope = fn(Math.min(1, c.at + 0.03)) - fn(Math.max(0, c.at - 0.03));
          const lean = slope > 0.02 ? -1 : slope < -0.02 ? 1 : 0;
          const lx = Math.max(half, Math.min(plotW - half, cx + lean * (half - 10))); // keep the label inside the plot
          const above = cy > TOP + 16; // a point at the very top puts its label below instead
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r={11 * d} fill={T.surface} stroke={accent} strokeWidth={5 * Math.min(1, d)} />
              <text x={lx} y={above ? cy - 26 : cy + 46} textAnchor="middle" fontFamily={bodyFont()} fontSize={labelSize} fill={T.text} opacity={Math.min(1, d)}>{c.text}</text>
            </g>
          );
        })}
      </svg>
      {xLabel || yLabel ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontFamily: bodyFont(), fontSize: labelSize, lineHeight: 1.2, color: T.muted, opacity: Math.min(1, p * 3) }}>
          <span>{yLabel ? `↑ ${yLabel}` : ''}</span>
          <span>{xLabel ? `${xLabel} →` : ''}</span>
        </div>
      ) : null}
    </Panel>
  );
};
