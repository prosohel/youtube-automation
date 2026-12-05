const test = require('node:test');
const assert = require('node:assert/strict');
const { adbBin, adbEnv, parseUi, usableNodes, describeNodes, inputText, actionCommands } = require('../src/emulator');
const { stepPrompt, STEP_SCHEMA } = require('../src/emulate');

const XML = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0">
<node index="0" text="" resource-id="" class="android.widget.FrameLayout" package="com.android.settings" content-desc="" clickable="false" checkable="false" checked="false" scrollable="false" enabled="true" bounds="[0,0][1080,2400]">
<node index="0" text="Display &amp; touch" resource-id="android:id/title" class="android.widget.TextView" package="com.android.settings" content-desc="" clickable="false" checkable="false" checked="false" scrollable="false" enabled="true" bounds="[160,500][700,560]" />
<node index="1" text="Dark theme" resource-id="android:id/switch_widget" class="android.widget.Switch" package="com.android.settings" content-desc="" clickable="true" checkable="true" checked="false" scrollable="false" enabled="true" bounds="[900,600][1040,700]" />
<node index="2" text="" resource-id="com.android.settings:id/search_action_bar" class="android.widget.LinearLayout" package="com.android.settings" content-desc="Search settings" clickable="true" checkable="false" checked="false" scrollable="false" enabled="true" bounds="[40,100][1040,220]" />
<node index="3" text="" resource-id="" class="android.view.ViewGroup" package="com.android.settings" content-desc="" clickable="false" checkable="false" checked="false" scrollable="false" enabled="true" bounds="[0,800][1080,900]" />
<node index="4" text="Off screen" resource-id="" class="android.widget.TextView" package="com.android.settings" content-desc="" clickable="true" checkable="false" checked="false" scrollable="false" enabled="true" bounds="[0,2600][1080,2700]" />
<node index="5" text="" resource-id="x:id/recycler_view" class="androidx.recyclerview.widget.RecyclerView" package="com.android.settings" content-desc="" clickable="false" checkable="false" checked="false" scrollable="true" enabled="true" bounds="[0,300][1080,2300]" />
</node></hierarchy>`;

test('parseUi reads every node with its attributes, decoded, and the centre of its bounds', () => {
  const nodes = parseUi(XML);
  assert.equal(nodes.length, 7);
  const d = nodes.find((n) => n.text === 'Display & touch');
  assert.equal(d.id, 'title');
  assert.equal(d.cls, 'TextView');
  assert.deepEqual([d.cx, d.cy], [430, 530]);
  const sw = nodes.find((n) => n.text === 'Dark theme');
  assert.equal(sw.checkable, true);
  assert.equal(sw.checked, false);
  assert.equal(parseUi('').length, 0);
});

test('usableNodes keeps labelled, tappable and scrollable elements on screen, drops bare layouts and off-screen ones', () => {
  const list = usableNodes(parseUi(XML), { width: 1080, height: 2400 });
  const labels = list.map((n) => n.label);
  assert.deepEqual(labels, ['Search settings', 'recycler view', 'Display & touch', 'Dark theme']);
  assert.ok(!labels.includes('Off screen'));
  assert.deepEqual(list.map((n) => n.index), list.map((_, i) => i));
  // top to bottom
  assert.ok(list.every((n, i) => i === 0 || list[i - 1].t <= n.t));
});

test('describeNodes says which elements are switches (and their state), fields, tappable, scrollable', () => {
  const text = describeNodes(usableNodes(parseUi(XML), { width: 1080, height: 2400 }));
  assert.match(text, /Dark theme \| switch, off \| 970,650/);
  assert.match(text, /Search settings \| tappable/);
  assert.match(text, /scrollable/);
});

test('a password field is never named to the model', () => {
  const xml = '<node text="hunter2" class="android.widget.EditText" password="true" clickable="true" bounds="[0,0][100,100]" />';
  assert.match(describeNodes(usableNodes(parseUi(xml), { width: 1080, height: 2400 })), /\(password field\)/);
  assert.doesNotMatch(describeNodes(usableNodes(parseUi(xml), { width: 1080, height: 2400 })), /hunter2/);
});

test('inputText keeps plain letters, digits and a few signs; spaces become %s; the rest is dropped', () => {
  assert.equal(inputText('dark mode 2'), 'dark%smode%s2');
  assert.equal(inputText('a;rm -rf /$(x)'), 'arm%s-rf%sx');
  assert.equal(inputText('বাংলা'), '');
});

test('actionCommands: tap, hold, type, scroll, back and home become adb input commands', () => {
  const node = { cx: 540, cy: 1180 };
  assert.deepEqual(actionCommands('tap', { node }), [['shell', 'input', 'tap', '540', '1180']]);
  assert.deepEqual(actionCommands('hold', { node })[0].slice(-1), ['900']);
  assert.deepEqual(actionCommands('type', { node, text: 'wifi' }), [['shell', 'input', 'tap', '540', '1180'], ['shell', 'input', 'text', 'wifi']]);
  assert.deepEqual(actionCommands('scroll', { direction: 'down', width: 1080, height: 2400 }), [['shell', 'input', 'swipe', '540', '1680', '540', '720', '450']]);
  assert.deepEqual(actionCommands('scroll', { direction: 'up', width: 1080, height: 2400 })[0].slice(3, 7), ['540', '720', '540', '1680']);
  assert.deepEqual(actionCommands('back'), [['shell', 'input', 'keyevent', '4']]);
  assert.deepEqual(actionCommands('home'), [['shell', 'input', 'keyevent', '3']]);
});

test('actionCommands refuses an action it cannot do instead of tapping somewhere', () => {
  assert.throws(() => actionCommands('tap', {}), /needs an element/);
  assert.throws(() => actionCommands('type', { text: '!!!' }), /plain text/);
  assert.throws(() => actionCommands('format', {}), /Unknown action/);
});

test('adbBin: ADB_BIN wins, then the SDK folder, then plain adb', () => {
  assert.equal(adbBin({ ADB_BIN: 'C:/x/adb.exe' }), 'C:/x/adb.exe');
  assert.match(adbBin({ ANDROID_HOME: '/sdk' }, () => true).replace(/\\/g, '/'), /^\/sdk\/platform-tools\/adb(\.exe)?$/);
  assert.equal(adbBin({ ANDROID_HOME: '/sdk' }, () => false), 'adb');
});

test('the step prompt carries the goal, the elements, the steps so far and the safety rules', () => {
  const p = stepPrompt('Turn on dark theme', { elements: '1 | Display | tappable | 10,20', size: { width: 1080, height: 2400 }, steps: [{ action: 'tap', label: 'Display', changed: false }], imageName: 'current.png' });
  assert.match(p, /Goal: Turn on dark theme/);
  assert.match(p, /1 \| Display \| tappable/);
  assert.match(p, /1\. tap "Display" \(the screen did not change\)/);
  assert.match(p, /never type or reveal a password/);
  assert.deepEqual(STEP_SCHEMA.required, ['done', 'why']);
});

test('adbEnv: an empty ADB_SERVER_SOCKET is dropped (adb rejects it), a set one is kept', () => {
  assert.equal('ADB_SERVER_SOCKET' in adbEnv({ ADB_SERVER_SOCKET: '', ADB_CONNECT: 'phone:5555' }), false);
  assert.equal(adbEnv({ ADB_SERVER_SOCKET: '', ADB_CONNECT: 'phone:5555' }).ADB_CONNECT, 'phone:5555');
  assert.equal(adbEnv({ ADB_SERVER_SOCKET: 'tcp:host.docker.internal:5037' }).ADB_SERVER_SOCKET, 'tcp:host.docker.internal:5037');
});
