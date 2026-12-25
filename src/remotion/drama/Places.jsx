import React from 'react';
import { headFont } from '../shared';
import { lineLook, LinePlace } from './Line';

/*
 * The places of a drama, drawn in a W x H "world" (the frame size): wall, floor and the furniture of a Bangladeshi
 * home, school or street. The world is painted well past its edges so a camera that zooms in or pushes never shows
 * a gap. Furniture sits to the sides; the middle stays clear for the people. `night` dims the room and puts the
 * moon in the window. Pure function of the props.
 */

const WOOD = '#9a6a43';
const WOOD_D = '#7a5233';
const CREAM = '#fbf6ea';

/** A window with the iron grill every Dhaka flat has; dark blue with a moon at night. */
const Window = ({ x, y, w, h, night }) => (
  <g>
    <rect x={x - 10} y={y - 10} width={w + 20} height={h + 20} rx={6} fill={CREAM} />
    <rect x={x} y={y} width={w} height={h} fill={night ? '#16244a' : '#bfe3f2'} />
    {night ? <circle cx={x + w * 0.7} cy={y + h * 0.3} r={Math.min(w, h) * 0.12} fill="#f6efc6" /> : <circle cx={x + w * 0.25} cy={y + h * 0.3} r={Math.min(w, h) * 0.1} fill="#fff3b0" />}
    {night ? [0.2, 0.45, 0.85].map((k, i) => <circle key={i} cx={x + w * k} cy={y + h * (0.15 + i * 0.1)} r={3} fill="#fffbe0" />) : null}
    {!night ? <path d={`M ${x} ${y + h * 0.75} Q ${x + w * 0.3} ${y + h * 0.6} ${x + w * 0.6} ${y + h * 0.72} T ${x + w} ${y + h * 0.7} L ${x + w} ${y + h} L ${x} ${y + h} Z`} fill="#86c27a" /> : null}
    {Array.from({ length: 5 }).map((_, i) => <rect key={i} x={x + ((i + 1) * w) / 6 - 3} y={y} width={6} height={h} fill="#4a4f57" />)}
    <rect x={x} y={y + h / 2 - 3} width={w} height={6} fill="#4a4f57" />
  </g>
);

/** A wall calendar with a landscape photo, like the free ones from the local shop. */
const Calendar = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={0} y={0} width={110} height={150} fill="#ffffff" stroke="#d4cfc2" strokeWidth={3} />
    <rect x={8} y={8} width={94} height={52} fill="#7cc0d8" />
    <path d="M 8 60 L 40 34 L 60 50 L 80 30 L 102 60 Z" fill="#4f9a5a" />
    <rect x={8} y={64} width={94} height={10} fill="#c0392b" />
    {Array.from({ length: 20 }).map((_, i) => <rect key={i} x={12 + (i % 5) * 18} y={82 + Math.floor(i / 5) * 15} width={10} height={6} fill="#9b958a" />)}
  </g>
);

const CeilingFan = ({ x, y, t }) => {
  const a = (t * 37) % 120;
  return (
    <g>
      <rect x={x - 4} y={y - 300} width={8} height={300} fill="#6b6b6b" />
      <g transform={`translate(${x} ${y}) scale(1 0.28)`}>
        {[0, 120, 240].map((r) => <rect key={r} x={-12} y={-180} width={24} height={170} rx={10} fill="#8b8f96" transform={`rotate(${a + r})`} />)}
      </g>
      <ellipse cx={x} cy={y} rx={30} ry={16} fill="#6b6f76" />
    </g>
  );
};

const Shelf = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={0} y={0} width={220} height={300} fill={WOOD_D} />
    {[0, 1, 2].map((r) => (
      <g key={r}>
        <rect x={10} y={20 + r * 95} width={200} height={80} fill="#5e3f27" />
        {Array.from({ length: 7 }).map((_, i) => (
          <rect key={i} x={16 + i * 27} y={30 + r * 95 + (i % 3) * 6} width={22} height={70 - (i % 3) * 6} fill={['#c0392b', '#2f6f8f', '#e0a62d', '#4f7d4a', '#8d63c9'][(i + r) % 5]} />
        ))}
      </g>
    ))}
  </g>
);

const Lamp = ({ x, y, on, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {on ? <ellipse cx={30} cy={120} rx={160} ry={90} fill="rgba(255,230,150,0.25)" /> : null}
    <path d="M 0 0 L 70 0 L 90 60 L -20 60 Z" fill="#f1f1ee" />
    <rect x={30} y={60} width={8} height={90} fill="#555" />
    <rect x={0} y={148} width={70} height={12} rx={4} fill="#555" />
  </g>
);

const Books = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    {['#c0392b', '#2f6f8f', '#e0a62d', '#4f7d4a', '#8d63c9'].map((c, i) => <rect key={i} x={(i % 2) * 8} y={-24 * (i + 1)} width={150 - i * 6} height={22} rx={3} fill={c} />)}
  </g>
);

/** Wall, floor and furniture for one place. `bed`: false leaves the bedroom's own bed out, when the shot brings the one somebody lies in. */
export const Place = ({ name, W, H, night = false, t = 0, bed = true }) => {
  if (lineLook()) return <LinePlace name={name} W={W} H={H} night={night} />;
  const floorY = H * 0.74;
  const cx = W / 2;
  const portrait = H > W;
  // furniture sits at the edges: wide frames have room beside the people, tall frames above and behind them
  const left = portrait ? cx - W * 0.46 : cx - W * 0.44;
  const right = portrait ? cx + W * 0.46 : cx + W * 0.44;
  const wall = { home: '#e9dcc0', bedroom: '#d8cfe6', study: '#cfd9e8', kitchen: '#efe2c6', classroom: '#e6e0c8', office: '#e3e6ea', shop: '#eadfca', hospital: '#dcebe8', plain: '#e2d8c6' }[name] || '#e2d8c6';
  const floor = { classroom: '#b9ab8f', office: '#a7adb5', kitchen: '#c9b28f', hospital: '#b9c6c6' }[name] || '#c99f72';

  if (name === 'street' || name === 'coaching' || name === 'village') {
    const sky = night ? '#1b2546' : '#bfe3f2';
    return (
      <g>
        <rect x={-W} y={-H} width={W * 3} height={H * 3} fill={sky} />
        {name === 'village' ? (
          <g>
            <rect x={-W} y={floorY - 40} width={W * 3} height={H * 2} fill="#8fbf6a" />
            <path d={`M ${left - 60} ${floorY - 40} L ${left + 160} ${floorY - 220} L ${left + 380} ${floorY - 40} Z`} fill="#a5acb4" />
            <rect x={left - 30} y={floorY - 40} width={380} height={200} fill="#c9a66b" />
            <rect x={left + 120} y={floorY + 20} width={80} height={140} fill={WOOD_D} />
            <rect x={right - 30} y={floorY - 360} width={30} height={360} fill="#7a5233" />
            <path d={`M ${right - 15} ${floorY - 360} q -120 -40 -180 30 M ${right - 15} ${floorY - 360} q 120 -40 180 30 M ${right - 15} ${floorY - 360} q -60 -80 -100 -100 M ${right - 15} ${floorY - 360} q 60 -80 100 -100`} stroke="#3f8a4a" strokeWidth={34} fill="none" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            {[-0.9, -0.55, -0.2, 0.2, 0.55, 0.9].map((k, i) => {
              const bw = W * 0.34;
              const bh = H * (0.42 + (i % 3) * 0.1);
              return (
                <g key={i}>
                  <rect x={cx + k * W * 0.6 - bw / 2} y={floorY - bh} width={bw} height={bh} fill={['#d9c9a8', '#c8b48f', '#e0d2b6'][i % 3]} />
                  {Array.from({ length: 8 }).map((_, j) => (
                    <rect key={j} x={cx + k * W * 0.6 - bw / 2 + 20 + (j % 2) * (bw / 2)} y={floorY - bh + 30 + Math.floor(j / 2) * 90} width={bw / 2 - 40} height={50} fill={night ? '#ffe9a3' : '#9fc6d6'} opacity={0.9} />
                  ))}
                </g>
              );
            })}
            <rect x={-W} y={floorY} width={W * 3} height={H * 2} fill="#8f8a84" />
            <rect x={-W} y={floorY} width={W * 3} height={18} fill="#b5b0a8" />
          </g>
        )}
        {name === 'coaching' ? (
          // a coaching centre's front: the yellow admission banner over a stair door
          <g>
            <rect x={cx - W * 0.42} y={floorY - H * 0.5} width={W * 0.84} height={H * 0.5} fill="#e9e2d2" />
            <rect x={cx - W * 0.38} y={floorY - H * 0.47} width={W * 0.76} height={H * 0.12} rx={8} fill="#f5c42e" stroke="#c0392b" strokeWidth={6} />
            <text x={cx} y={floorY - H * 0.395} textAnchor="middle" fontFamily={headFont()} fontSize={H * 0.045} fill="#c0392b">ভর্তি চলছে!</text>
            <rect x={cx - W * 0.26} y={floorY - H * 0.38} width={W * 0.52} height={H * 0.028} rx={6} fill="#1f3c88" />
            <text x={cx} y={floorY - H * 0.359} textAnchor="middle" fontFamily={headFont()} fontSize={H * 0.018} fill="#ffffff">কোচিং সেন্টার</text>
            <rect x={cx - W * 0.12} y={floorY - H * 0.3} width={W * 0.24} height={H * 0.3} fill="#4b4f57" />
            {Array.from({ length: 6 }).map((_, i) => <rect key={i} x={cx - W * 0.12} y={floorY - H * 0.04 * (i + 1)} width={W * 0.24} height={8} fill="#6b6f76" />)}
          </g>
        ) : null}
      </g>
    );
  }

  return (
    <g>
      <rect x={-W} y={-H} width={W * 3} height={H * 3} fill={wall} />
      <rect x={-W} y={floorY} width={W * 3} height={H * 2} fill={floor} />
      <rect x={-W} y={floorY - 14} width={W * 3} height={14} fill="rgba(0,0,0,0.08)" />
      {portrait && name !== 'plain' && name !== 'classroom' ? <CeilingFan x={cx + W * 0.18} y={H * 0.1} t={t} /> : null}
      {name === 'home' ? (
        <g>
          <Window x={right - 300} y={H * 0.2} w={260} h={300} night={night} />
          <Calendar x={left + 30} y={H * 0.24} />
          <rect x={left - 40} y={floorY - 120} width={330} height={150} rx={20} fill="#7d4f8a" />
          <rect x={left - 40} y={floorY - 200} width={330} height={90} rx={20} fill="#946aa1" />
        </g>
      ) : null}
      {name === 'bedroom' ? (
        <g>
          <Window x={left + 20} y={H * 0.2} w={240} h={280} night={night} />
          <Calendar x={right - 150} y={H * 0.26} />
          {/* the bed with its printed sheet */}
          {bed ? <g>
          <rect x={right - 420} y={floorY - 160} width={480} height={190} rx={10} fill={WOOD} />
          <rect x={right - 410} y={floorY - 190} width={460} height={90} rx={14} fill="#b8324a" />
          {Array.from({ length: 6 }).map((_, i) => <circle key={i} cx={right - 380 + i * 76} cy={floorY - 146} r={14} fill="#f3c74e" opacity={0.85} />)}
          <rect x={right - 400} y={floorY - 230} width={140} height={50} rx={22} fill="#f6efe2" />
          </g> : null}
        </g>
      ) : null}
      {name === 'study' ? (
        <g>
          <Window x={right - 290} y={H * 0.18} w={250} h={260} night={night} />
          <Shelf x={left} y={floorY - 470} s={1} />
          <rect x={cx - W * 0.5} y={floorY - 30} width={W} height={26} fill={WOOD} />
          <rect x={cx - W * 0.5} y={floorY - 4} width={W} height={H} fill={WOOD_D} />
          <Lamp x={right - 170} y={floorY - 190} on={night} />
          <Books x={left + 30} y={floorY - 30} />
        </g>
      ) : null}
      {name === 'kitchen' ? (
        <g>
          <Window x={cx - 140} y={H * 0.16} w={280} h={220} night={night} />
          <rect x={-W} y={floorY - 170} width={W * 3} height={170} fill="#d8cdb8" />
          <rect x={-W} y={floorY - 190} width={W * 3} height={22} fill="#a99f8d" />
          <rect x={left + 10} y={floorY - 240} width={200} height={50} rx={8} fill="#3b3f46" />
          <ellipse cx={left + 70} cy={floorY - 250} rx={56} ry={14} fill="#555a62" />
          <path d={`M ${right - 200} ${floorY - 196} q 60 -90 120 0 Z`} fill="#c9a24a" />
        </g>
      ) : null}
      {name === 'classroom' ? (
        <g>
          <rect x={cx - W * 0.42} y={H * 0.16} width={W * 0.84} height={H * 0.2} rx={6} fill="#2f5d4a" stroke={WOOD} strokeWidth={14} />
          <path d={`M ${cx - W * 0.34} ${H * 0.22} l ${W * 0.3} 0 M ${cx - W * 0.34} ${H * 0.27} l ${W * 0.2} 0 M ${cx - W * 0.34} ${H * 0.32} l ${W * 0.36} 0`} stroke={CREAM} strokeWidth={6} opacity={0.7} strokeLinecap="round" />
          {[-1, 1].map((k) => (
            <g key={k}>
              <rect x={cx + k * W * 0.32 - 130} y={floorY - 80} width={260} height={24} fill={WOOD} />
              <rect x={cx + k * W * 0.32 - 120} y={floorY - 56} width={16} height={120} fill={WOOD_D} />
              <rect x={cx + k * W * 0.32 + 104} y={floorY - 56} width={16} height={120} fill={WOOD_D} />
            </g>
          ))}
        </g>
      ) : null}
      {name === 'office' ? (
        <g>
          <Window x={left + 20} y={H * 0.18} w={300} h={260} night={night} />
          <rect x={right - 260} y={H * 0.24} width={200} height={140} fill="#ffffff" stroke="#c9ccd2" strokeWidth={4} />
          {[0, 1, 2].map((i) => <rect key={i} x={right - 240} y={H * 0.24 + 30 + i * 32} width={150 - i * 30} height={12} fill={['#3b7bd4', '#c9ccd2', '#c9ccd2'][i]} />)}
          <rect x={cx - W * 0.5} y={floorY - 40} width={W} height={30} fill="#7b8794" />
        </g>
      ) : null}
      {name === 'hospital' ? (
        <g>
          <rect x={-W} y={floorY - H * 0.2} width={W * 3} height={H * 0.2} fill="#a9d0c8" />
          <rect x={-W} y={floorY - H * 0.2 - 10} width={W * 3} height={10} fill="#7fb3a9" />
          <Window x={right - 280} y={H * 0.22} w={240} h={260} night={night} />
          {/* the ward's sign: a red cross */}
          <rect x={left + 20} y={H * 0.24} width={150} height={150} rx={18} fill="#ffffff" stroke="#c9d6d4" strokeWidth={5} />
          <path d={`M ${left + 80} ${H * 0.24 + 28} h 30 v 32 h 32 v 30 h -32 v 32 h -30 v -32 h -32 v -30 h 32 Z`} fill="#d9483c" />
          {/* the saline stand */}
          <path d={`M ${left + 40} ${floorY} L ${left + 40} ${floorY - 620} L ${left + 90} ${floorY - 620}`} fill="none" stroke="#8b9499" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
          <rect x={left + 62} y={floorY - 606} width={56} height={96} rx={14} fill="#eaf6fb" stroke="#8fb9c9" strokeWidth={4} />
          <rect x={left + 66} y={floorY - 560} width={48} height={46} rx={10} fill="#a8d8ea" />
          <path d={`M ${left + 90} ${floorY - 510} Q ${left + 96} ${floorY - 380} ${left + 170} ${floorY - 330}`} fill="none" stroke="#8fb9c9" strokeWidth={5} />
        </g>
      ) : null}
      {name === 'shop' ? (
        <g>
          {[0, 1, 2].map((r) => (
            <g key={r}>
              <rect x={-W} y={H * 0.18 + r * 150} width={W * 3} height={12} fill={WOOD} />
              {Array.from({ length: 14 }).map((_, i) => <rect key={i} x={left - 100 + i * 90} y={H * 0.18 + r * 150 - 70} width={64} height={70} rx={6} fill={['#e0a62d', '#c0392b', '#4f9a5a', '#2f6f8f'][(i + r) % 4]} />)}
            </g>
          ))}
          <rect x={-W} y={floorY - 160} width={W * 3} height={40} fill={WOOD} />
          <rect x={-W} y={floorY - 120} width={W * 3} height={120} fill={WOOD_D} />
        </g>
      ) : null}
      {night ? <rect x={-W} y={-H} width={W * 3} height={H * 3} fill="rgba(10,14,40,0.38)" /> : null}
      {night && name === 'study' ? <ellipse cx={right - 140} cy={floorY - 60} rx={260} ry={160} fill="rgba(255,226,140,0.22)" /> : null}
    </g>
  );
};
