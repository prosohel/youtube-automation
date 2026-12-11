const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../src/devVisuals');
const G = require('../src/graphics');
const { SCRIPT_SCHEMA, devRules } = require('../src/script');
const S = require('../server/settings');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const OFF = { directGraphics: false, language: 'Bangla' }; // developer scenes do not depend on the graphics switch

const CODE = 'const app = express();\napp.get("/", (req, res) => {\n  res.send("hi");\n});';

test('a code block keeps its code, language, file and focus lines', () => {
  const v = G.validateVisual({ type: 'codeBlock', lang: 'JavaScript', file: 'server.js', code: CODE, focus: [2, 3, 3, 9, 'x'], label: 'একটা রুট' }, OFF);
  assert.equal(v.type, 'codeBlock');
  assert.equal(v.lang, 'js', 'an alias maps to the language');
  assert.equal(v.code, CODE);
  assert.deepEqual(v.focus, [2, 3], 'unique, in range, sorted');
  assert.equal(v.file, 'server.js');
  assert.equal(v.label, 'একটা রুট');
});

test('code is plain ASCII, tabs become spaces, long lines are cut, too many lines fall back to an icon', () => {
  const v = G.validateVisual({ type: 'codeBlock', code: `\tx = 1 \u2014 বাংলা\n${'y'.repeat(80)}`, lang: 'cobol' }, OFF);
  assert.equal(v.lang, 'text', 'an unknown language is plain text');
  const [a, b] = v.code.split('\n');
  assert.equal(a, '  x = 1', 'non-ASCII dropped, tab folded, trailing spaces cut');
  assert.equal(b.length, D.LIMIT.codeCols);
  assert.ok(b.endsWith('…'));
  const tooLong = Array.from({ length: D.LIMIT.codeLines + 1 }, (_, i) => `l${i}`).join('\n');
  assert.equal(G.validateVisual({ type: 'codeBlock', code: tooLong }, OFF).type, 'icon');
  assert.equal(G.validateVisual({ type: 'codeBlock', code: '  \n \n' }, OFF).type, 'icon');
  assert.equal(G.validateVisual({ type: 'codeBlock' }, OFF).type, 'icon');
});

test('a terminal needs a command, keeps cmd / out / ok / err lines and drops the rest', () => {
  const lines = [{ cmd: 'docker ps' }, { out: 'CONTAINER ID' }, { ok: 'done' }, { err: 'denied' }];
  const v = G.validateVisual({ type: 'terminal', lines, file: 'bash' }, OFF);
  assert.deepEqual(v.lines.map((l) => l.k), ['cmd', 'out', 'ok', 'err']);
  assert.equal(v.lines[0].t, 'docker ps');
  assert.equal(G.validateVisual({ type: 'terminal', lines: [{ out: 'only output' }] }, OFF).type, 'icon', 'no command, nothing is typed');
  assert.equal(G.validateVisual({ type: 'terminal', lines: [{ cmd: 'ls' }, { nope: 'x' }] }, OFF).type, 'icon');
  assert.equal(G.validateVisual({ type: 'terminal', lines: Array.from({ length: 9 }, () => ({ cmd: 'ls' })) }, OFF).type, 'icon');
  const long = G.validateVisual({ type: 'terminal', lines: [{ cmd: 'x'.repeat(90) }] }, OFF);
  assert.equal(long.lines[0].t.length, D.LIMIT.termCols);
});

test('a flow diagram needs 2-6 named steps; highlight must point at one', () => {
  const v = G.validateVisual({ type: 'flowDiagram', items: ['Push', 'Build', 'Deploy'], highlight: 1, label: 'পাইপলাইন' }, OFF);
  assert.deepEqual(v.items, ['Push', 'Build', 'Deploy']);
  assert.equal(v.highlight, 1);
  assert.equal(G.validateVisual({ type: 'flowDiagram', items: ['Push', 'Build'], highlight: 5 }, OFF).highlight, undefined);
  assert.equal(G.validateVisual({ type: 'flowDiagram', items: ['One'] }, OFF).type, 'icon');
  assert.equal(G.validateVisual({ type: 'flowDiagram', items: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }, OFF).type, 'icon');
  assert.equal(G.validateVisual({ type: 'flowDiagram', items: ['a', ''] }, OFF).type, 'icon');
});

test('checking a checked visual gives the same visual (Redo and re-render keep working)', () => {
  for (const raw of [
    { type: 'codeBlock', lang: 'python', code: 'print("hi")', focus: [1] },
    { type: 'terminal', lines: [{ cmd: 'ls' }, { out: 'a.txt' }] },
    { type: 'flowDiagram', items: ['A', 'B'], highlight: 0 },
  ]) {
    const once = G.validateVisual(raw, OFF);
    assert.deepEqual(G.validateVisual(once, OFF), once, raw.type);
  }
});

test('the script schema offers the developer scenes and their fields; the prompt describes each one', () => {
  const visual = SCRIPT_SCHEMA.properties.scenes.items.properties.visual.properties;
  for (const t of D.DEV_TYPES) assert.ok(visual.type.enum.includes(t), t);
  for (const f of ['code', 'lang', 'file', 'focus', 'lines']) assert.ok(visual[f], f);
  const p = D.devPrompt();
  for (const t of D.DEV_TYPES) assert.ok(p.includes(`"type":"${t}"`), t);
  for (const w of [String(D.LIMIT.codeLines), String(D.LIMIT.codeCols), String(D.LIMIT.termLines), String(D.LIMIT.termCols), ...D.LANGS]) assert.ok(p.includes(w), w);
});

test('dev rules: a Short teaches one thing, a long video builds it step by step', () => {
  const short = devRules({ format: 'shorts', targetMinutes: 1 });
  const long = devRules({ format: 'landscape', targetMinutes: 8 });
  assert.match(short, /SHORT FORM: teach ONE thing/);
  assert.ok(!short.includes('LONG FORM'));
  assert.match(long, /LONG FORM/);
  assert.match(long, /flowDiagram/);
  assert.ok(!long.includes('SHORT FORM'));
  assert.match(short, /Never invent versions/);
});

test('dev is a Script mode option, and auto may pick it', () => {
  const spec = S.SETTINGS_SCHEMA.find((s) => s.key === 'SCRIPT_MODE');
  assert.ok(spec.options.includes('dev'));
  assert.match(spec.hint, /code, terminal and flow/);
  assert.ok(require('../src/scriptMode').MODES.includes('dev'));
});

test('DEV_RENDERED lists the same types as DEV_TYPES, and the scene visual routes them before the library', () => {
  const src = read('src/remotion/dev/index.jsx');
  const rendered = [...src.match(/DEV_RENDERED = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(rendered, D.DEV_TYPES);
  for (const t of D.DEV_TYPES) assert.match(src, new RegExp(`case '${t}':`));
  const visuals = read('src/remotion/Visuals.jsx');
  assert.ok(visuals.indexOf('DEV_RENDERED.includes(v.type)') > 0);
  assert.ok(visuals.indexOf('DEV_RENDERED.includes(v.type)') < visuals.indexOf('LIBRARY_RENDERED.includes(v.type)'));
  assert.ok(!/Math\.random|setTimeout|setInterval|requestAnimationFrame/.test(src), 'frame-pure');
});

test('the gallery has a worst-case sample of every developer scene, and each one passes the checker', () => {
  const samples = require('../src/gallerySamples');
  for (const t of D.DEV_TYPES) {
    const s = samples.find((x) => x.name === t);
    assert.ok(s, `${t} sample`);
    assert.equal(G.validateVisual(s.visual, OFF).type, t, `${t} sample is valid`);
  }
});

test('the syntax colourer gives the line back exactly and colours keywords, strings, numbers, comments and calls', async () => {
  const { tokenize } = await import('../src/remotion/dev/highlight.js');
  const line = 'const n = add(1, "two"); // done';
  const tokens = tokenize(line, 'js');
  assert.equal(tokens.map((t) => t.t).join(''), line);
  const cls = (text) => tokens.find((t) => t.t.includes(text)).c;
  assert.equal(cls('const'), 'kw');
  assert.equal(cls('add'), 'fn');
  assert.equal(cls('1'), 'num');
  assert.equal(cls('"two"'), 'str');
  assert.equal(cls('// done'), 'com');
  assert.equal(tokenize('# note', 'python')[0].c, 'com');
  assert.equal(tokenize('x = "unterminated', 'python').map((t) => t.t).join(''), 'x = "unterminated');
  assert.equal(tokenize('SELECT * FROM t -- all', 'sql').at(-1).c, 'com');
});
