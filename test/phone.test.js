const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../src/phoneVisuals');
const { validateVisuals } = require('../src/graphics');

const renderer = fs.readFileSync(path.join(__dirname, '../src/remotion/phone/index.jsx'), 'utf8');

const screen = {
  app: 'WhatsApp',
  dark: false,
  accent: '#008069',
  elements: [
    { kind: 'appbar', title: 'Privacy', back: true },
    { kind: 'section', text: 'Who can see my personal info' },
    { kind: 'row', title: 'Last seen and online', sub: 'Nobody' },
    { kind: 'toggle', title: 'Read receipts', on: true },
    { kind: 'tabs', items: ['Chats', 'Updates', 'Calls'], active: 0 },
  ],
};

test('every element kind the checker accepts is laid out and drawn by the renderer', () => {
  for (const k of P.ELEMENT_KINDS) assert.match(renderer, new RegExp(`'${k}'`), `kind ${k}`);
});

test('every icon offered to Claude exists in the installed lucide-react', () => {
  const { icons } = require('lucide-react');
  const missing = P.ICONS.filter((n) => !icons[n]);
  assert.deepEqual(missing, []);
});

test('a scene names its screen by index and gets a copy of it, with its tap on the right element', () => {
  const script = { screens: [screen], scenes: [{ narration: 'x', visual: { type: 'phone', screen: 0, action: 'toggle', target: 3, callout: 'বন্ধ করুন', step: 2 } }] };
  const v = validateVisuals(script, { language: 'Bangla' }).scenes[0].visual;
  assert.equal(v.type, 'phone');
  assert.equal(v.screen.elements.length, 5);
  assert.equal(v.screen.elements[v.target].title, 'Read receipts');
  assert.equal(v.action, 'toggle');
  assert.equal(v.badge, '২');
  assert.equal(v.screen.from, undefined);
});

test('a checked visual checked again stays the same (Redo > Video re-validates nothing it cannot keep)', () => {
  const once = P.checkPhoneVisual({ type: 'phone', screen: 0, action: 'tap', target: 4, item: 2 }, { screens: [screen] });
  const twice = P.checkPhoneVisual(once);
  assert.deepEqual(twice, once);
  assert.equal(once.item, 2);
});

test('labels are kept as written; unknown kinds become rows; empty elements are dropped', () => {
  const s = P.checkScreen({ elements: [{ kind: 'weird', title: 'Linked devices' }, { kind: 'row' }, { kind: 'text', text: 'Hello' }] });
  assert.deepEqual(s.elements.map((e) => e.kind), ['row', 'text']);
  assert.equal(s.elements[0].title, 'Linked devices');
  assert.deepEqual(s.from, [0, 2]);
});

test('a tap names the model\'s index even when an element before it was dropped or an overlay moved', () => {
  const s = { elements: [{ kind: 'menu', items: ['New group', 'Settings'] }, { kind: 'row' }, { kind: 'row', title: 'Chats' }] };
  const v = P.checkPhoneVisual({ type: 'phone', screen: 0, action: 'tap', target: 0, item: 1 }, { screens: [s] });
  assert.equal(v.screen.elements[v.target].kind, 'menu'); // the overlay goes last, the tap follows it
  assert.equal(v.item, 1);
});

test('secret fields are masked whatever the model wrote, including typed text', () => {
  const s = { elements: [{ kind: 'input', label: 'Password', text: 'hunter2' }, { kind: 'input', label: 'Name', text: 'Rahim' }] };
  const v = P.checkPhoneVisual({ type: 'phone', screen: 0, action: 'type', target: 0, text: 'hunter2' }, { screens: [s] });
  assert.equal(v.screen.elements[0].secret, true);
  assert.equal(v.screen.elements[0].text, P.MASK);
  assert.equal(v.text, P.MASK);
  assert.equal(v.screen.elements[1].text, 'Rahim');
});

test('actions fit their element: a missing target is a look, toggle and type only where they can happen', () => {
  const chk = (x) => P.checkPhoneVisual({ type: 'phone', screen: 0, ...x }, { screens: [screen] });
  assert.equal(chk({ action: 'tap', target: 99 }).action, 'look');
  assert.equal(chk({ action: 'tap', target: 99 }).target, -1);
  assert.equal(chk({ action: 'toggle', target: 2 }).action, 'tap');
  assert.equal(chk({ action: 'type', target: 2, text: 'x' }).action, 'tap');
  assert.equal(chk({ action: 'bogus', target: 3 }).action, 'tap');
  assert.equal(chk({ action: 'tap', target: 4, item: 9 }).item, 0);
});

test('a visual naming no usable screen falls back to an icon', () => {
  const out = validateVisuals({ screens: [], scenes: [{ narration: 'x', visual: { type: 'phone', screen: 3 } }] }, {});
  assert.equal(out.scenes[0].visual.type, 'icon');
});

test('a second step on the same screenshot does not slide the screen in again', () => {
  const script = {
    screens: [screen, screen],
    scenes: [0, 0, 1].map((i) => ({ narration: 'x', visual: { type: 'phone', screen: i, action: 'look', target: -1 } })),
  };
  const out = validateVisuals(script, {}).scenes.map((s) => Boolean(s.visual.cont));
  assert.deepEqual(out, [false, true, false]);
});

test('the prompt describes every element kind and action', () => {
  const text = P.phonePrompt();
  for (const k of P.ELEMENT_KINDS) assert.match(text, new RegExp(`"kind":"${k}"`), `kind ${k}`);
  for (const a of P.ACTIONS) assert.match(text, new RegExp(`\\b${a}\\b`), `action ${a}`);
});

test('a tap may name one icon of the top bar (the menu button)', () => {
  const s = { elements: [{ kind: 'appbar', title: 'WhatsApp', icons: ['Camera', 'EllipsisVertical'] }] };
  const v = P.checkPhoneVisual({ type: 'phone', screen: 0, action: 'tap', target: 0, item: 1 }, { screens: [s] });
  assert.equal(v.item, 1);
  assert.equal(P.checkPhoneVisual({ type: 'phone', screen: 0, action: 'tap', target: 0, item: 7 }, { screens: [s] }).item, 0);
});

test('a later step on the same screenshot starts from what the step before did', () => {
  const s = { elements: [{ kind: 'toggle', title: 'Read receipts', on: true }, { kind: 'tabs', items: ['A', 'B'], active: 0 }] };
  const script = {
    screens: [s],
    scenes: [
      { narration: 'x', visual: { type: 'phone', screen: 0, action: 'toggle', target: 0 } },
      { narration: 'y', visual: { type: 'phone', screen: 0, action: 'tap', target: 1, item: 1 } },
      { narration: 'z', visual: { type: 'phone', screen: 0, action: 'look', target: -1 } },
    ],
  };
  const out = validateVisuals(script, {}).scenes.map((x) => x.visual.screen.elements);
  assert.equal(out[0][0].on, true); // as on the screenshot, flipped by this step
  assert.equal(out[1][0].on, false); // stays off
  assert.equal(out[2][0].on, false);
  assert.equal(out[2][1].active, 1);
  assert.equal(script.screens[0].elements[0].on, true); // the script's own list is not changed
});
