import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { icons } from 'lucide-react';
import { bodyFont, fitSize, headFont, pop, theme } from '../shared';

/*
 * A phone tutorial scene (src/phoneVisuals.js): one app screen redrawn from the owner's screenshot, inside a phone,
 * and the one thing the viewer does on it. The screen is laid out here on a 360 x 780 grid (dp, like Android):
 * every element kind has a fixed height, so the finger, the spotlight and the zoom land on the element named by
 * `target` exactly. Timeline inside the scene: the screen slides in, scrolls to the target if it sits below the
 * fold, the camera leans in while a spotlight finds the target, the finger taps (or flips, types, holds), the
 * screen reacts, and the camera eases back out before the cut, so the next step starts on the whole phone.
 */

export const PHONE_RENDERED = ['phone'];

const SW = 360; // screen width (dp)
const SH = 780; // screen height (dp)
const STATUS = 28;
const GESTURE = 16;
const NAV_H = 64;
const KEYBOARD_H = 250;
const BEZEL = 12;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = Easing.inOut(Easing.cubic);
const graphemes = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(String(s))].map((x) => x.segment) : [...String(s)]);

const palette = (dark, accent) =>
  dark
    ? { bg: '#121417', text: '#e8eaed', sub: '#9aa0a6', line: '#2a2d31', soft: '#1e2125', accent, onAccent: '#0b0c0e', danger: '#f28b82' }
    : { bg: '#ffffff', text: '#1b1b1f', sub: '#5f6368', line: '#e8eaed', soft: '#f1f3f4', accent, onAccent: '#ffffff', danger: '#d93025' };

/* ---------- layout (dp) ---------- */

const textLines = (text, fs) => Math.min(5, Math.max(1, Math.ceil((String(text).length * fs * 0.56) / (SW - 32))));
const TEXT_FS = { title: 22, body: 15, small: 13 };

/** Height of one element in the scrolling list. */
function heightOf(e) {
  switch (e.kind) {
    case 'appbar': return 56;
    case 'search': return 60;
    case 'tabs': return 48;
    case 'section': return 40;
    case 'row': return e.avatar ? 72 : e.sub ? 70 : 56;
    case 'toggle':
    case 'check': return e.sub ? 70 : 56;
    case 'button': return 64;
    case 'input': return e.label ? 78 : 60;
    case 'text': return textLines(e.text, TEXT_FS[e.size] || 15) * (TEXT_FS[e.size] || 15) * 1.45 + 18;
    case 'grid': return Math.ceil(e.items.length / 4) * 86 + 12;
    case 'profile': return 170;
    case 'image': return 190;
    default: return 56;
  }
}

/** Where everything sits: the list (y before scrolling), the bottom bar, the fab and the overlay. */
function layout(screen) {
  const els = screen.elements;
  const nav = els.findIndex((e) => e.kind === 'navbar');
  const bottom = SH - GESTURE - (nav >= 0 ? NAV_H : 0);
  let y = STATUS;
  const box = [];
  els.forEach((e, i) => {
    if (e.kind === 'navbar') box[i] = { x: 0, y: SH - GESTURE - NAV_H, w: SW, h: NAV_H, fixed: true };
    else if (e.kind === 'fab') {
      const w = e.text ? 150 : 56;
      box[i] = { x: SW - 16 - w, y: bottom - 16 - 56, w, h: 56, fixed: true };
    } else if (e.kind === 'menu') {
      box[i] = { x: SW - 8 - 210, y: STATUS + 6, w: 210, h: 16 + e.items.length * 48, fixed: true, overlay: true };
    } else if (e.kind === 'dialog') {
      const textH = e.text ? textLines(e.text, 15) * 22 + 10 : 0;
      const h = 24 + (e.title ? 34 : 0) + textH + 60;
      box[i] = { x: 24, y: (SH - h) / 2, w: SW - 48, h, fixed: true, overlay: true };
    } else {
      const h = heightOf(e);
      box[i] = { x: 0, y, w: SW, h };
      y += h;
    }
  });
  return { box, bottom, total: y, nav };
}

/** The rectangle of the thing tapped: the element, or one of its items. */
function targetRect(e, b, item) {
  if (item === undefined || item === null) {
    if (e.kind === 'toggle') return { x: SW - 72, y: b.y + b.h / 2 - 20, w: 60, h: 40 };
    if (e.kind === 'button') return { x: 16, y: b.y + 8, w: SW - 32, h: 48 };
    if (e.kind === 'search' || e.kind === 'input') return { x: 12, y: b.y + b.h - 54, w: SW - 24, h: 48 };
    return b;
  }
  switch (e.kind) {
    case 'appbar': {
      const n = e.icons.length; // icons sit at the right, 40 dp each
      return { x: SW - 8 - (n - item) * 40, y: b.y + 8, w: 40, h: 40 };
    }
    case 'tabs':
    case 'navbar': {
      const w = SW / e.items.length;
      return { x: item * w, y: b.y, w, h: b.h };
    }
    case 'grid': {
      const w = (SW - 24) / 4;
      return { x: 12 + (item % 4) * w, y: b.y + 6 + Math.floor(item / 4) * 86, w, h: 82 };
    }
    case 'menu':
      return { x: b.x, y: b.y + 8 + item * 48, w: b.w, h: 48 };
    case 'dialog': {
      const n = e.items.length;
      const k = n - 1 - item; // buttons sit at the right, the last one rightmost
      return { x: b.x + b.w - 16 - (k + 1) * 100, y: b.y + b.h - 54, w: 96, h: 44 };
    }
    default:
      return b;
  }
}

/* ---------- drawing ---------- */

const Icon = ({ name, size, color }) => {
  const C = name && icons[name];
  return C ? <C size={size} color={color} strokeWidth={2} /> : <div style={{ width: size * 0.4, height: size * 0.4, borderRadius: '50%', background: color }} />;
};

/** A switch part-way through flipping (k: 0 off -> 1 on). */
const SwitchAt = ({ k, p }) => (
  <div style={{ position: 'relative', width: 46, height: 26, borderRadius: 13, background: k > 0.5 ? p.accent : p.line }}>
    <div style={{ position: 'absolute', top: 3, left: 3 + 20 * k, width: 20, height: 20, borderRadius: 10, background: '#ffffff', boxShadow: '0 1px 3px rgba(0,0,0,0.3)' }} />
  </div>
);

const Avatar = ({ size, p, seed = 0 }) => (
  <div style={{ width: size, height: size, borderRadius: '50%', background: [p.accent, '#8e9aaf', '#c9a227', '#6a9f8f'][seed % 4], opacity: 0.85, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
    <Icon name="User" size={size * 0.55} color="#ffffff" />
  </div>
);

const one = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

/** One element, drawn in its box. state: what changed after the tap (k = how far the change has gone). */
function Element({ e, i, p, state }) {
  const pressed = state.pressed === i ? state.press : 0;
  const pressBg = pressed ? { background: `rgba(127,127,127,${0.18 * pressed})` } : {};
  switch (e.kind) {
    case 'appbar':
      return (
        <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 8px', gap: 8, color: p.text }}>
          {e.back ? <div style={{ width: 40, display: 'flex', justifyContent: 'center' }}><Icon name="ArrowLeft" size={22} color={p.text} /></div> : <div style={{ width: 8 }} />}
          <div style={{ flex: 1, fontSize: 20, fontWeight: 600, ...one }}>{e.title}</div>
          {e.icons.map((n, k) => <div key={k} style={{ width: 40, height: 40, borderRadius: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', background: state.pressed === i && state.item === k ? `rgba(127,127,127,${0.25 * state.press})` : 'transparent' }}><Icon name={n} size={21} color={p.text} /></div>)}
        </div>
      );
    case 'search':
    case 'input': {
      const typed = state.typing === i ? state.typed : null;
      const shown = typed !== null ? typed : e.text || '';
      const field = (
        <div style={{ height: 44, margin: '0 12px', borderRadius: e.kind === 'search' ? 22 : 8, background: e.kind === 'search' ? p.soft : 'transparent', border: e.kind === 'input' ? `1.5px solid ${typed !== null ? p.accent : p.line}` : 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', fontSize: 15, color: shown ? p.text : p.sub }}>
          {e.kind === 'search' ? <Icon name="Search" size={18} color={p.sub} /> : null}
          <div style={{ flex: 1, ...one }}>
            {shown || (e.kind === 'search' ? e.text : '')}
            {typed !== null && state.caret ? <span style={{ display: 'inline-block', width: 2, height: 18, background: p.accent, marginLeft: 1, verticalAlign: 'middle' }} /> : null}
          </div>
        </div>
      );
      return (
        <div style={{ height: heightOf(e), display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', paddingBottom: 8 }}>
          {e.label ? <div style={{ fontSize: 13, color: p.sub, margin: '0 16px 6px' }}>{e.label}</div> : null}
          {field}
        </div>
      );
    }
    case 'tabs': {
      const active = state.tab && state.tab.i === i ? state.tab : null;
      const n = e.items.length;
      const at = active ? e.active + (active.to - e.active) * active.k : e.active;
      return (
        <div style={{ position: 'relative', height: 48, display: 'flex', borderBottom: `1px solid ${p.line}` }}>
          {e.items.map((t, k) => (
            <div key={k} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600, color: Math.round(at) === k ? p.accent : p.sub, ...one }}>{t}</div>
          ))}
          <div style={{ position: 'absolute', bottom: 0, left: (at * SW) / n + 12, width: SW / n - 24, height: 3, borderRadius: 2, background: p.accent }} />
        </div>
      );
    }
    case 'section':
      return <div style={{ height: 40, display: 'flex', alignItems: 'flex-end', padding: '0 16px 8px', fontSize: 13, fontWeight: 600, color: p.accent }}>{e.text}</div>;
    case 'row':
    case 'toggle':
    case 'check': {
      const flip = state.flip === i ? state.k : null;
      const on = flip !== null ? (e.on ? 1 - flip : flip) : e.on ? 1 : 0;
      return (
        <div style={{ height: heightOf(e), display: 'flex', alignItems: 'center', gap: 14, padding: '0 16px', ...pressBg }}>
          {e.kind === 'check' ? (
            <div style={{ width: 22, height: 22, borderRadius: e.radio ? 11 : 4, border: `2px solid ${on > 0.5 ? p.accent : p.sub}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {on > 0.5 ? (e.radio ? <div style={{ width: 11, height: 11, borderRadius: 6, background: p.accent }} /> : <div style={{ width: 22, height: 22, borderRadius: 4, background: p.accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="Check" size={16} color={p.onAccent} /></div>) : null}
            </div>
          ) : null}
          {e.avatar ? <Avatar size={46} p={p} seed={i} /> : e.icon ? <div style={{ width: 28, display: 'flex', justifyContent: 'center' }}><Icon name={e.icon} size={22} color={p.sub} /></div> : null}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, color: e.danger ? p.danger : p.text, ...one }}>{e.title}</div>
            {e.sub ? <div style={{ fontSize: 13.5, color: p.sub, marginTop: 3, ...one }}>{e.sub}</div> : null}
          </div>
          {e.value ? <div style={{ fontSize: 14, color: p.sub, ...one, maxWidth: 110 }}>{e.value}</div> : null}
          {e.kind === 'toggle' ? <SwitchAt k={on} p={p} /> : null}
          {e.chevron ? <Icon name="ChevronRight" size={20} color={p.sub} /> : null}
        </div>
      );
    }
    case 'button': {
      const s = e.style;
      return (
        <div style={{ height: 64, display: 'flex', alignItems: 'center', padding: '0 16px' }}>
          <div style={{ flex: 1, height: 48, borderRadius: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 600, background: s === 'filled' ? p.accent : 'transparent', color: s === 'filled' ? p.onAccent : p.accent, border: s === 'outline' ? `1.5px solid ${p.accent}` : 'none', filter: pressed ? `brightness(${1 - 0.18 * pressed})` : undefined, ...one }}>{e.text}</div>
        </div>
      );
    }
    case 'text': {
      const fs = TEXT_FS[e.size] || 15;
      return <div style={{ height: heightOf(e), padding: '9px 16px', fontSize: fs, lineHeight: 1.45, fontWeight: e.size === 'title' ? 700 : 400, color: e.size === 'small' ? p.sub : p.text, overflow: 'hidden' }}>{e.text}</div>;
    }
    case 'grid': {
      const w = (SW - 24) / 4;
      return (
        <div style={{ height: heightOf(e), padding: '6px 12px', display: 'flex', flexWrap: 'wrap' }}>
          {e.items.map((it, k) => (
            <div key={k} style={{ width: w, height: 86, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, paddingTop: 4, ...(state.pressed === i && state.item === k ? pressBg : {}), borderRadius: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: 16, background: p.soft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={it.icon} size={26} color={p.accent} /></div>
              <div style={{ fontSize: 12, color: p.text, maxWidth: w - 4, ...one }}>{it.label}</div>
            </div>
          ))}
        </div>
      );
    }
    case 'profile':
      return (
        <div style={{ height: 170, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Avatar size={92} p={p} seed={1} />
          <div style={{ fontSize: 20, fontWeight: 600, color: p.text, ...one, maxWidth: SW - 40 }}>{e.title}</div>
          {e.sub ? <div style={{ fontSize: 14, color: p.sub, ...one, maxWidth: SW - 40 }}>{e.sub}</div> : null}
        </div>
      );
    case 'image':
      return (
        <div style={{ height: 190, padding: '8px 16px' }}>
          <div style={{ height: '100%', borderRadius: 12, background: p.soft, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, color: p.sub, fontSize: 13 }}>
            <Icon name="Image" size={34} color={p.sub} />
            {e.label || null}
          </div>
        </div>
      );
    default:
      return null;
  }
}

const NavBar = ({ e, i, p, state }) => {
  const active = state.tab && state.tab.i === i ? Math.round(e.active + (state.tab.to - e.active) * state.tab.k) : e.active;
  return (
    <div style={{ height: NAV_H, display: 'flex', background: p.bg, borderTop: `1px solid ${p.line}` }}>
      {e.items.map((it, k) => (
        <div key={k} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <div style={{ padding: '3px 18px', borderRadius: 14, background: k === active ? `${p.accent}33` : 'transparent' }}><Icon name={it.icon} size={21} color={k === active ? p.accent : p.sub} /></div>
          <div style={{ fontSize: 11.5, color: k === active ? p.text : p.sub, fontWeight: k === active ? 700 : 400, ...one, maxWidth: SW / e.items.length - 4 }}>{it.label}</div>
        </div>
      ))}
    </div>
  );
};

const Fab = ({ e, p, pressed }) => (
  <div style={{ width: '100%', height: '100%', borderRadius: 18, background: p.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: p.onAccent, fontSize: 15, fontWeight: 600, boxShadow: '0 4px 12px rgba(0,0,0,0.3)', filter: pressed ? `brightness(${1 - 0.18 * pressed})` : undefined }}>
    <Icon name={e.icon} size={24} color={p.onAccent} />
    {e.text || null}
  </div>
);

const Menu = ({ e, p, state, i }) => (
  <div style={{ width: '100%', height: '100%', borderRadius: 10, background: p.dark ? '#2a2d31' : '#ffffff', boxShadow: '0 8px 24px rgba(0,0,0,0.3)', padding: '8px 0' }}>
    {e.items.map((t, k) => (
      <div key={k} style={{ height: 48, display: 'flex', alignItems: 'center', padding: '0 18px', fontSize: 15.5, color: p.text, background: state.pressed === i && state.item === k ? `rgba(127,127,127,${0.2 * state.press})` : 'transparent', ...one }}>{t}</div>
    ))}
  </div>
);

const Dialog = ({ e, p, state, i }) => (
  <div style={{ width: '100%', height: '100%', borderRadius: 24, background: p.dark ? '#2a2d31' : '#ffffff', boxShadow: '0 10px 30px rgba(0,0,0,0.35)', padding: '24px 22px 0', display: 'flex', flexDirection: 'column' }}>
    {e.title ? <div style={{ fontSize: 20, fontWeight: 600, color: p.text, marginBottom: 10 }}>{e.title}</div> : null}
    {e.text ? <div style={{ fontSize: 15, lineHeight: 1.45, color: p.sub }}>{e.text}</div> : null}
    <div style={{ flex: 1 }} />
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, height: 60, alignItems: 'center', marginRight: -6 }}>
      {e.items.map((t, k) => (
        <div key={k} style={{ width: 96, height: 44, borderRadius: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 600, color: p.accent, background: state.pressed === i && state.item === k ? `${p.accent}${Math.round(40 * state.press).toString(16).padStart(2, '0')}` : 'transparent', ...one }}>{t}</div>
      ))}
    </div>
  </div>
);

const Keyboard = ({ p, k }) => {
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: KEYBOARD_H + GESTURE, background: p.dark ? '#1b1d20' : '#e9ecef', transform: `translateY(${(1 - k) * (KEYBOARD_H + GESTURE)}px)`, padding: '10px 4px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      {rows.map((r, j) => (
        <div key={j} style={{ display: 'flex', justifyContent: 'center', gap: 5 }}>
          {r.split('').map((c) => <div key={c} style={{ width: 30, height: 42, borderRadius: 6, background: p.dark ? '#34373b' : '#ffffff', color: p.text, fontSize: 17, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c}</div>)}
        </div>
      ))}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 5 }}>
        <div style={{ width: 210, height: 42, borderRadius: 6, background: p.dark ? '#34373b' : '#ffffff' }} />
      </div>
    </div>
  );
};

const StatusBar = ({ p }) => (
  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: STATUS, display: 'flex', alignItems: 'center', padding: '0 18px', fontSize: 13, fontWeight: 600, color: p.text, background: p.bg }}>
    <div style={{ flex: 1 }}>12:30</div>
    <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
      <Icon name="Signal" size={14} color={p.text} />
      <Icon name="Wifi" size={14} color={p.text} />
      <Icon name="Battery" size={16} color={p.text} />
    </div>
  </div>
);

/* ---------- the timeline of one scene ---------- */

/** Frames (inside the visual) of the scroll, the tap and the zoom, from the voice length. */
function plan(v, lay, voiceFrames, frames) {
  const el = v.target >= 0 ? v.screen.elements[v.target] : null;
  const b = el ? lay.box[v.target] : null;
  const visH = lay.bottom - STATUS;
  const maxScroll = Math.max(0, lay.total - lay.bottom);
  let scroll = 0;
  if (b && !b.fixed && b.y + b.h > lay.bottom - 8) scroll = Math.min(maxScroll, Math.max(0, b.y + b.h / 2 - (STATUS + visH * 0.55)));
  else if (!b && v.action === 'scroll') scroll = Math.min(maxScroll, visH * 0.5);
  if (v.action === 'scroll' && !b && !scroll) scroll = 0;
  const scrollFrom = 12;
  const scrollTo = scroll ? scrollFrom + 22 : scrollFrom;
  const touch = el && ['tap', 'toggle', 'type', 'hold', 'scroll'].includes(v.action);
  const tap = Math.round(Math.min(Math.max(voiceFrames * 0.5, scrollTo + 24), Math.max(scrollTo + 24, voiceFrames - 8)));
  const end = frames; // the scene's frames inside the visual
  return { el, b, scroll, scrollFrom, scrollTo, touch, tap, end };
}

export const PhoneVisual = ({ visual: v, voiceFrames, frames, start = 6 }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = frame - start;
  const portrait = H > W;
  const p = { ...palette(v.screen.dark, v.screen.accent), dark: v.screen.dark };
  const lay = layout(v.screen);
  const P = plan(v, lay, voiceFrames - start, frames - start);
  const T = theme();

  // where the phone sits on the frame
  // portrait: the callout sits between the scene counter (top right) and the phone; the captions below it
  const devH = portrait ? H * 0.5 : H * 0.86;
  const s = devH / (SH + 2 * BEZEL);
  const devW = (SW + 2 * BEZEL) * s;
  const devX = portrait ? (W - devW) / 2 : W * 0.3 - devW / 2;
  const devY = portrait ? H * 0.235 : H * 0.06;

  // scrolling, and the keyboard lifting the list when typing low on the screen
  const sc = P.scroll * ease(clamp01((t - P.scrollFrom) / (P.scrollTo - P.scrollFrom || 1)));
  const typing = v.action === 'type' && P.el;
  const kb = typing ? ease(clamp01((t - P.tap - 2) / 8)) : 0;
  const lift = typing && !P.b.fixed ? Math.max(0, P.b.y + P.b.h - P.scroll - (SH - KEYBOARD_H - GESTURE - 12)) * kb : 0;
  const shift = sc + lift;

  // the target on the screen now (dp), then on the frame (px)
  const r0 = P.el ? targetRect(P.el, lay.box[v.target], v.item) : null;
  const r = r0 ? { ...r0, y: lay.box[v.target].fixed ? r0.y : r0.y - shift } : null;
  const cx = r ? devX + (BEZEL + r.x + r.w / 2) * s : devX + devW / 2;
  const cy = r ? devY + (BEZEL + r.y + r.h / 2) * s : devY + devH / 2;

  // camera: lean in on the target, back out before the cut
  const Z = portrait ? 1.5 : 1.45;
  const zin = r ? ease(clamp01((t - (P.scrollTo + 2)) / Math.max(8, P.tap - 6 - (P.scrollTo + 2)))) : 0;
  const zout = r ? 1 - ease(clamp01((t - (P.end - 16)) / 14)) : 0;
  const zk = Math.min(zin, zout);
  const z = 1 + (Z - 1) * zk;
  const midX = portrait ? W / 2 : W * 0.3;
  const midY = devY + devH * 0.5;
  const dx = (midX - cx) * 0.35 * zk;
  const dy = (midY - cy) * 0.35 * zk;

  // what the tap changes
  const after = clamp01((t - P.tap) / 6);
  const state = { pressed: -1, press: 0, item: v.item, flip: -1, k: 0, typing: -1, typed: null, caret: false, tab: null };
  if (P.touch && t >= P.tap) {
    const k = P.el.kind;
    if (v.action === 'toggle' || (v.action === 'tap' && (k === 'toggle' || k === 'check'))) Object.assign(state, { flip: v.target, k: after });
    else if ((k === 'tabs' || k === 'navbar') && v.item !== undefined) state.tab = { i: v.target, to: v.item, k: after };
    else if (typing) {
      const g = graphemes(v.text || '');
      const n = Math.max(0, Math.min(g.length, Math.floor((t - P.tap - 8) / 2)));
      Object.assign(state, { typing: v.target, typed: g.slice(0, n).join(''), caret: Math.floor(t / 15) % 2 === 0 || n < g.length });
    }
    if (!typing) Object.assign(state, { pressed: v.target, press: 1 - clamp01((t - P.tap - 4) / 12) });
  }
  if (typing && t >= P.tap) Object.assign(state, { typing: v.target, typed: state.typed ?? '' });

  // screen slides in (not when the step before showed this same screen)
  const enter = v.cont ? 1 : ease(clamp01(t / 9));
  const spot = r && v.action !== 'scroll' ? clamp01((t - P.scrollTo) / 8) * (v.action === 'look' ? 1 : 1 - clamp01((t - P.tap - 2) / 8)) : 0;
  const pulse = 0.5 + 0.5 * Math.sin(t / 4);

  // the finger
  const fin = P.touch && r ? clamp01((t - (P.tap - 14)) / 12) : 0;
  const finOut = P.touch ? 1 - clamp01((t - P.tap - 10) / 8) : 0;
  const fx = r ? interpolate(ease(fin), [0, 1], [SW * 0.85, r.x + r.w / 2]) : 0;
  const fy = r ? interpolate(ease(fin), [0, 1], [SH + 60, r.y + r.h / 2]) : 0;
  const press = t >= P.tap && t < P.tap + 6 ? 0.82 : 1;
  const ripple = clamp01((t - P.tap) / 14);
  const holdRing = v.action === 'hold' ? clamp01((t - P.tap) / 20) : 0;

  const flowEls = v.screen.elements.map((e, i) => ({ e, i, b: lay.box[i] })).filter((x) => !x.b.fixed);
  const nav = lay.nav >= 0 ? v.screen.elements[lay.nav] : null;
  const fabI = v.screen.elements.findIndex((e) => e.kind === 'fab');
  const overI = v.screen.elements.findIndex((e) => e.kind === 'menu' || e.kind === 'dialog');
  // A menu or dialog open on the screenshot while the step taps something else (the ⋮ button behind it): that tap
  // is what opens it, since nothing behind an open menu can be tapped. It stays away until the tap, then pops in.
  const opens = overI >= 0 && P.touch && v.target !== overI;
  const over = overI < 0 ? 0 : opens ? clamp01((t - P.tap - 3) / 6) : 1;

  // the callout: step badge and the instruction, above the phone (portrait) or beside it (landscape)
  const cp = pop(t, fps, 4, 14);
  const fs = portrait ? fitSize(v.callout || '', 64, 22, 0.62) : fitSize(v.callout || '', 70, 18, 0.62);

  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: devX, top: devY, width: devW, height: devH, transformOrigin: `${cx - devX}px ${cy - devY}px`, transform: `translate(${dx}px, ${dy}px) scale(${z})` }}>
        {/* the phone body */}
        <div style={{ position: 'absolute', inset: 0, borderRadius: 50 * s, background: '#0d0e10', boxShadow: `0 ${30 * s}px ${60 * s}px rgba(0,0,0,0.45), inset 0 0 0 ${2 * s}px #3a3d42` }} />
        <div style={{ position: 'absolute', left: BEZEL * s, top: BEZEL * s, width: SW, height: SH, transform: `scale(${s})`, transformOrigin: '0 0', borderRadius: 38, overflow: 'hidden', background: p.bg, fontFamily: bodyFont() }}>
          <div style={{ position: 'absolute', inset: 0, transform: `translateX(${(1 - enter) * 40}px)`, opacity: 0.35 + 0.65 * enter }}>
            {/* the list */}
            <div style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: SH - lay.bottom, overflow: 'hidden' }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: -shift }}>
                {flowEls.map(({ e, i, b }) => (
                  <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: b.y, height: b.h }}>
                    <Element e={e} i={i} p={p} state={state} />
                  </div>
                ))}
              </div>
            </div>
            {nav ? <div style={{ position: 'absolute', left: 0, right: 0, top: SH - GESTURE - NAV_H }}><NavBar e={nav} i={lay.nav} p={p} state={state} /></div> : null}
            {fabI >= 0 ? (
              <div style={{ position: 'absolute', left: lay.box[fabI].x, top: lay.box[fabI].y, width: lay.box[fabI].w, height: 56 }}>
                <Fab e={v.screen.elements[fabI]} p={p} pressed={state.pressed === fabI ? state.press : 0} />
              </div>
            ) : null}
            {over > 0 ? (
              <>
                <div style={{ position: 'absolute', inset: 0, background: v.screen.elements[overI].kind === 'dialog' ? `rgba(0,0,0,${0.45 * over})` : 'transparent' }} />
                <div style={{ position: 'absolute', left: lay.box[overI].x, top: lay.box[overI].y, width: lay.box[overI].w, height: lay.box[overI].h, opacity: over, transform: `scale(${0.9 + 0.1 * over})`, transformOrigin: v.screen.elements[overI].kind === 'menu' ? '100% 0' : '50% 50%' }}>
                  {v.screen.elements[overI].kind === 'menu' ? <Menu e={v.screen.elements[overI]} p={p} state={state} i={overI} /> : <Dialog e={v.screen.elements[overI]} p={p} state={state} i={overI} />}
                </div>
              </>
            ) : null}
            {typing ? <Keyboard p={p} k={kb} /> : null}
            <StatusBar p={p} />
            <div style={{ position: 'absolute', bottom: 5, left: SW / 2 - 55, width: 110, height: 5, borderRadius: 3, background: p.text, opacity: 0.35 }} />
          </div>

          {/* spotlight: the screen dims around the target, which gets a pulsing ring */}
          {spot > 0 && r ? (
            <div style={{ position: 'absolute', left: r.x + 2, top: r.y + 2, width: r.w - 4, height: r.h - 4, borderRadius: 14, boxShadow: `0 0 0 1200px rgba(0,0,0,${0.38 * spot})`, border: `3px solid ${p.accent}`, opacity: spot, outline: `${2 + 4 * pulse}px solid ${p.accent}44` }} />
          ) : null}

          {/* the finger, its ripple and (long press) its ring */}
          {fin > 0 && finOut > 0 && r ? (
            <div style={{ position: 'absolute', left: fx - 22, top: fy - 22, width: 44, height: 44, opacity: finOut }}>
              {ripple > 0 && ripple < 1 ? <div style={{ position: 'absolute', left: 22 - 40 * ripple - 6, top: 22 - 40 * ripple - 6, width: 80 * ripple + 12, height: 80 * ripple + 12, borderRadius: '50%', border: `3px solid ${p.accent}`, opacity: 1 - ripple }} /> : null}
              {holdRing > 0 ? (
                <svg width={64} height={64} style={{ position: 'absolute', left: -10, top: -10 }}>
                  <circle cx={32} cy={32} r={28} fill="none" stroke={p.accent} strokeWidth={4} strokeDasharray={`${176 * holdRing} 176`} transform="rotate(-90 32 32)" />
                </svg>
              ) : null}
              <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.72)', border: '2.5px solid rgba(30,30,30,0.55)', boxShadow: '0 4px 12px rgba(0,0,0,0.35)', transform: `scale(${press})` }} />
            </div>
          ) : null}
        </div>
        {/* camera notch */}
        <div style={{ position: 'absolute', left: devW / 2 - 6 * s, top: (BEZEL + 8) * s, width: 12 * s, height: 12 * s, borderRadius: '50%', background: '#050506' }} />
      </div>

      {v.callout || v.badge ? (
        <div
          style={{
            position: 'absolute',
            ...(portrait ? { left: W * 0.05, right: W * 0.05, top: H * 0.125, height: H * 0.1, justifyContent: 'center' } : { left: W * 0.56, right: W * 0.05, top: H * 0.22, height: H * 0.46, justifyContent: 'flex-start', flexDirection: 'column', alignItems: 'flex-start' }),
            display: 'flex',
            alignItems: portrait ? 'center' : 'flex-start',
            gap: portrait ? 26 : 30,
            opacity: clamp01(cp),
            transform: `translateY(${(1 - Math.min(1, cp)) * 30}px)`,
          }}
        >
          {v.badge ? (
            <div style={{ flexShrink: 0, minWidth: portrait ? 104 : 130, height: portrait ? 104 : 130, padding: '0 18px', borderRadius: portrait ? 52 : 65, background: T.accents[0], color: T.onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: headFont(), fontSize: portrait ? 58 : 72, boxShadow: T.shadow }}>
              {v.badge}
            </div>
          ) : null}
          {v.callout ? (
            <div style={{ background: T.surface, color: T.text, fontFamily: headFont(), fontSize: fs, lineHeight: 1.3, padding: portrait ? '22px 34px' : '28px 38px', borderRadius: T.radius ?? 18, boxShadow: T.shadow, maxWidth: portrait ? W * 0.74 : '100%' }}>
              {v.callout}
            </div>
          ) : null}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
