// Instant design (DESIGN_MODE=instant): after the script is written, Claude Code designs bespoke Remotion scene
// components for this one video, with the repo's skills and helpers to read. Each component is linted and
// compiled here; a scene whose file fails keeps its library visual, and a component that throws while rendering
// falls back the same way (Guard in src/remotion/Guard.jsx). So the design pass can only improve a video.
// The same pass may design the thumbnail (thumb.jsx): ThumbCard in src/remotion/Thumbnail.jsx renders it the same way.
const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const { log } = require('./util');
const { COLORS: THUMB_COLORS } = require('./thumbnail');

const REMOTION_DIR = path.join(__dirname, 'remotion');
const EMPTY_SCENES = path.join(REMOTION_DIR, 'customEmpty.js');
const DESIGN_DIR = 'design'; // inside the video's work folder
const MAX_SCENES = 12; // bespoke components per video (the rest keep their library visual)
const MAX_BYTES = 40000; // per component

/* ---------- what a component may do ---------- */

// Packages the composition already ships with. `yt/...` is an alias for src/remotion (helpers, Panel, fonts).
const IMPORT_OK = /^(react|remotion|@remotion\/(transitions|lottie|three|google-fonts|paths|shapes|noise|motion-blur)(\/[\w./-]+)?|three(\/[\w./-]+)?|@react-three\/fiber|lucide-react|yt\/(?![\w./-]*\.\.)[\w./-]+|\.\/[\w.-]+)$/;

// Each entry: [name, regex]. Anything that is not a pure function of the frame, or that reaches out of the sandbox.
const FORBIDDEN = [
  ['Math.random', /\bMath\.random\b/],
  ['Date', /\bnew Date\b|\bDate\.now\b/],
  ['performance.now', /\bperformance\.now\b/],
  ['timers', /\b(setTimeout|setInterval|requestAnimationFrame|requestIdleCallback)\s*\(/],
  ['useFrame', /\buseFrame\b/],
  ['network', /\b(fetch|XMLHttpRequest|WebSocket|navigator\.sendBeacon)\b/],
  ['dynamic code', /\b(eval|Function)\s*\(|\brequire\s*\(|\bimport\s*\(/],
  ['node/process', /\bprocess\.\w+|\bchild_process\b|\bglobalThis\.\w+\s*=/],
  ['storage', /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/],
  ['css animation', /@keyframes|\banimation\s*:|\btransition\s*:/],
  ['emoji character', /\p{Extended_Pictographic}/u],
  ['remote url', /https?:\/\//],
];

/** Problems with one component's source ([] = clean). Pure text checks; the compile check is separate. */
function lintSource(src) {
  const problems = [];
  if (Buffer.byteLength(src, 'utf8') > MAX_BYTES) problems.push(`file over ${MAX_BYTES} bytes`);
  if (!/export\s+default\b/.test(src)) problems.push('no default export');
  for (const m of src.matchAll(/^\s*import\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm)) {
    if (!IMPORT_OK.test(m[1])) problems.push(`import not allowed: ${m[1]}`);
  }
  for (const [name, re] of FORBIDDEN) if (re.test(src)) problems.push(`uses ${name}`);
  return problems;
}

/** Compile error message for one source, or null when esbuild accepts it. */
function compileError(src, file) {
  try {
    require('esbuild').transformSync(src, { loader: 'jsx', jsx: 'automatic', sourcefile: file, logLevel: 'silent' });
    return null;
  } catch (e) {
    const m = e.errors && e.errors[0];
    return m ? `${m.text} (line ${m.location ? m.location.line : '?'})` : e.message;
  }
}

/** Lint + compile one named file of the design folder; pushes the problems onto `item`. Returns true when clean. */
function checkFile(dir, file, item) {
  if (!/^[\w-]+\.jsx$/.test(file)) item.problems.push('file name must be <name>.jsx inside the design folder');
  if (item.problems.length) return false;
  let src;
  try {
    src = fs.readFileSync(path.join(dir, file), 'utf8');
  } catch {
    item.problems.push('file missing');
    return false;
  }
  item.problems.push(...lintSource(src));
  const ce = compileError(src, file);
  if (ce) item.problems.push(`does not compile: ${ce}`);
  return item.problems.length === 0;
}

/**
 * Read and check manifest.json + the files it names. Returns { scenes: { [index]: { file, full } }, thumb: { file } | null, report: [...] }.
 * manifest: {"scenes": {"3": {"file": "scene-3.jsx", "full": false, "note": "..."}}, "thumb": {"file": "thumb.jsx"}} (a bare string is also a file).
 */
function readDesign(dir, sceneCount) {
  const report = [];
  const scenes = {};
  let thumb = null;
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  } catch (e) {
    return { scenes, thumb, report: [{ problem: `manifest.json: ${e.message}` }] };
  }
  const entries = Object.entries((manifest && manifest.scenes) || {}).slice(0, MAX_SCENES);
  for (const [key, raw] of entries) {
    const i = Number(key);
    const entry = typeof raw === 'string' ? { file: raw } : raw || {};
    const file = String(entry.file || '');
    const item = { scene: i, file, ok: false, problems: [] };
    report.push(item);
    if (!Number.isInteger(i) || i < 0 || i >= sceneCount) item.problems.push('scene index out of range');
    if (!checkFile(dir, file, item)) continue;
    item.ok = true;
    scenes[i] = { file, full: Boolean(entry.full) };
  }
  if (manifest && manifest.thumb) {
    const entry = typeof manifest.thumb === 'string' ? { file: manifest.thumb } : manifest.thumb;
    const file = String((entry && entry.file) || '');
    const item = { thumb: true, file, ok: false, problems: [] };
    report.push(item);
    if (checkFile(dir, file, item)) {
      item.ok = true;
      thumb = { file };
    }
  }
  return { scenes, thumb, report };
}

/** Write index.jsx in the design folder: the map the composition imports as 'custom-scenes' (default) and the thumbnail (`thumb`). */
function writeIndex(dir, scenes, thumb = null) {
  const keys = Object.keys(scenes);
  const lines = keys.map((k, n) => `import S${n} from './${scenes[k].file}';`);
  if (thumb) lines.push(`import T from './${thumb.file}';`);
  lines.push(`export default { ${keys.map((k, n) => `'${k}': { Component: S${n}, full: ${scenes[k].full} }`).join(', ')} };`);
  lines.push(`export const thumb = ${thumb ? 'T' : 'null'};`);
  const file = path.join(dir, 'index.jsx');
  fs.writeFileSync(file, `${lines.join('\n')}\n`);
  return file;
}

/**
 * Remotion bundle() override: 'custom-scenes' resolves to this video's design index (or an empty map), and
 * 'yt/...' to src/remotion so bespoke components can import the shared helpers.
 */
function withCustomScenes(design) {
  const index = design && design.index && fs.existsSync(design.index) ? design.index : EMPTY_SCENES;
  return (config) => ({
    ...config,
    resolve: { ...(config.resolve || {}), alias: { ...((config.resolve && config.resolve.alias) || {}), 'custom-scenes$': index, yt: REMOTION_DIR } },
  });
}

/* ---------- the design pass ---------- */

const STAGE = {
  landscape: { width: 1920, height: 1080, top: 150, bottom: 250, tallTop: 90 },
  shorts: { width: 1080, height: 1920, top: 380, bottom: 600, tallTop: 260 },
};

/** Drama videos: the picture has to show what the voice says at that moment, with the cast the other scenes use. */
const dramaDesignRules = (isShort) => `
THIS IS A DRAMA. The rule above all others: at every moment the picture shows what the voice is saying at that moment: the same place, the same people, the same action, the right thing in the right hand.
- "words" in the brief gives the frame each word is spoken on. Time every reveal to its word: nothing appears, ticks, opens or changes before the voice says it (at most 4 frames early). A label that says the outcome ("it did not unlock") waits for those words.
- start is 0 here: scenes are hard cuts, so the place, the people or the device are already there on frame 0; only the details build up. Never an empty or near-empty first frame.
- A scene with "mustShow" has a moment the stock shots cannot show: design those FIRST, exactly as described.
- People scenes: the stock shots (the brief's "visual".shots: a = who, b = with, "at" = the word index the shot cuts in on) are right for talking and simple actions; leave them. Design one only when its action, contact or place is not what the stock shots draw. Then use the same cast: import { Person, PERSON_W, PERSON_H } from 'yt/drama/People' (props kind, skin, color, outfit, mood, pose, hold, talking, t, seed, flip, ink, copied from the shot's a / b; it draws in a 400 x 1000 box) and import { Place } from 'yt/drama/Places' (props name, W, H, night, t; a W x H world), so faces, clothes and rooms stay the same as in the other scenes. Someone lying down is seen from the side, the back on the surface and the face to the sky: import { PersonSide, BACK } from 'yt/drama/LieSide' (props kind, skin, color, outfit, mood, talking, t, seed, ink, pillow) inside transform="translate(x, surfaceY + BACK * s) scale(s) rotate(-90)" (head on the left, about 1000 x s long); never a front-view Person turned on its side. talking is true only during that person's own quoted words.
- A phone, a card or a list inside a story scene still belongs to the story: show whose hand holds it or where it lies when the sentence says so. A fact shown earlier (what was written on the card) appears the same way later.
- In a drama "full": true gives the component the WHOLE frame (${isShort ? '1080x1920' : '1920x1080'}, y from 0), not the stage above. Every scene with a place or people in it is full, its place filling the frame edge to edge like the stock shots. In a Place the floor begins at y = 0.74 x H: people stand, sit and lie ON it (feet between 0.76 and 0.82 x H), never in front of the wall above it. ${isShort ? 'The captions lie over y=1200 to y=1420: faces, hands and text stay above y=1180, feet and floor may be under them; keep the top 100 px free of text.' : 'The captions lie over the bottom 230 px: no faces, hands or text there.'}
- Without "full": ${isShort ? 'two-line captions reach a little into the bottom of the stage: keep its lowest 120 px free of text and important parts.' : 'keep the lowest 60 px of the stage free of text.'} There is no headline card in a drama.
`;

function designPrompt({ dir, isShort, fps, sceneCount, language, thumbnail = null, drama = false, whatIf = false }) {
  const st = isShort ? STAGE.shorts : STAGE.landscape;
  // the design folder is the agent's working directory: every path in the prompt is relative to it
  const owner = String(cfg.instructions || '').trim();
  const own = String(cfg.videoPrompt || '').trim();
  return `You are the motion designer for one ${isShort ? 'vertical Shorts' : 'landscape'} explainer video (${st.width}x${st.height}, ${fps} fps, ${language}).
The pipeline already has the narration, the voice, a design theme, captions, headlines, transitions and a library of stock graphics.
Your job: design bespoke Remotion scene components for the scenes where a made-for-this-sentence visual says more than the stock graphic, and write them to the current working directory (this folder: scene files and manifest.json at its top level).

Read first, in this order:
1. brief.json: the scenes (index, narration, headline, frames, seconds, the stock "visual" each scene falls back to), the theme (colours, fonts, family, motion) and the owner's notes.
2. ref/skills/remotion-scene-authoring/SKILL.md and reference.md: the house rules (determinism, Bangla text, CPU budget). ref/ is a read-only copy of the pipeline code for reference; never edit it.
3. ref/remotion/shared.js (helpers: theme(), accentFor(i), headFont(), bodyFont(), pop(frame, fps, delay, damping), fitSize, estWidth, isVox(), isReel(), halftone, cardStyle), ref/remotion/library/Panel.jsx, and two or three files in ref/remotion/library/ as examples of the house style (for example Bars.jsx, Figures.jsx, Report.jsx).

The contract for every component file (one scene per file, name it scene-<index>.jsx):
- export default a React function component. Props: { scene, accent, isShort, start, frames, voiceFrames, fps }. scene is the brief entry; accent is this scene's accent colour; start (= ${drama ? 0 : 6}) is the frame the visual should begin; frames is the scene length.
- It is rendered inside the stage: full width, between y=${st.top} and y=${st.height - st.bottom} (height ${st.height - st.top - st.bottom}px), centred with flexbox. The headline card (top) and the captions (bottom) are drawn by the pipeline: do not draw them, do not repeat the narration as text. ${drama ? 'With "full": true in the manifest the component gets the whole frame instead (see the drama rules below); the pipeline still draws the captions.' : `If a scene needs the whole frame, set "full": true in the manifest: then the stage runs from y=${st.tallTop} to y=${st.height - st.bottom} and the pipeline still draws the captions.`}
- Every pixel is a pure function of useCurrentFrame() (frames since the scene began) and props. Use pop() for springs and interpolate() with clamping. Randomness only through random('key') from remotion. No timers, no Date, no Math.random, no CSS animation or transition, no fetch, no assets or staticFile (nothing is in the public folder for you), no emoji characters (draw icons as SVG or lucide-react), no network.
- Imports allowed: react, remotion, @remotion/transitions, @remotion/lottie, @remotion/three, three, @react-three/fiber, lucide-react, @remotion/google-fonts/<Family>, and the helpers through the alias yt/ (for example import { theme, accentFor, pop, headFont, bodyFont, fitSize } from 'yt/shared'; import { Panel } from 'yt/library/Panel'). Nothing else; no relative paths outside the design folder.
- Use the theme: theme().text, .bg, .surface, .muted, .dark, .accents, headFont()/bodyFont() for all text, and the scene's accent for the one thing that matters. Match the brief's theme family: a Vox theme is flat and stepped, a reel theme is big type and cuts, the decode theme is a printed report (ink, red, halftone), ledger is a paper notebook. On-screen text is ${language}; keep it to a few words; use fitSize for long labels. Bangla digits for numbers when the language is Bangla.
- CPU budget: the renderer is software WebGL on 4 CPUs. No blur, no backdrop-filter, no large drop-shadows unless the theme is dark, at most one three.js scene in the whole video, SVG and CSS transforms for everything else. Keep each file under 300 lines.
- Each component must look finished at any frame from start to frames: enter in the first ~20 frames, keep moving gently, never go blank.
${drama ? dramaDesignRules(isShort) : ''}${whatIf ? require('./whatIf').designRules(isShort) : ''}
What to design (quality over quantity, at most ${Math.min(MAX_SCENES, sceneCount)} scenes, usually 4-7):
- Pick the scenes whose sentence has a specific picture in it: a mechanism, a comparison, a place, a process, a before/after, a number with meaning, a metaphor. Design that picture: diagrams that build step by step, labelled parts, flows with moving dots, split screens, maps, timelines with a twist, device mock-ups, typographic reveals of the key word, silhouettes in a situation.
- Skip scenes where the stock visual (see "visual" in the brief) already fits: hooks with an icon, plain lists, the subscribe scene. Vary the compositions across the video; never two similar scenes in a row.
- Everything must be truthful to the narration: no numbers or names that the sentence does not say.
${owner ? `- The channel owner's standing instructions (follow them): ${owner.replace(/\s*\n\s*/g, ' / ')}\n` : ''}${own ? `- The owner's request for this video (it comes first): ${own.replace(/\s*\n\s*/g, ' / ')}\n` : ''}
${thumbnail ? `The thumbnail (thumb.jsx, optional but worth it): the image people see before they decide to watch, and the video's first second. brief.json has "thumbnail": the hook text, its highlight words, tag, colour, and the library style it would get (${thumbnail.style}; see ref/remotion/Thumbnail.jsx for how the eight library styles look). Design one bespoke thumbnail for this video when you can beat that: a picture of the idea, not just type.
- export default a component with props { thumb, isShort, still, W, H, fps, landed }. thumb = the brief's thumbnail plus photoUrl, photo2Url, emojiUrl (image URLs, or null): use them with <Img src=...> from remotion; never staticFile or other files.
- Fill the whole frame (W x H). The hook text must be huge and readable at 20% size: at most 2 lines of plain words plus the highlight in a coloured box, font weight 800, use loadFont from '@remotion/google-fonts/AnekBangla' (or headFont() from yt/shared). On-screen text is ${language}; do not add words the hook does not have.
- still = true draws the finished image (the JPG). Otherwise it is the opening of the video: everything must have fully landed by frame \`landed\` (${32}) and then hold; animate with useCurrentFrame() only.
- Honest and bold: strong contrast, one focal point, no tiny details, no emoji characters, no watermarks or logos.
` : ''}
Write manifest.json right after your FIRST finished component and update it after every next one: when the time limit ends the pass, only the scenes listed in it are used. Its form:
{"scenes": {"3": {"file": "scene-3.jsx", "full": false, "note": "one line on the idea"}, ...}${thumbnail ? ', "thumb": {"file": "thumb.jsx", "note": "one line"}' : ''}}
When all are written, re-read each file against the contract (imports, default export, no forbidden calls, text in ${language}, fits the stage) and fix what you find. Finish with one line: how many scenes you designed. Do not run anything.`;
}

/** The narration's words with the frame each is spoken on, when the voice gave word timings. */
function wordFrames(s, fps) {
  const words = String(s.narration || '').split(/\s+/).filter(Boolean);
  return Array.isArray(s.wordTimes) && s.wordTimes.length === words.length ? words.map((w, i) => [w, Math.round(s.wordTimes[i] * fps)]) : undefined;
}

/**
 * Run the design pass for one video. scenes: the voiced scenes (narration, headline, visual, duration, frames when known).
 * Returns { dir, index, scenes: { [i]: { file, full } }, report } or null when nothing usable came out.
 */
async function designScenes({ script, scenes, theme, workDir, thumbnail = null, isShort = cfg.format === 'shorts', fps = cfg.fps, say = log }) {
  const { runAgent } = require('./llm');
  const dir = path.join(workDir, DESIGN_DIR);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  const drama = (scenes || []).some((s) => s.visual && s.visual.type === 'drama');
  const brief = {
    title: script.title,
    language: cfg.language,
    format: isShort ? 'shorts' : 'landscape',
    fps,
    theme: {
      id: theme.id, label: theme.label, mood: theme.mood, family: theme.family || 'default', motion: theme.motion, dark: Boolean(theme.dark),
      bg: theme.bg, surface: theme.surface, text: theme.text, muted: theme.muted, accents: theme.accents, onAccent: theme.onAccent,
      headingFont: theme.headingFont, bodyFont: theme.bodyFont, card: theme.card, caption: theme.caption,
    },
    ownerInstructions: String(cfg.instructions || '').trim() || null,
    videoPrompt: String(cfg.videoPrompt || '').trim() || null,
    // the checked thumbnail (src/thumbnail.js): what the hook says and the library style it would get
    thumbnail: thumbnail ? { style: thumbnail.style, text: thumbnail.text, highlight: thumbnail.highlight, tag: thumbnail.tag, number: thumbnail.number, left: thumbnail.left, right: thumbnail.right, emoji: thumbnail.emoji, color: thumbnail.color, colorHex: THUMB_COLORS[thumbnail.color] || THUMB_COLORS.yellow, photoScene: thumbnail.scene } : null,
    scenes: scenes.map((s, i) => {
      const seconds = Number(s.duration) || 0;
      const frames = s.frames || (seconds ? Math.round(seconds * fps) + 15 : null);
      return { index: i, narration: s.narration, headline: s.headline || '', seconds: seconds ? Number(seconds.toFixed(1)) : null, frames, visual: s.visual || null, broll: Boolean(s.broll), ...(drama ? { mustShow: s.mustShow || undefined, words: wordFrames(s, fps) } : {}) };
    }),
  };
  fs.writeFileSync(path.join(dir, 'brief.json'), JSON.stringify(brief, null, 2));
  // What the agent may read: a copy of the composition code and the two Remotion skills, inside its own folder
  // (the file tools are confined to the working directory, so the repo itself stays out of reach).
  fs.cpSync(REMOTION_DIR, path.join(dir, 'ref', 'remotion'), { recursive: true });
  for (const sk of ['remotion-scene-authoring', 'remotion-three-3d']) {
    const from = path.join(__dirname, '..', '.claude', 'skills', sk);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(dir, 'ref', 'skills', sk), { recursive: true });
  }

  const prompt = designPrompt({ dir, isShort, fps, sceneCount: scenes.length, language: cfg.language, thumbnail: brief.thumbnail, drama, whatIf: theme.id === 'paper-whatif' });
  const timeoutSec = Math.max(120, Math.round(cfg.designMinutes * 60));
  say(`Design: Claude is designing scenes (up to ${cfg.designMinutes} min)...`);
  const t0 = Date.now();
  let summary = '';
  let costUsd = null; // reported by Claude Code: billed on an API key, only an estimate at API prices on a Claude plan
  const billedTo = cfg.llmProvider === 'api' ? 'api-key' : 'claude-plan';
  try {
    const res = await runAgent({ prompt, cwd: dir, timeoutSec, maxTurns: 120 });
    summary = res.text || '';
    costUsd = res.costUsd;
  } catch (e) {
    say(`Design pass failed (${e.message}); using the library visuals`);
    // Nothing was written (the CLI could not start, say): no "rejected scene" noise. A timeout that left a manifest is still read.
    if (!fs.existsSync(path.join(dir, 'manifest.json'))) return null;
  }
  const design = readDesign(dir, scenes.length);
  const ok = Object.keys(design.scenes);
  const bad = design.report.filter((r) => !r.ok);
  for (const r of bad) say(`Design: ${r.thumb ? 'thumbnail' : `scene ${r.scene !== undefined ? r.scene + 1 : '?'}`} ${r.file || ''} rejected: ${(r.problems || [r.problem]).join('; ')}`);
  fs.writeFileSync(path.join(dir, 'design-report.json'), JSON.stringify({ summary, costUsd, billedTo, seconds: Math.round((Date.now() - t0) / 1000), report: design.report }, null, 2));
  say(`Design: ${ok.length} bespoke scene${ok.length === 1 ? '' : 's'}${design.thumb ? ' and the thumbnail' : ''} accepted${bad.length ? `, ${bad.length} rejected` : ''} in ${Math.round((Date.now() - t0) / 1000)}s${costUsd ? `, $${costUsd.toFixed(2)} (${billedTo})` : ''}`);
  if (!ok.length && !design.thumb) return null;
  const index = writeIndex(dir, design.scenes, design.thumb);
  return { dir, index, scenes: design.scenes, thumb: design.thumb, costUsd, billedTo, report: design.report };
}

module.exports = { designScenes, designPrompt, readDesign, lintSource, compileError, writeIndex, withCustomScenes, DESIGN_DIR, MAX_SCENES, IMPORT_OK };
