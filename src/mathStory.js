// Maths through stories (SCRIPT_MODE=mathstory, "গল্পে গল্পে গণিত"): a drama (same cast, shots, objects and places,
// src/dramaVisuals.js) whose hero needs one piece of maths to get out of trouble, drawn in the line-art looks.
//
// This file holds what the drama does not have: the maths shots (a worked sum, things to count, fractions, figures),
// the story rules, and the check that the maths is RIGHT. A wrong sum is never published: every plain equation on
// screen is worked out here, a second call solves the problem on its own, and the script is rewritten or refused.

const { toParts } = require('./examVisuals');

const MATH_KINDS = ['sum', 'count', 'parts', 'figure'];
// The things a count shot can draw (src/remotion/drama/MathShots.jsx draws each).
const THINGS = ['mango', 'apple', 'egg', 'ball', 'book', 'coin', 'note', 'fish', 'sweet', 'box', 'person', 'pencil', 'cup', 'flower'];
const FIGURES = ['rectangle', 'square', 'triangle', 'rightTriangle', 'circle', 'road'];
const PART_SHAPES = ['pie', 'bar'];
const LIMIT = { title: 26, line: 44, tex: 110, label: 14, answer: 26, lines: 5, groups: 6, each: 20, total: 40, parts: 2, cuts: 20, side: 12 };

let clipFn = null;
const clip = (v, max) => {
  if (!clipFn) clipFn = require('./graphics').clip; // required lazily: graphics.js requires dramaVisuals.js
  return clipFn(typeof v === 'number' ? String(v) : v, max);
};
const whole = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/** A line of text and $TeX$ as { text, parts }, or null when empty or too long to read (never cut: half a sum is a wrong sum). */
function mathLine(v) {
  const text = (typeof v === 'string' ? v : v && typeof v.text === 'string' ? v.text : '').replace(/\s+/g, ' ').trim();
  const shown = text.replace(/\\(frac|sqrt|times|div|text|left|right|cdot)/g, '').replace(/[${}\\]/g, '');
  if (!text || text.length > LIMIT.tex || shown.length > LIMIT.line) return null;
  return { text, parts: toParts(text) };
}

/** The maths shots, cleaned (null: dropped). src/dramaVisuals.js adds the person who stands beside the picture. */
const MATH_SHOT = {
  sum(s) {
    const lines = (Array.isArray(s.lines) ? s.lines : []).map(mathLine);
    if (!lines.length || lines.length > LIMIT.lines || lines.includes(null)) return null;
    return { kind: 'sum', title: clip(s.title, LIMIT.title), lines };
  },
  count(s) {
    const groups = (Array.isArray(s.groups) ? s.groups : []).slice(0, LIMIT.groups)
      .map((g) => (g && whole(g.n, 1, LIMIT.each) ? { n: g.n, label: clip(g.label, LIMIT.label) } : null));
    const total = groups.reduce((n, g) => n + (g ? g.n : 0), 0);
    if (!groups.length || groups.includes(null) || total > LIMIT.total) return null;
    return { kind: 'count', title: clip(s.title, LIMIT.title), thing: THINGS.includes(s.thing) ? s.thing : 'ball', groups, take: whole(s.take, 0, total) || 0, answer: clip(s.answer, LIMIT.answer) };
  },
  parts(s) {
    const parts = (Array.isArray(s.parts) ? s.parts : []).slice(0, LIMIT.parts)
      .map((p) => (p && whole(p.total, 1, LIMIT.cuts) && whole(p.shaded, 0, p.total) !== null ? { total: p.total, shaded: p.shaded, label: mathLine(p.label) } : null));
    if (!parts.length || parts.includes(null)) return null;
    return { kind: 'parts', title: clip(s.title, LIMIT.title), shape: PART_SHAPES.includes(s.shape) ? s.shape : 'pie', parts, answer: clip(s.answer, LIMIT.answer) };
  },
  figure(s) {
    if (!FIGURES.includes(s.shape)) return null;
    const sides = (Array.isArray(s.sides) ? s.sides : []).slice(0, 3).map((x) => clip(x, LIMIT.side));
    if (!sides.some(Boolean)) return null;
    return { kind: 'figure', title: clip(s.title, LIMIT.title), shape: s.shape, sides, answer: clip(s.answer, LIMIT.answer) };
  },
};

/* ---------- is the maths right? ---------- */

const BN = '০১২৩৪৫৬৭৮৯';
/** One side of an equation as a plain expression of digits and operators, or null when it is not one. */
function expression(side) {
  let t = side.replace(/[০-৯]/g, (d) => BN.indexOf(d));
  for (let i = 0; i < 4; i++) t = t.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))');
  t = t.replace(/\\text\s*\{[^{}]*\}/g, ' ').replace(/\\times|\\cdot|×|✕/g, '*').replace(/\\div|÷/g, '/').replace(/[−–]/g, '-').replace(/\\left|\\right|\$/g, '');
  t = t.replace(/(\d),(?=\d{2,3}(\D|$))/g, '$1').replace(/(\d),(?=\d{2},\d{3})/g, '$1');
  t = t.replace(/[ঀ-৥ৰ-৿।৳:\u200c\u200d]+/g, ' ').trim(); // units and words: টাকা, টি, মিটার
  if (/%/.test(t)) {
    if (/[+-]/.test(t)) return null; // "৫০০ - ২০%" is said, not sums
    t = t.replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)');
  }
  if (!t || !/\d/.test(t) || /[^\d+\-*/().\s]/.test(t) || /[\d)]\s+[\d(]/.test(t)) return null;
  return t;
}

/** The value of a plain expression (digits, + - * / and brackets), or null. A small parser: nothing is ever eval'd. */
function value(expr) {
  const tk = expr.match(/\d+(?:\.\d+)?|[+\-*/()]/g) || [];
  let i = 0;
  const atom = () => {
    if (tk[i] === '-') return i++, -atom();
    if (tk[i] === '(') {
      i++;
      const v = sum();
      if (tk[i++] !== ')') throw new Error('bracket');
      return v;
    }
    const n = Number(tk[i++]);
    if (Number.isNaN(n)) throw new Error('number');
    return n;
  };
  const product = () => {
    let v = atom();
    while (tk[i] === '*' || tk[i] === '/') v = tk[i++] === '*' ? v * atom() : v / atom();
    return v;
  };
  const sum = () => {
    let v = product();
    while (tk[i] === '+' || tk[i] === '-') v = tk[i++] === '+' ? v + product() : v - product();
    return v;
  };
  try {
    const v = sum();
    return i === tk.length && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/** The false equation in a line ("৩ × ১২ = ৩৫"), said in words, or null. Only sums it can work out are judged. */
function wrongSum(text) {
  const sides = String(text).split('=').map((x) => (/[≈<>≠]/.test(x) ? null : expression(x)));
  for (let i = 1; i < sides.length; i++) {
    const [left, right] = [sides[i - 1], sides[i]];
    if (!left || !right || !/[\d)]\s*[+\-*/]/.test(left)) continue; // "১ ডজন = ১২টি" is a fact, not a sum
    const [a, b] = [value(left), value(right)];
    if (a === null || b === null) continue;
    const decimals = (/^\s*\d+\.(\d+)\s*$/.exec(right) || ['', ''])[1].length; // a rounded answer is right to its last digit
    if (Math.abs(a - b) > (decimals ? 0.51 * 10 ** -decimals : 1e-9)) return `"${text}": ${left.trim()} is ${Number(a.toFixed(6))}, not ${right.trim()}`;
  }
  return null;
}

const shotsOf = (script) => (script.scenes || []).flatMap((s, i) => ((s && s.visual && s.visual.shots) || []).filter(Boolean).map((shot) => ({ scene: i + 1, shot })));

/** Every sum on screen that is wrong, and a script that shows no maths at all: [ 'scene 3: ...' ]. */
function sumProblems(script) {
  const out = [];
  const shots = shotsOf(script);
  const textOf = (t) => (typeof t === 'string' ? t : (t && t.text) || '');
  for (const { scene, shot } of shots) {
    // a line that starts with "=" goes on from the line above it
    const lines = [];
    for (const t of Array.isArray(shot.lines) ? shot.lines : []) {
      if (lines.length && /^\s*\$?\s*=/.test(textOf(t))) lines[lines.length - 1] += ` ${textOf(t)}`;
      else lines.push(textOf(t));
    }
    const texts = [...lines, ...(Array.isArray(shot.items) ? shot.items : []), shot.answer, shot.text, shot.say];
    for (const t of texts) {
      const bad = wrongSum(textOf(t));
      if (bad) out.push(`scene ${scene}: ${bad}`);
    }
    if (MATH_KINDS.includes(shot.kind) && !MATH_SHOT[shot.kind](shot)) out.push(`scene ${scene}: the "${shot.kind}" shot breaks its limits (missing fields or too long) and cannot be drawn`);
  }
  if (!shots.some(({ shot }) => shot.kind === 'sum' && MATH_SHOT.sum(shot))) out.push('no "sum" shot works the answer out on screen');
  return out;
}

const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    solution: { type: 'string' },
    problems: { type: 'array', items: { type: 'object', properties: { scene: { type: 'integer' }, wrong: { type: 'string' }, right: { type: 'string' } }, required: ['scene', 'wrong', 'right'] } },
  },
  required: ['solution', 'problems'],
};

const reviewPrompt = (script) => `You check the maths of a short story video before it is published to students. Be strict about the maths and ignore style.
First solve the story's problem yourself from the facts in the narration, step by step ("solution", short, in English). Then compare every number, unit, step, formula, figure and answer in the narration and on screen with your own.
List in "problems" only things that are definitely wrong or that contradict each other: a wrong result, a wrong formula or unit, a number in the voice that differs from the screen, a count or shaded part that does not match, a question that cannot be solved from what is given. The practice question at the end is meant to stay unanswered: only check it can be solved. A hero's mistaken guess that the story itself corrects later is not a problem. No problems: an empty list.

${(script.scenes || []).map((s, i) => `Scene ${i + 1}\nvoice: ${s.narration}\nscreen: ${JSON.stringify(((s.visual && s.visual.shots) || []).filter((x) => x && (MATH_KINDS.includes(x.kind) || x.say || x.text || x.items)).map(({ kind, title, lines, thing, groups, take, parts, shape, sides, answer, say, text, items }) => ({ kind, title, lines, thing, groups, take, parts, shape, sides, answer, say, text, items })))}`).join('\n')}`;

/** What is wrong with a maths-story script, [] when nothing: our own sums first, then a second solver's word. */
async function mathProblems(script, askJson) {
  const own = sumProblems(script);
  if (own.length) return own;
  const res = await askJson({ prompt: reviewPrompt(script), schema: REVIEW_SCHEMA, name: 'submit_review', description: 'Submit the maths review.', maxTokens: 4000 });
  return (Array.isArray(res && res.problems) ? res.problems : []).filter((p) => p && p.wrong).map((p) => `scene ${p.scene}: ${p.wrong}. Right: ${p.right}`);
}

/** Added to the script prompt when a draft's maths was wrong. */
const fixPrompt = (script, problems) => `

YOUR PREVIOUS DRAFT HAD MISTAKES. Write the whole script again, keeping what was good, with every one of these put right (in the voice AND on screen, and in every later number that depends on it):
${problems.map((p) => `- ${p}`).join('\n')}
The previous draft:
${JSON.stringify({ title: script.title, cast: script.cast, scenes: (script.scenes || []).map((s) => ({ narration: s.narration, visual: s.visual })) })}`;

/* ---------- the prompt ---------- */

const mathRules = (language, castAndShots) => `- MATHS STORY MODE ("গল্পে গল্পে গণিত"). An animated story from everyday Bangladeshi life in which the hero NEEDS one piece of maths, told by a warm narrator in short spoken sentences. By the end the viewer can do that maths. Teach exactly ONE idea, at the level the topic or the owner's instructions name (else class 5-8).
  1. Hook (first scene, under 8 seconds): the hero is stuck or about to lose something because of a number (a shopkeeper's offer, sharing a cake, a bus to catch, a field to fence). Ask the question the story will answer.
  2. The wrong guess: the hero or a friend answers by gut feeling, and it costs something small and funny.
  3. The idea: someone (dadi, a little sister, the shopkeeper, the teacher) shows WHY with real things first: a "count", "parts" or "figure" shot, before any formula.
  4. The working: a "sum" shot, one short step at a time, the voice saying each step as its line appears. Then the answer, clearly.
  5. The payoff: the hero uses it and wins the moment, with a line of dialogue to remember.
  6. Last scene: ONE practice question with new numbers, solved the same way, shown in a "sum" shot as a question with no answer; ask viewers to write the answer in the comments and to follow for the next story.
- THE MATHS MUST BE RIGHT. Choose friendly numbers, work the problem out before you write, and use the same numbers in the voice, in the bubbles and on screen. Give every fact needed to solve it. The people and events are invented; the maths and any real-world fact are not.
- Dialogue is quoted inside the narration ("দাদি বললেন, ...") and the same words go in the shot's "say" bubble, with that person as the speaker: every character has a voice of their own, so quote only words a person says aloud, always in double quotes. Keep scenes short: 1-2 sentences, 5-10 seconds each.
- COLOURS: this mode is drawn as line art with few colours. Give the main person "yellow", the second "black", the third "white", then "orange", "teal".
${castAndShots}
  MATHS SHOTS (kinds only this mode has; use one in at least half of the scenes, and people shots in between). They are drawn big on a card. Optional on each: "title" (max ${LIMIT.title} characters), and "who" + "mood" + "pose": a cast member who stands beside it and explains (pose point suits it).
  - {"kind":"sum","who":"dadi","pose":"point","title":"মোট দাম","lines":["১টি আম = ২০ টাকা","৬টি আম = ৬ × ২০","= ১২০ টাকা"]}: the working, 1-${LIMIT.lines} lines written one by one, the last one highlighted. Each line at most ${LIMIT.line} characters. Fractions, powers and roots go inside $...$ as TeX: "$\\\\frac{৩}{৪} \\\\times ২০ = ১৫$" (Bangla words stay outside the $). Use ${/bangla|bengali|বাংলা/i.test(language) ? 'Bangla digits and × ÷ − signs' : '× ÷ − signs'}.
  - {"kind":"count","thing":"mango","groups":[{"n":6,"label":"রাফি"},{"n":4,"label":"টুনি"}],"take":0,"answer":"মোট ১০টি"}: things to count in 1-${LIMIT.groups} groups (each 1-${LIMIT.each}, ${LIMIT.total} in all): equal groups for multiplying and sharing; "take" crosses out that many for subtraction. thing: ${THINGS.join('|')}.
  - {"kind":"parts","shape":"pie","parts":[{"total":4,"shaded":3,"label":"$\\\\frac{৩}{৪}$"}],"answer":"৪ ভাগের ৩ ভাগ"}: a fraction or a percentage as a cut cake (pie) or a strip (bar), 1-2 side by side to compare; total up to ${LIMIT.cuts}.
  - {"kind":"figure","shape":"rectangle","sides":["৮ মিটার","৫ মিটার"],"answer":"৪০ বর্গমিটার"}: a labelled drawing. shape and what "sides" holds: rectangle [length, width]; square [side]; triangle [base, height]; rightTriangle [base, height, hypotenuse]; circle [radius]; road [start, end, distance] (a journey, for speed and time). Each at most ${LIMIT.side} characters.
  "answer" (max ${LIMIT.answer} characters) appears last under the picture; leave it out while the question is still open.
`;

module.exports = { MATH_KINDS, MATH_SHOT, THINGS, FIGURES, LIMIT, wrongSum, sumProblems, mathProblems, fixPrompt, mathRules, reviewPrompt };
