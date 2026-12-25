import React from 'react';
import { AbsoluteFill, random } from 'remotion';
import { bodyFont, headFont } from '../shared';
import { Person } from './People';
import { Place } from './Places';

/*
 * The screens of a drama: a phone chat, a result list, an incoming call, a calendar, an exam paper, a notebook, a wall
 * clock and a full-screen line. Each fills the frame and animates from its own local frame `lf` over `dur` frames
 * (the shot's length), so the evidence builds while the voice talks. Text comes checked from src/dramaVisuals.js.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (lf, from, len) => clamp01((lf - from) / len) ** 0.6;
const BN = '০১২৩৪৫৬৭৮৯';
export const toBN = (s) => String(s).replace(/[0-9]/g, (d) => BN[d]);

/** Graphemes of a Bangla string (never split a conjunct or a vowel sign). */
const graphemes = (s) => {
  try {
    return [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(s)].map((g) => g.segment);
  } catch {
    return [...s];
  }
};

/** A drawn tick or cross (the render machine has no symbol font, so no ✓ characters). */
const Mark = ({ ok = true, size, color }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
    {ok ? <path d="M 6 22 L 16 32 L 36 8" fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /> : <path d="M 8 8 L 32 32 M 32 8 L 8 32" stroke={color} strokeWidth={6} strokeLinecap="round" />}
  </svg>
);

/* ---------- a phone ---------- */

const Phone = ({ W, H, children, bg = '#ffffff', time = '১০:৪৪' }) => {
  const portrait = H > W;
  const w = portrait ? W * 0.9 : H * 0.52;
  const h = portrait ? H * 0.86 : H * 0.94;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: portrait ? 'flex-start' : 'center', paddingTop: portrait ? H * 0.05 : 0, background: 'linear-gradient(180deg, #2a2733, #16151b)' }}>
      <div style={{ width: w, height: h, borderRadius: w * 0.07, background: '#0d0d10', padding: w * 0.022, boxShadow: '0 30px 80px rgba(0,0,0,0.55)' }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.055, overflow: 'hidden', background: bg, display: 'flex', flexDirection: 'column' }}>
          <div style={{ height: w * 0.07, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${w * 0.06}px`, fontFamily: bodyFont(), fontSize: w * 0.032, color: '#ffffff', background: 'rgba(0,0,0,0.0)', position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 }}>
            <span style={{ textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>{time}</span>
            <span style={{ display: 'inline-flex', gap: 6 }}>
              <span style={{ width: w * 0.05, height: w * 0.025, border: '2px solid #fff', borderRadius: 4 }} />
            </span>
          </div>
          {children(w * 0.956, h * 0.956)}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** A round face for a chat header or a call screen: the person's own close-up. */
export const Face = ({ who, size, t = 0 }) => (
  <svg width={size} height={size} viewBox="70 70 260 260" style={{ borderRadius: '50%', background: '#cfe8f3', flexShrink: 0 }}>
    {who ? <Person kind={who.kind} skin={who.skin} color={who.color} outfit={who.outfit} mood="neutral" t={t} seed={7} grown /> : null}
  </svg>
);

const Keyboard = ({ w, lf }) => {
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const key = w * 0.082;
  const hit = Math.floor(lf / 4) % 26; // the key "pressed" while the message is typed
  let n = 0;
  return (
    <div style={{ background: '#d3d6db', padding: `${w * 0.02}px ${w * 0.01}px ${w * 0.05}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: w * 0.018 }}>
      {rows.map((r, ri) => (
        <div key={ri} style={{ display: 'flex', gap: w * 0.012 }}>
          {[...r].map((c) => {
            const on = n++ === hit;
            return (
              <div key={c} style={{ width: key, height: key * 1.25, borderRadius: 8, background: on ? '#9aa0a8' : '#ffffff', boxShadow: '0 2px 0 #9aa0a8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif', fontSize: key * 0.48, color: '#222' }}>
                {c}
              </div>
            );
          })}
        </div>
      ))}
      <div style={{ width: w * 0.6, height: key * 1.1, borderRadius: 8, background: '#ffffff', boxShadow: '0 2px 0 #9aa0a8' }} />
    </div>
  );
};

/* ---------- chat ---------- */

export const ChatScreen = ({ s, W, H, lf, dur }) => {
  const n = s.messages.length;
  const typingStart = s.typing ? Math.round(dur * 0.55) : dur;
  const gap = Math.max(8, Math.min(26, Math.floor((typingStart - 6) / Math.max(1, n))));
  return (
    <Phone W={W} H={H} bg="#e9e1d6">
      {(w) => {
        const fs = w * 0.045;
        const typed = s.typing ? graphemes(s.typing).slice(0, Math.max(0, Math.floor((lf - typingStart) / 2))).join('') : '';
        return (
          <>
            <div style={{ background: '#0b6b5f', padding: `${w * 0.09}px ${w * 0.04}px ${w * 0.03}px`, display: 'flex', alignItems: 'center', gap: w * 0.03, color: '#fff' }}>
              <svg width={fs * 0.9} height={fs * 1.2} viewBox="0 0 20 30"><path d="M 15 4 L 5 15 L 15 26" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" /></svg>
              <Face who={s.who} size={w * 0.12} t={lf} />
              <div>
                <div style={{ fontFamily: headFont(), fontSize: fs * 1.15 }}>{s.name}</div>
                <div style={{ fontFamily: bodyFont(), fontSize: fs * 0.7, opacity: 0.8 }}>অনলাইন</div>
              </div>
            </div>
            <div style={{ flex: 1, padding: `${w * 0.04}px ${w * 0.035}px`, display: 'flex', flexDirection: 'column', gap: w * 0.025, justifyContent: 'flex-end' }}>
              {s.messages.map((m, i) => {
                const p = ease(lf, 4 + i * gap, 6);
                if (p <= 0) return null;
                return (
                  <div key={i} style={{ alignSelf: m.me ? 'flex-end' : 'flex-start', maxWidth: '78%', background: m.me ? '#d6f5c3' : '#ffffff', borderRadius: 18, borderTopRightRadius: m.me ? 4 : 18, borderTopLeftRadius: m.me ? 18 : 4, padding: `${fs * 0.45}px ${fs * 0.7}px`, boxShadow: '0 2px 2px rgba(0,0,0,0.12)', fontFamily: bodyFont(), fontSize: fs, color: '#1d1d1d', lineHeight: 1.35, opacity: p, transform: `translateY(${(1 - p) * 30}px) scale(${0.9 + 0.1 * p})`, transformOrigin: m.me ? 'right bottom' : 'left bottom' }}>
                    {m.text}
                    {m.me ? <span style={{ marginLeft: 10 }}><Mark size={fs * 0.6} color="#4fa3e0" /><Mark size={fs * 0.6} color="#4fa3e0" /></span> : null}
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: w * 0.02, padding: `${w * 0.02}px ${w * 0.03}px` }}>
              <div style={{ flex: 1, background: '#ffffff', borderRadius: 999, padding: `${fs * 0.5}px ${fs * 0.8}px`, fontFamily: bodyFont(), fontSize: fs, color: typed ? '#1d1d1d' : '#9aa09c', minHeight: fs * 1.4 }}>
                {typed || 'মেসেজ লিখুন'}
                {typed ? <span style={{ opacity: Math.floor(lf / 8) % 2 ? 1 : 0, color: '#0b6b5f' }}>|</span> : null}
              </div>
              <div style={{ width: w * 0.11, height: w * 0.11, borderRadius: '50%', background: '#0b6b5f' }} />
            </div>
            <Keyboard w={w} lf={lf} />
          </>
        );
      }}
    </Phone>
  );
};

/* ---------- results ---------- */

export const ResultsScreen = ({ s, W, H, lf, dur }) => {
  const stampAt = Math.round(dur * 0.5);
  const sp = clamp01((lf - stampAt) / 5);
  return (
    <Phone W={W} H={H} bg="#f3f4f7">
      {(w) => {
        const fs = w * 0.042;
        return (
          <>
            <div style={{ background: '#1f3c88', padding: `${w * 0.12}px ${w * 0.05}px ${w * 0.05}px`, color: '#fff' }}>
              <div style={{ fontFamily: headFont(), fontSize: fs * 1.35, lineHeight: 1.3 }}>{s.header}</div>
              {s.sub ? <div style={{ fontFamily: bodyFont(), fontSize: fs * 0.8, opacity: 0.85, marginTop: 6 }}>{s.sub}</div> : null}
            </div>
            <div style={{ margin: w * 0.04, background: '#ffffff', borderRadius: 16, boxShadow: '0 4px 14px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
              <div style={{ display: 'flex', padding: `${fs * 0.6}px ${fs * 0.8}px`, fontFamily: bodyFont(), fontSize: fs * 0.75, color: '#7a7f8c', borderBottom: '2px solid #eceef2' }}>
                <span style={{ width: '22%' }}>রোল</span>
                <span style={{ flex: 1 }}>নাম</span>
                <span>ফলাফল</span>
              </div>
              {s.rows.map((r, i) => {
                const p = ease(lf, 2 + i * 3, 5);
                const marked = i === s.mark;
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', padding: `${fs * 0.65}px ${fs * 0.8}px`, fontFamily: bodyFont(), fontSize: fs, color: '#22252c', background: marked ? '#dff6e7' : 'transparent', borderBottom: '2px solid #f1f2f5', opacity: p }}>
                    <span style={{ width: '22%', color: '#7a7f8c', fontSize: fs * 0.85 }}>{toBN(3100 + Math.floor(random(`roll-${i}`) * 899))}</span>
                    <span style={{ flex: 1 }}>{r.name}</span>
                    <span style={{ color: r.ok ? '#1f9d55' : '#d63a31', fontSize: fs * 0.85 }}>{r.ok ? 'উত্তীর্ণ' : 'অনুত্তীর্ণ'} {r.ok ? <Mark size={fs * 0.8} color="#1f9d55" /> : null}</span>
                  </div>
                );
              })}
            </div>
            {s.verdict && sp > 0 ? (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: w * 0.06 }}>
                <div style={{ fontFamily: headFont(), fontSize: fs * 1.6, color: s.pass ? '#1f9d55' : '#d63a31', border: `6px solid ${s.pass ? '#1f9d55' : '#d63a31'}`, borderRadius: 14, padding: `${fs * 0.3}px ${fs * 1}px`, transform: `rotate(-8deg) scale(${2.2 - 1.2 * sp})`, opacity: sp, background: 'rgba(255,255,255,0.85)' }}>
                  {s.verdict}
                </div>
              </div>
            ) : null}
          </>
        );
      }}
    </Phone>
  );
};

/* ---------- incoming call ---------- */

export const IncomingScreen = ({ s, W, H, lf }) => {
  const portrait = H > W;
  const buzz = Math.floor(lf / 2) % 8 < 4 ? Math.sin(lf * 2.1) * 6 : 0;
  const pw = portrait ? W * 0.5 : H * 0.42;
  const ph = pw * 2.05;
  const first = graphemes(s.name)[0] || '';
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, #8a5a37, #5c3a22)', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(95deg, rgba(0,0,0,0.06) 0 6px, transparent 6px 40px)' }} />
      <div style={{ width: pw, height: ph, marginTop: portrait ? -H * 0.12 : 0, borderRadius: pw * 0.12, background: '#111216', padding: pw * 0.04, transform: `rotate(${-6 + buzz * 0.4}deg) translateX(${buzz}px)`, boxShadow: '0 40px 60px rgba(0,0,0,0.5)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: pw * 0.09, background: 'linear-gradient(180deg, #1f3c5a, #0f1c2c)', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: ph * 0.14, color: '#fff' }}>
          <div style={{ width: pw * 0.36, height: pw * 0.36, borderRadius: '50%', background: '#e8734a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: headFont(), fontSize: pw * 0.2 }}>{first}</div>
          <div style={{ fontFamily: headFont(), fontSize: pw * 0.11, marginTop: pw * 0.08, textAlign: 'center', padding: '0 10px' }}>{s.name}</div>
          <div style={{ fontFamily: bodyFont(), fontSize: pw * 0.06, opacity: 0.75, marginTop: 8 }}>{s.status || 'কল করছে...'}</div>
          <div style={{ marginTop: 'auto', marginBottom: ph * 0.1, display: 'flex', gap: pw * 0.25 }}>
            <div style={{ width: pw * 0.2, height: pw * 0.2, borderRadius: '50%', background: '#e5484d' }} />
            <div style={{ width: pw * 0.2, height: pw * 0.2, borderRadius: '50%', background: '#30c46b', transform: `scale(${1 + 0.08 * Math.sin(lf / 3)})` }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- paper things ---------- */

const Paper = ({ W, H, children, rotate = -2, bg = '#fffdf7', lined = false }) => {
  const portrait = H > W;
  // tall frames keep the paper above the subtitles
  const w = portrait ? W * 0.84 : H * 0.9;
  const h = portrait ? H * 0.56 : H * 0.84;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, #7b5638, #4e3422)', alignItems: 'center', justifyContent: portrait ? 'flex-start' : 'center', paddingTop: portrait ? H * 0.07 : 0 }}>
      <div style={{ position: 'relative', width: w, height: h, background: bg, transform: `rotate(${rotate}deg)`, boxShadow: '0 24px 50px rgba(0,0,0,0.45)', borderRadius: 6, overflow: 'hidden', backgroundImage: lined ? `repeating-linear-gradient(180deg, transparent 0 ${h * 0.07 - 2}px, #b9d3ea ${h * 0.07 - 2}px ${h * 0.07}px)` : 'none' }}>
        {children(w, h)}
      </div>
    </AbsoluteFill>
  );
};

const WEEK = ['শনি', 'রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র'];

export const CalendarScreen = ({ s, W, H, lf, dur }) => (
  <Paper W={W} H={H} rotate={-1.5}>
    {(w, h) => {
      const cell = w / 7;
      const fs = cell * 0.32;
      const each = Math.max(2, Math.min(6, Math.floor((dur * 0.7) / Math.max(1, s.marks.length))));
      return (
        <>
          <div style={{ height: h * 0.06, background: '#c0392b' }} />
          <div style={{ fontFamily: headFont(), fontSize: fs * 2.2, textAlign: 'center', color: '#2a221a', padding: `${h * 0.03}px 0 ${h * 0.02}px` }}>{s.month}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', fontFamily: bodyFont(), fontSize: fs, color: '#7a6f62', textAlign: 'center', paddingBottom: 8 }}>
            {WEEK.map((d, i) => <span key={d} style={{ color: i === 6 ? '#c0392b' : undefined }}>{d}</span>)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', rowGap: h * 0.008 }}>
            {Array.from({ length: 35 }).map((_, i) => {
              const day = i - 1; // the month starts on the second column
              const real = day >= 1 && day <= 31;
              const k = s.marks.indexOf(day);
              const p = k >= 0 ? clamp01((lf - 4 - k * each) / 4) : 0;
              return (
                <div key={i} style={{ position: 'relative', height: cell * 0.82, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: headFont(), fontSize: fs * 1.25, color: i % 7 === 6 ? '#c0392b' : '#2a221a' }}>
                  {real ? toBN(day) : ''}
                  {p > 0 ? (
                    <div style={{ position: 'absolute', inset: '8%', border: '4px solid #d63a31', borderRadius: 8, color: '#d63a31', fontFamily: headFont(), fontSize: fs * 0.95, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,240,235,0.9)', transform: `rotate(${-10 + (k % 3) * 6}deg) scale(${1.8 - 0.8 * p})`, opacity: p }}>
                      {s.stamp || <Mark ok={false} size={fs * 1.2} color="#d63a31" />}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      );
    }}
  </Paper>
);

export const ScoreScreen = ({ s, W, H, lf, dur }) => {
  const swap = s.from ? Math.round(dur * 0.45) : 0;
  const shown = s.from && lf < swap ? s.from : s.score;
  const ring = clamp01((lf - (s.from ? swap : 4)) / 10);
  const cross = s.from ? clamp01((lf - swap + 8) / 6) : 0;
  return (
    <Paper W={W} H={H} rotate={2}>
      {(w, h) => {
        const fs = w * 0.045;
        return (
          <div style={{ padding: `${h * 0.06}px ${w * 0.08}px` }}>
            <div style={{ fontFamily: headFont(), fontSize: fs * 1.7, color: '#2a221a' }}>{s.title}</div>
            <div style={{ fontFamily: bodyFont(), fontSize: fs * 0.85, color: '#7a6f62', marginTop: 6 }}>পূর্ণমান: {s.total}</div>
            <svg width={w * 0.34} height={w * 0.34} viewBox="0 0 100 100" style={{ position: 'absolute', right: w * 0.07, top: h * 0.05 }}>
              <path d="M 50 8 A 42 42 0 1 1 49.9 8" fill="none" stroke="#d63a31" strokeWidth={5} strokeLinecap="round" strokeDasharray="264" strokeDashoffset={264 * (1 - ring)} />
              <text x={50} y={54} textAnchor="middle" fontFamily={headFont()} fontSize={30} fill="#d63a31">{shown}</text>
              <path d="M 28 64 L 72 64" stroke="#d63a31" strokeWidth={3} />
              <text x={50} y={84} textAnchor="middle" fontFamily={bodyFont()} fontSize={16} fill="#d63a31">{s.total}</text>
              {cross > 0 && lf < swap ? <path d={`M 24 30 L ${24 + 52 * cross} ${30 + 40 * cross}`} stroke="#222" strokeWidth={5} strokeLinecap="round" /> : null}
            </svg>
            <div style={{ marginTop: h * 0.1 }}>
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: h * 0.035 }}>
                  <span style={{ fontFamily: bodyFont(), fontSize: fs, color: '#2a221a' }}>{toBN(i + 1)}.</span>
                  <div style={{ height: 6, borderRadius: 3, width: `${40 + random(`ln-${i}`) * 45}%`, background: '#c9bfa6' }} />
                  <Mark ok={random(`ok-${i}`) > 0.35} size={fs} color={random(`ok-${i}`) > 0.35 ? '#1f9d55' : '#d63a31'} />
                </div>
              ))}
            </div>
          </div>
        );
      }}
    </Paper>
  );
};

export const NotebookScreen = ({ s, W, H, lf, dur }) => {
  const each = Math.max(4, Math.floor((dur * 0.75) / Math.max(1, s.items.length + 1)));
  return (
    <Paper W={W} H={H} rotate={-2} lined>
      {(w, h) => {
        const fs = w * 0.055;
        const titleP = ease(lf, 0, 6);
        return (
          <>
            <div style={{ position: 'absolute', left: w * 0.12, top: 0, bottom: 0, width: 3, background: '#e58a8a' }} />
            <div style={{ padding: `${h * 0.06}px ${w * 0.08}px 0 ${w * 0.17}px` }}>
              <div style={{ fontFamily: headFont(), fontSize: fs * 1.25, color: '#1f3c88', opacity: titleP, borderBottom: `4px solid #1f3c88`, display: 'inline-block', paddingBottom: 4 }}>{s.title}</div>
              <div style={{ marginTop: h * 0.05 }}>
                {s.items.map((it, i) => {
                  const p = ease(lf, each * (i + 1), 6);
                  const tick = i < s.ticks ? clamp01((lf - each * (i + 1) - 6) / 5) : 0;
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 18, height: h * 0.07 * 1.6, fontFamily: bodyFont(), fontSize: fs * Math.min(1, 25 / [...it].length), lineHeight: 1.15, color: '#203a6b', opacity: p }}>
                      <span>{toBN(i + 1)}.</span>
                      <span style={{ flex: 1 }}>{it}</span>
                      {tick > 0 ? (
                        <svg width={fs * 1.4} height={fs * 1.4} viewBox="0 0 40 40">
                          <path d="M 6 22 L 16 32 L 36 8" fill="none" stroke="#1f9d55" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="50" strokeDashoffset={50 * (1 - tick)} />
                        </svg>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        );
      }}
    </Paper>
  );
};

/* ---------- clock and line ---------- */

export const ClockScreen = ({ s, W, H, lf }) => {
  const [hh, mm] = s.time.split(':').map(Number);
  const size = Math.min(W, H) * 0.62;
  // the minute hand ticks the last minute in, so the clock is seen to arrive at the time
  const settle = clamp01(lf / 18);
  const minute = mm - (1 - settle) * 4;
  const mA = minute * 6;
  const hA = (hh % 12) * 30 + minute * 0.5;
  const portrait = H > W;
  return (
    <AbsoluteFill style={{ background: s.night ? 'radial-gradient(circle at 50% 38%, #3b3550, #17151f)' : 'radial-gradient(circle at 50% 38%, #efe6d6, #cdbfa6)', alignItems: 'center', justifyContent: portrait ? 'flex-start' : 'center', paddingTop: portrait ? H * 0.14 : 0 }}>
      <svg width={size} height={size} viewBox="0 0 200 200">
        <circle cx={100} cy={104} r={92} fill="rgba(0,0,0,0.25)" />
        <circle cx={100} cy={100} r={92} fill="#2b2b33" />
        <circle cx={100} cy={100} r={82} fill="#fbf8f0" />
        {Array.from({ length: 12 }).map((_, i) => (
          <text key={i} x={100 + Math.sin((i + 1) * (Math.PI / 6)) * 66} y={106 - Math.cos((i + 1) * (Math.PI / 6)) * 66} textAnchor="middle" fontFamily={headFont()} fontSize={16} fill="#2a221a">{toBN(i + 1)}</text>
        ))}
        <line x1={100} y1={100} x2={100 + Math.sin((hA * Math.PI) / 180) * 42} y2={100 - Math.cos((hA * Math.PI) / 180) * 42} stroke="#1d1d22" strokeWidth={7} strokeLinecap="round" />
        <line x1={100} y1={100} x2={100 + Math.sin((mA * Math.PI) / 180) * 62} y2={100 - Math.cos((mA * Math.PI) / 180) * 62} stroke="#1d1d22" strokeWidth={4.5} strokeLinecap="round" />
        <circle cx={100} cy={100} r={6} fill="#d63a31" />
      </svg>
      {s.label ? (
        <div style={{ marginTop: H * 0.04, fontFamily: headFont(), fontSize: Math.min(W, H) * 0.06, color: '#ffffff', background: '#1f5c46', padding: '12px 34px', borderRadius: 10, opacity: ease(lf, 6, 8) }}>{s.label}</div>
      ) : null}
    </AbsoluteFill>
  );
};

export const TextScreen = ({ s, W, H, lf }) => {
  const words = s.text.split(/\s+/).filter(Boolean);
  return (
    <AbsoluteFill style={{ background: '#0e0e12', alignItems: 'center', justifyContent: 'center', padding: `0 ${W * 0.1}px` }}>
      <div style={{ fontFamily: headFont(), fontSize: Math.min(W, H) * 0.075, color: '#fbf7ef', textAlign: 'center', lineHeight: 1.45 }}>
        {words.map((w, i) => {
          const p = ease(lf, 2 + i * 3, 8);
          return <span key={i} style={{ display: 'inline-block', marginRight: '0.28em', opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>{w}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- a video call on a laptop ---------- */

export const CallScreen = ({ s, W, H, lf }) => {
  const portrait = H > W;
  const lw = portrait ? W * 0.94 : W * 0.6;
  const lh = lw * 0.62;
  const top = portrait ? H * 0.2 : H * 0.12;
  const a = s.a;
  return (
    <AbsoluteFill>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Place name="study" W={W} H={H} night={s.night} t={lf} />
        <rect x={0} y={top + lh + 10} width={W} height={H} fill="#7a5233" />
        <rect x={(W - lw) / 2 - 16} y={top - 16} width={lw + 32} height={lh + 32} rx={22} fill="#1a1b20" />
        <svg x={(W - lw) / 2} y={top} width={lw} height={lh} viewBox={`0 0 ${lw} ${lh}`}>
          <Place name="bedroom" W={lw} H={lh} night={s.night} t={lf} />
          <g transform={`translate(${lw / 2 - 200 * (lh / 520)} ${lh * 0.06}) scale(${lh / 520})`}>
            <Person kind={a.kind} skin={a.skin} color={a.color} outfit={a.outfit} mood={a.mood} pose={a.pose} t={lf} seed={3} talking={lf % 60 < 40} gesture={1} grown />
          </g>
          <rect x={lw * 0.74} y={lh * 0.06} width={lw * 0.22} height={lh * 0.3} rx={10} fill="#3a3550" stroke="#ffffff" strokeWidth={3} />
          <rect x={lw * 0.36} y={lh * 0.82} width={lw * 0.28} height={lh * 0.13} rx={lh * 0.065} fill="rgba(0,0,0,0.55)" />
          <circle cx={lw * 0.42} cy={lh * 0.885} r={lh * 0.04} fill="#ffffff" opacity={0.8} />
          <circle cx={lw * 0.5} cy={lh * 0.885} r={lh * 0.04} fill="#ffffff" opacity={0.8} />
          <circle cx={lw * 0.58} cy={lh * 0.885} r={lh * 0.045} fill="#e5484d" />
        </svg>
        <path d={`M ${(W - lw) / 2 - 60} ${top + lh + 16} L ${(W + lw) / 2 + 60} ${top + lh + 16} L ${(W + lw) / 2 + 20} ${top + lh + 60} L ${(W - lw) / 2 - 20} ${top + lh + 60} Z`} fill="#c4c7ce" />
      </svg>
      {s.name ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: top + lh * 0.08, display: 'flex', justifyContent: 'flex-start', paddingLeft: (W - lw) / 2 + 24 }}>
          <div style={{ fontFamily: bodyFont(), fontSize: lw * 0.035, color: '#fff', background: 'rgba(0,0,0,0.55)', padding: '6px 16px', borderRadius: 8 }}>{s.name} · {toBN(Math.floor(lf / 30) + 12)}:{toBN(String(lf % 30 * 2).padStart(2, '0'))}</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

