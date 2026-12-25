import React from 'react';
import { lined, lineLook, LINE_INK, clothMap } from './Line';
import { APRON, Arm, BLAZER, BLUSH, CLOTH, DEFAULT_OUTFIT, FEMALE, GENJI, GREY, HAIR, HEM, INK, InkContext, isLittle, JEANS, LITTLE_HEAD, mouthShape, NAVY, OUT, OUTFITS, PANTS, seatColors, SHIRT_WHITE, SKIN, sleeveColor } from './People';

/*
 * A person seen from the side, for lying on the back: the back on the ground, the face to the sky. Drawn upright in the
 * 400 x 1000 box looking to the viewer's right, with the back along x = BACK; the caller turns it by -90 degrees, which
 * puts the head on the left and the face up. Every kind and outfit of ./People.jsx has its side view here (a baby
 * keeps its own drawing).
 */

export const BACK = 120;

const LONG = { saree: 944, burqa: 948, lungi: 944 };
const hemOf = (wear, kind) => LONG[wear] || HEM[wear] || (wear === 'salwar' && kind === 'hijabi' ? 900 : 780);

const ln = (ink) => ({ stroke: OUT, strokeWidth: ink, strokeLinejoin: 'round' });

const Mouth = ({ shape }) => {
  if (['o', 'open', 'wide', 'laugh', 'cry', 'wobble', 'small'].includes(shape)) {
    const h = { small: 5, open: 9, wide: 11, laugh: 11, o: 11 }[shape] || 7;
    return <path d={`M 268 ${234 - h * 0.6} Q 238 ${234 - h * 0.4} 242 ${234 + h * 0.4} Q 250 ${236 + h} 266 ${234 + h} Z`} fill="#7a2a2e" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
  }
  const dy = { smile: -8, smirk: -7, shy: -4, frown: 8, wavy: 5, tight: 2 }[shape] || 0; // the corner of the mouth
  return <path d={`M 266 234 Q 254 ${235 - dy * 0.3} 243 ${234 + dy}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
};

const Eye = ({ mood, blink, tone }) => {
  if (mood === 'sleep' || blink) return <path d="M 226 178 Q 238 189 250 180" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
  if (mood === 'happy' || mood === 'laugh' || mood === 'love') return <path d="M 226 182 Q 238 166 250 180" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
  if (lineLook()) return <ellipse cx={240} cy={178} rx={5.5} ry={mood === 'shocked' || mood === 'scared' ? 12 : 9} fill={LINE_INK} />;
  const h = mood === 'shocked' || mood === 'scared' ? 15 : 11;
  return (
    <g>
      <path d={`M 225 179 Q 238 ${179 - h * 1.5} 251 176 Q 240 ${179 + h} 225 179 Z`} fill="#ffffff" />
      <ellipse cx={244} cy={177} rx={5} ry={7} fill="#3a2418" />
      {mood === 'tired' || mood === 'sad' || mood === 'cry' ? <path d="M 224 179 Q 236 160 252 175 L 251 178 Q 238 172 224 179 Z" fill={tone} /> : null}
      <path d={`M 225 178 Q 238 ${mood === 'tired' ? 170 : 178 - h * 1.5} 252 175`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </g>
  );
};

const CAP = 'M 256 128 C 250 78 160 62 124 116 C 112 150 116 204 134 234';
const Hair = ({ kind, cloth, veil, ink }) => {
  const o = ln(ink);
  if (kind === 'mother' || kind === 'grandma' || kind === 'hijabi') {
    const c = kind === 'hijabi' ? veil || cloth[2] : cloth[0];
    return (
      <g>
        {kind === 'hijabi' ? null : <path d="M 257 134 Q 246 96 214 100 L 196 190 Q 214 142 257 134 Z" fill={kind === 'grandma' ? GREY : HAIR} {...o} />}
        <path d={kind === 'hijabi'
          ? 'M 256 122 C 242 66 158 60 122 116 C 106 170 110 250 118 344 Q 180 366 236 340 Q 250 306 240 274 Q 208 262 210 200 Q 212 140 256 122 Z'
          : 'M 244 104 C 226 60 156 62 122 116 C 106 170 110 250 118 340 Q 160 356 202 336 Q 212 300 196 262 Q 184 230 196 180 Q 206 124 244 104 Z'} fill={c} {...o} />
        {kind === 'hijabi' ? null : <path d="M 238 108 Q 202 128 190 180 Q 178 232 190 264 Q 204 300 196 334" fill="none" stroke={cloth[2]} strokeWidth={8} />}
      </g>
    );
  }
  if (FEMALE.includes(kind)) {
    return (
      <g>
        {kind === 'woman' ? <circle cx={150} cy={92} r={28} fill={HAIR} {...o} /> : null}
        <path d={`${CAP} L 160 250 Q 176 214 178 184 Q 188 146 214 138 Q 240 136 256 128 Z`} fill={HAIR} {...o} />
        {kind === 'girl' ? (
          // the braid lies along the near shoulder
          <g>
            {[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} cx={156 + (i % 2 ? 4 : -4)} cy={252 + i * 32} rx={18 - i} ry={21} fill={HAIR} {...o} strokeWidth={ink * 0.8} />)}
            <rect x={145} y={438} width={22} height={13} rx={4} fill={cloth[0]} />
          </g>
        ) : null}
        {kind === 'littlegirl' ? (
          <g>
            <path d="M 150 216 Q 132 260 152 296 Q 164 306 174 292 Q 186 252 168 216 Z" fill={HAIR} {...o} />
            <rect x={148} y={208} width={26} height={15} rx={6} fill={cloth[2]} {...o} />
          </g>
        ) : null}
      </g>
    );
  }
  const old = kind === 'grandpa';
  return (
    <g>
      <path d={`${CAP} Q 156 222 160 188 L 178 164 L 186 176 Q 192 142 216 136 Q 240 136 256 128 Z`} fill={old ? GREY : HAIR} {...o} />
      {old ? <path d="M 252 118 C 236 58 152 58 124 122 Q 184 142 252 118 Z" fill="#fbfaf6" {...o} /> : null}
    </g>
  );
};

/** What the clothes show from the side besides their colour: [y of a belt or sash, its colour]. */
const BELT = { shirt: [566, '#2a2522'], police: [560, '#17161b'], frock: [500, null], lungi: [526, null] };

const PersonSideDrawn = ({ kind = 'man', skin = '2', color = 'blue', outfit = '', mood = 'sleep', talking = false, t = 0, seed = 1, ink = 5, pillow = false }) => {
  const o = ln(ink);
  const [tone, toneShade] = SKIN[skin] || SKIN[2];
  const cloth = CLOTH[color] || CLOTH.blue;
  const female = FEMALE.includes(kind);
  const little = isLittle(kind);
  const chosen = OUTFITS.includes(outfit) ? outfit : DEFAULT_OUTFIT[kind] || 'shirt';
  const wear = chosen === 'teacher' && female ? (kind === 'hijabi' ? 'salwar' : 'saree') : chosen;
  const top = wear === 'burqa' ? cloth[0] : wear === 'school' ? (female ? NAVY : SHIRT_WHITE) : sleeveColor(wear, cloth, female);
  const sleeve = ['tshirt', 'lungi', 'frock', 'shopkeeper'].includes(wear) || (wear === 'shirt' && (kind === 'boy' || kind === 'man' || little)) ? 'short' : 'long';
  const hem = wear === 'school' && !female ? HEM.shirt : hemOf(wear, kind);
  const legs = wear === 'frock' ? tone : wear === 'salwar' && kind === 'hijabi' ? cloth[1] : seatColors(wear, cloth, female)[1];
  const shorts = little && wear === 'tshirt';
  const shoe = female || wear === 'lungi' ? tone : wear === 'panjabi' ? '#5a4033' : '#2a2522';
  const breathe = 1 + Math.sin(t / 12 + seed) * 0.012; // the chest rises, the back stays on the ground
  const blink = mood !== 'sleep' && (t + seed * 17) % 84 < 3;
  const head = wear === 'burqa' ? 'hijabi' : kind;
  const belt = BELT[wear === 'school' && !female ? 'shirt' : wear];
  const front = hem > 850 ? 216 : 226;
  const headAt = `${pillow ? `rotate(11 ${BACK + 40} 300)` : ''} ${little ? `translate(${BACK} 290) scale(${LITTLE_HEAD}) translate(${-BACK} -290)` : ''}`;
  return (
    <InkContext.Provider value={ink}>
      <g>
        {/* the far leg a little apart, then the near one: heels on the ground, toes up */}
        {[14, 0].map((dx) => (
          <g key={dx} transform={`translate(${dx} ${dx ? -10 : 0})`}>
            <path d="M 124 912 Q 118 962 134 966 L 214 964 Q 232 962 228 946 Q 222 934 188 934 L 170 912 Z" fill={shoe} {...o} />
            <path d="M 124 520 L 218 520 Q 218 640 196 720 Q 188 830 176 930 L 126 930 Q 118 780 122 700 Z" fill={shorts ? tone : legs} {...o} />
            {shorts ? <path d="M 122 540 L 220 540 Q 220 660 200 730 L 122 730 Z" fill={JEANS} {...o} /> : null}
          </g>
        ))}
        {/* neck */}
        <path d="M 146 232 L 214 252 Q 208 284 218 312 L 142 312 Z" fill={toneShade} {...o} />
        <g transform={`translate(${BACK} 0) scale(${breathe} 1) translate(${-BACK} 0)`}>
          {wear === 'lungi' ? <path d={`M 121 510 L 226 510 L ${front} ${hem} L 121 ${hem} Z`} fill={cloth[0]} {...o} /> : null}
          <path d={`M 142 294 Q 176 286 212 300 Q 236 330 236 390 Q 236 450 228 500 L ${wear === 'lungi' ? 226 : front} ${wear === 'lungi' ? 530 : hem} L 121 ${wear === 'lungi' ? 530 : hem} L 121 500 Q 116 400 122 326 Q 126 300 142 294 Z`} fill={wear === 'lungi' ? GENJI : top} {...o} />
          {/* the shade along the ground */}
          <path d={`M 124 330 Q 119 400 124 500 L 124 ${(wear === 'lungi' ? 530 : hem) - 4} L 146 ${(wear === 'lungi' ? 530 : hem) - 4} L 146 330 Z`} fill="rgba(0,0,0,0.1)" />
          {wear === 'lungi' ? [0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M 124 ${570 + i * 54} L 218 ${570 + i * 54}`} stroke={cloth[1]} strokeWidth={8} opacity={0.7} />) : null}
          {wear === 'saree' ? (
            <g>
              <path d="M 146 292 Q 184 286 212 300 L 236 380 L 231 520 L 124 560 L 124 470 Q 176 420 146 292 Z" fill={cloth[0]} {...o} />
              <path d="M 150 300 Q 182 420 126 480" fill="none" stroke={cloth[2]} strokeWidth={11} />
              <path d="M 126 928 L 213 928" stroke={cloth[2]} strokeWidth={26} />
            </g>
          ) : null}
          {wear === 'salwar' && kind !== 'hijabi' ? <path d="M 160 292 Q 200 288 214 302 Q 236 332 236 390 L 230 560 L 206 560 Q 214 400 160 292 Z" fill={cloth[2]} {...o} /> : null}
          {wear === 'suit' ? <path d="M 200 296 L 213 301 Q 236 332 236 390 L 231 470 Q 222 380 200 296 Z" fill={SHIRT_WHITE} {...o} /> : null}
          {wear === 'doctor' ? <path d={`M 200 296 L 213 301 Q 236 332 236 390 L 228 560 L 216 560 Q 224 400 200 296 Z`} fill={cloth[0]} {...o} /> : null}
          {wear === 'teacher' ? <path d="M 170 292 L 206 298 Q 236 330 236 390 L 226 588 L 121 588 L 121 440 Q 172 400 170 292 Z" fill={cloth[0]} {...o} /> : null}
          {wear === 'shopkeeper' ? <path d={`M 206 380 L 236 380 L 228 500 L ${front} ${hem - 14} L 150 ${hem - 14} L 160 480 Z`} fill={APRON} {...o} /> : null}
          {wear === 'panjabi' ? <path d="M 211 300 Q 232 330 234 400 L 222 400 Q 220 340 200 298 Z" fill={cloth[1]} /> : null}
          {wear === 'tshirt' ? <rect x={214} y={392} width={20} height={56} rx={6} fill={cloth[2]} opacity={0.85} /> : null}
          {belt ? <path d={`M 123 ${belt[0]} L 225 ${belt[0]}`} stroke={belt[1] || cloth[wear === 'frock' ? 2 : 1]} strokeWidth={14} /> : null}
        </g>
        <g transform={headAt}>
          <path d="M 150 252 C 122 232 116 192 120 158 C 122 106 162 86 200 87 C 240 89 257 114 256 146 Q 254 162 258 174 L 279 204 Q 281 214 264 215 L 262 222 Q 273 227 266 234 Q 272 241 263 246 Q 260 251 264 257 Q 262 274 240 274 Q 214 272 196 258 Z" fill={tone} {...o} />
          <ellipse cx={222} cy={216} rx={14} ry={9} fill={BLUSH} />
          <Eye mood={mood} blink={blink} tone={tone} />
          <path d={`M 224 ${mood === 'sad' || mood === 'cry' || mood === 'worried' || mood === 'tired' ? 156 : 151} Q 238 142 253 ${mood === 'angry' ? 157 : mood === 'sad' || mood === 'cry' ? 144 : 150}`} fill="none" stroke={kind === 'grandpa' || kind === 'grandma' ? '#9a948b' : HAIR} strokeWidth={6} strokeLinecap="round" />
          {mood === 'cry' ? <path d="M 230 186 Q 212 196 196 214" fill="none" stroke="rgba(140,205,255,0.9)" strokeWidth={8} strokeLinecap="round" /> : null}
          {kind === 'grandpa' ? <path d="M 180 204 Q 202 244 240 245 L 264 247 Q 274 284 248 330 Q 212 316 188 262 Z" fill="#f1efea" {...o} /> : null}
          <Mouth shape={mouthShape(mood, talking, t, seed)} />
          {kind === 'father' || kind === 'grandpa' ? <path d="M 267 217 Q 246 214 236 227 Q 252 228 268 223 Z" fill={kind === 'father' ? HAIR : '#f1efea'} {...(kind === 'father' ? {} : { stroke: OUT, strokeWidth: 2 })} /> : null}
          <Hair kind={head} cloth={cloth} veil={wear === 'burqa' ? cloth[0] : null} ink={ink} />
          {head === 'mother' || head === 'grandma' || head === 'hijabi' ? null : (
            <g>
              <ellipse cx={184} cy={194} rx={12} ry={18} fill={toneShade} {...o} />
              {female ? <circle cx={184} cy={217} r={6} fill="#e8b93a" /> : null}
            </g>
          )}
          {chosen === 'teacher' ? <path d="M 228 162 L 252 162 Q 258 178 250 194 L 230 194 Q 222 178 228 162 Z M 224 174 L 190 178" fill="none" stroke={INK} strokeWidth={5} /> : null}
        </g>
        {/* the near arm, resting along the body */}
        <Arm pts={[[142, 312], [150, 446], [166, 566]]} cloth={top} tone={tone} sleeve={sleeve} side="l" />
      </g>
    </InkContext.Provider>
  );
};

export const PersonSide = lined(PersonSideDrawn, ({ color = 'blue' }, look) => clothMap(look, color, CLOTH[color] || CLOTH.blue, [JEANS, PANTS, NAVY, BLAZER, '#2f3d5c']));
