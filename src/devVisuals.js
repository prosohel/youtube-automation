// Developer scenes (SCRIPT_MODE=dev: programming, DevOps, cloud, databases, security...): the code, the terminal and the
// flow diagram a tech video needs. Checked here once, like the library graphics, so the stored script and the
// composition only ever see clean data; anything that fails becomes a plain icon. Drawn by src/remotion/dev.
//
// Code and commands are shown as given: plain printable ASCII, capped in lines and columns so they stay readable on a
// phone. The prompt tells Claude the limits; the checker cuts what is over and drops what is unusable.

const DEV_TYPES = ['codeBlock', 'terminal', 'flowDiagram'];

const LANGS = ['js', 'ts', 'python', 'bash', 'yaml', 'json', 'sql', 'go', 'java', 'html', 'css', 'docker', 'rust', 'c', 'cpp', 'php', 'text'];
const LANG_ALIASES = { javascript: 'js', node: 'js', nodejs: 'js', jsx: 'js', typescript: 'ts', tsx: 'ts', py: 'python', sh: 'bash', shell: 'bash', zsh: 'bash', yml: 'yaml', dockerfile: 'docker', golang: 'go', rs: 'rust', 'c++': 'cpp', plaintext: 'text', txt: 'text', toml: 'text', ini: 'text' };

const LIMIT = { codeLines: 10, codeCols: 44, termLines: 8, termCols: 48, nodes: 6, node: 16, focus: 4, file: 28, label: 60 };
const TERM_KINDS = ['cmd', 'out', 'err', 'ok'];

/** Printable ASCII only (tabs become two spaces), trailing spaces cut. Anything else is dropped: the mono font has no Bangla. */
const ascii = (s) => String(s == null ? '' : s).replace(/\t/g, '  ').replace(/[^\x20-\x7e]/g, '').replace(/\s+$/, '');

/** A line cut to `max` columns, with an ellipsis when it was longer. */
const cut = (s, max) => (s.length <= max ? s : `${s.slice(0, max - 1)}…`);

const lang = (v) => {
  const l = String(v == null ? '' : v).trim().toLowerCase();
  const m = LANG_ALIASES[l] || l;
  return LANGS.includes(m) ? m : 'text';
};

// Lazy: src/graphics.js requires this file, so clip (Bangla-safe) is fetched when first needed.
let clipFn = null;
const clip = (v, max) => {
  if (!clipFn) clipFn = require('./graphics').clip;
  return clipFn(v, max);
};

const CHECK = {
  codeBlock(v) {
    const raw = String(typeof v.code === 'string' ? v.code : '').replace(/\r\n?/g, '\n').split('\n').map(ascii);
    while (raw.length && !raw[0].trim()) raw.shift();
    while (raw.length && !raw[raw.length - 1].trim()) raw.pop();
    if (!raw.length || raw.length > LIMIT.codeLines) return null;
    const lines = raw.map((l) => cut(l, LIMIT.codeCols));
    if (!lines.some((l) => l.trim())) return null;
    const focus = [...new Set((Array.isArray(v.focus) ? v.focus : []).filter((n) => Number.isInteger(n) && n >= 1 && n <= lines.length))]
      .sort((a, b) => a - b)
      .slice(0, LIMIT.focus);
    const file = cut(ascii(v.file).trim(), LIMIT.file);
    const label = clip(v.label, LIMIT.label);
    return { type: 'codeBlock', lang: lang(v.lang), code: lines.join('\n'), ...(file ? { file } : {}), ...(focus.length ? { focus } : {}), ...(label ? { label } : {}) };
  },

  terminal(v) {
    if (!Array.isArray(v.lines) || v.lines.length < 1 || v.lines.length > LIMIT.termLines) return null;
    const lines = v.lines.map((l) => {
      const o = l && typeof l === 'object' ? l : {};
      // the stored form ({ k, t }, what this checker returns) is accepted again, so a stored script checks to itself
      const stored = TERM_KINDS.includes(o.k) && typeof o.t === 'string' && ascii(o.t).trim() ? o.k : null;
      const kind = stored || TERM_KINDS.find((k) => typeof o[k] === 'string' && ascii(o[k]).trim());
      return kind ? { k: kind, t: cut(ascii(stored ? o.t : o[kind]), LIMIT.termCols) } : null;
    });
    if (lines.includes(null) || !lines.some((l) => l.k === 'cmd')) return null;
    const file = cut(ascii(v.file).trim(), LIMIT.file);
    const label = clip(v.label, LIMIT.label);
    return { type: 'terminal', lines, ...(file ? { file } : {}), ...(label ? { label } : {}) };
  },

  flowDiagram(v) {
    if (!Array.isArray(v.items) || v.items.length < 2 || v.items.length > LIMIT.nodes) return null;
    const items = v.items.map((i) => clip(i, LIMIT.node));
    if (items.includes('')) return null;
    const highlight = Number.isInteger(v.highlight) && v.highlight >= 0 && v.highlight < items.length ? v.highlight : null;
    const label = clip(v.label, LIMIT.label);
    return { type: 'flowDiagram', items, ...(highlight !== null ? { highlight } : {}), ...(label ? { label } : {}) };
  },
};

/** One checked developer visual, or null. */
function checkDevVisual(v) {
  return v && CHECK[v.type] ? CHECK[v.type](v) : null;
}

/** The prompt lines that describe the developer scenes (SCRIPT_MODE=dev only). */
function devPrompt() {
  return `  Developer scenes (use them for the heart of the video: whenever the narration talks about code, a command or how parts connect, SHOW it):
  - {"type":"codeBlock","lang":"js","file":"server.js","code":"const app = express();\\napp.get('/', (req, res) => {\\n  res.send('hi');\\n});","focus":[2,3],"label":"একটা রুট"}: a code editor window. code: real, correct, runnable code or a config, at most ${LIMIT.codeLines} lines of at most ${LIMIT.codeCols} characters, plain ASCII (no Bangla inside the code; comments in English), lines separated by \\n. lang: one of ${LANGS.join(', ')}. file: optional file name (max ${LIMIT.file}). focus: optional 1-based line numbers (up to ${LIMIT.focus}) the narration is talking about right now: the other lines dim. label: optional caption in the video's language (max ${LIMIT.label}).
  - {"type":"terminal","file":"bash","lines":[{"cmd":"docker build -t app ."},{"out":"Successfully built 3f2a9c1"},{"cmd":"docker run -p 3000:3000 app"},{"ok":"Server listening on :3000"}],"label":"ইমেজ বানিয়ে চালানো"}: a terminal that types the commands. Each line has exactly one key: cmd (typed, shown after a $ prompt), out (plain output), ok (green success output) or err (red error output). 1-${LIMIT.termLines} lines, at most ${LIMIT.termCols} characters each, plain ASCII, at least one cmd. Only real commands with their real, typical output; never invent version numbers or hashes the narration does not need. file: optional title (max ${LIMIT.file}); label as above.
  - {"type":"flowDiagram","items":["Push","Build","Test","Deploy"],"highlight":2,"label":"সিআই সিডি পাইপলাইন"}: 2-${LIMIT.nodes} steps in a row joined by arrows, with a dot travelling along them. items: short names (max ${LIMIT.node} characters, English tool names are fine). highlight: optional 0-based index of the step the narration stresses. For a pipeline, a request path, a stack of services, a data flow.
  Never use the same developer scene on two scenes in a row. A code or terminal scene stays on screen while the narration explains it, so write that narration to say what each stressed line does, in plain words: never read symbols or code character by character.`;
}

module.exports = { DEV_TYPES, LANGS, LIMIT, checkDevVisual, devPrompt };
