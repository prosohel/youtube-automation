// A virtual Android phone (the Android Studio emulator, or any device adb can see) that Claude can drive to record a
// phone tutorial itself: screenshots, the elements on screen (uiautomator), and tap / hold / type / scroll / back.
// Pure parsing and command building live apart from the adb calls so they can be tested without a phone.

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

/** adb: ADB_BIN, else the Android SDK's platform-tools (ANDROID_HOME / ANDROID_SDK_ROOT / Android Studio's default), else PATH. */
function adbBin(env = process.env, exists = fs.existsSync) {
  if (env.ADB_BIN) return env.ADB_BIN;
  const exe = process.platform === 'win32' ? 'adb.exe' : 'adb';
  const roots = [env.ANDROID_HOME, env.ANDROID_SDK_ROOT, env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Android', 'Sdk')].filter(Boolean);
  for (const r of roots) {
    const f = path.join(r, 'platform-tools', exe);
    if (exists(f)) return f;
  }
  return 'adb';
}

/**
 * adb's environment. docker-compose.yml always sets ADB_SERVER_SOCKET, empty on a server (phone container via
 * ADB_CONNECT); adb rejects an empty one ("unknown socket specification") instead of starting its own server, so drop it.
 */
function adbEnv(env = process.env) {
  if (env.ADB_SERVER_SOCKET) return env;
  const { ADB_SERVER_SOCKET, ...rest } = env; // eslint-disable-line no-unused-vars
  return rest;
}

/** Run adb (ANDROID_SERIAL picks one device when several are connected). binary: stdout comes back as a Buffer. */
function adb(args, { binary = false, timeoutMs = 30000 } = {}) {
  const full = process.env.ANDROID_SERIAL ? ['-s', process.env.ANDROID_SERIAL, ...args] : args;
  return new Promise((resolve, reject) => {
    execFile(adbBin(), full, { env: adbEnv(), encoding: binary ? 'buffer' : 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs, windowsHide: true }, (err, stdout, stderr) => {
      if (err) return reject(new Error(`adb ${args.join(' ')}: ${String(stderr || err.message).trim()}`));
      resolve(stdout);
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- reading the screen ---------- */

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#10;': ' ', '&#13;': ' ' };
const decode = (s) => s.replace(/&(amp|lt|gt|quot|apos|#10|#13);/g, (m) => ENTITIES[m]).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n)));

/** Every <node> of a uiautomator dump, with its attributes and bounds. */
function parseUi(xml) {
  const nodes = [];
  for (const m of String(xml || '').matchAll(/<node\s([^>]*?)\/?>/g)) {
    const a = {};
    for (const kv of m[1].matchAll(/([\w:-]+)="([^"]*)"/g)) a[kv[1]] = decode(kv[2]);
    const b = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(a.bounds || '');
    if (!b) continue;
    const [l, t, r, bt] = b.slice(1).map(Number);
    nodes.push({
      text: (a.text || '').trim(),
      desc: (a['content-desc'] || '').trim(),
      id: (a['resource-id'] || '').split('/').pop(),
      cls: (a.class || '').split('.').pop(),
      pkg: a.package || '',
      clickable: a.clickable === 'true',
      longClickable: a['long-clickable'] === 'true',
      checkable: a.checkable === 'true',
      checked: a.checked === 'true',
      scrollable: a.scrollable === 'true',
      enabled: a.enabled !== 'false',
      password: a.password === 'true',
      l, t, r, b: bt, cx: Math.round((l + r) / 2), cy: Math.round((t + bt) / 2),
    });
  }
  return nodes;
}

const labelOf = (n) => n.text || n.desc || n.id.replace(/_/g, ' ');

/**
 * The elements worth choosing between: on screen, with a label or something to tap, no duplicates, top to bottom.
 * `index` is what the model names back in its answer.
 */
function usableNodes(nodes, { width, height, max = 60 } = {}) {
  const seen = new Set();
  const out = [];
  for (const n of nodes) {
    const w = n.r - n.l;
    const h = n.b - n.t;
    if (w <= 0 || h <= 0 || n.r <= 0 || n.b <= 0 || (width && n.l >= width) || (height && n.t >= height)) continue;
    if (!n.clickable && !n.longClickable && !n.checkable && !n.scrollable && !n.text && !n.desc) continue;
    // A layout box that only wraps its children carries no label of its own and is not worth a line.
    if (!n.text && !n.desc && !n.scrollable && !n.checkable && !/Edit|Button|Switch|Check|Image/.test(n.cls)) continue;
    const key = `${labelOf(n)}|${n.l},${n.t},${n.r},${n.b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(n);
  }
  out.sort((a, b) => a.t - b.t || a.l - b.l);
  return out.slice(0, max).map((n, index) => ({ ...n, index, label: labelOf(n) || n.cls }));
}

/** One line per element for the model: `3 | Dark theme | switch, off | tap at 540,1180`. */
function describeNodes(list) {
  return list.map((n) => {
    const kind = n.checkable ? `switch, ${n.checked ? 'on' : 'off'}` : /Edit/.test(n.cls) ? 'text field' : n.scrollable ? 'scrollable' : n.clickable ? 'tappable' : 'text';
    return `${n.index} | ${n.password ? '(password field)' : n.label.slice(0, 60)} | ${kind} | ${n.cx},${n.cy}`;
  }).join('\n');
}

/* ---------- acting on the screen ---------- */

const APPS = {
  settings: ['shell', 'am', 'start', '-a', 'android.settings.SETTINGS'],
  chrome: ['shell', 'monkey', '-p', 'com.android.chrome', '-c', 'android.intent.category.LAUNCHER', '1'],
  home: ['shell', 'input', 'keyevent', '3'],
};

const STOP = { settings: 'com.android.settings', chrome: 'com.android.chrome' }; // package to close before recording

/** Text for `adb shell input text`: plain ASCII only (the shell mangles anything else); spaces become %s. */
function inputText(text) {
  const t = String(text || '').replace(/[^A-Za-z0-9 .,@_+:-]/g, '').slice(0, 60);
  return t.replace(/ /g, '%s');
}

/**
 * The adb commands for one action. `node` is the chosen element (or null). action: tap, hold, type, scroll, back, home.
 * Throws for an action it cannot do, so a bad answer from the model never turns into a stray tap.
 */
function actionCommands(action, { node = null, text = '', direction = 'down', width = 1080, height = 2400 } = {}) {
  switch (action) {
    case 'tap':
      if (!node) throw new Error('tap needs an element');
      return [['shell', 'input', 'tap', String(node.cx), String(node.cy)]];
    case 'hold':
      if (!node) throw new Error('hold needs an element');
      return [['shell', 'input', 'swipe', String(node.cx), String(node.cy), String(node.cx), String(node.cy), '900']];
    case 'type': {
      const t = inputText(text);
      if (!t) throw new Error('type needs plain text');
      return [...(node ? [['shell', 'input', 'tap', String(node.cx), String(node.cy)]] : []), ['shell', 'input', 'text', t]];
    }
    case 'scroll': {
      // "down" shows what is further down: the finger moves up.
      const x = String(Math.round(width / 2));
      const [from, to] = direction === 'up' ? [0.3, 0.7] : [0.7, 0.3];
      return [['shell', 'input', 'swipe', x, String(Math.round(height * from)), x, String(Math.round(height * to)), '450']];
    }
    case 'back':
      return [['shell', 'input', 'keyevent', '4']];
    case 'home':
      return [['shell', 'input', 'keyevent', '3']];
    default:
      throw new Error(`Unknown action "${action}"`);
  }
}

/* ---------- the phone ---------- */

async function screenSize() {
  const m = /Physical size:\s*(\d+)x(\d+)/.exec(await adb(['shell', 'wm', 'size']));
  if (!m) throw new Error('Could not read the phone screen size (is a device connected? run "adb devices")');
  return { width: Number(m[1]), height: Number(m[2]) };
}

/** A PNG of the screen. */
async function screenshot(file) {
  const png = await adb(['exec-out', 'screencap', '-p'], { binary: true });
  if (!png || png.length < 1000) throw new Error('The phone returned an empty screenshot');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, png);
  return file;
}

/** The elements on screen now (see usableNodes). */
async function readScreen(size) {
  const raw = String(await adb(['exec-out', 'uiautomator', 'dump', '/dev/tty'], { timeoutMs: 40000 }));
  const xml = raw.slice(raw.indexOf('<?xml') >= 0 ? raw.indexOf('<?xml') : 0);
  return usableNodes(parseUi(xml), size);
}

async function run(action, opts) {
  for (const cmd of actionCommands(action, opts)) await adb(cmd);
}

/** Open an app by name (settings, chrome) or go home. */
async function openApp(name) {
  const cmd = APPS[name];
  if (!cmd) throw new Error(`Unknown start "${name}": use ${Object.keys(APPS).join(', ')}`);
  await adb(cmd);
}

/** The first connected device, or an error that says how to start one. */
async function ensureDevice(timeoutMs = 30000) {
  // A phone that is not on this machine's adb server but reachable over the network (the "phone" container of
  // docker-compose.yml: ADB_CONNECT=phone:5555). Connecting again when it is already connected is harmless.
  if (process.env.ADB_CONNECT) await adb(['connect', process.env.ADB_CONNECT], { timeoutMs }).catch(() => {});
  const list = String(await adb(['devices'], { timeoutMs })).split('\n').slice(1).filter((l) => /\tdevice\b/.test(l));
  if (!list.length) throw new Error('No phone connected: start the emulator in Android Studio (Device Manager) or run "emulator -avd <name>", then retry');
  return list[0].split('\t')[0];
}

/** The serial of a phone that is ready, or null (no adb, no server, no phone). Quick: the dashboard asks it. */
async function availablePhone() {
  try {
    return await ensureDevice(4000);
  } catch {
    return null;
  }
}

/**
 * Put the phone in a known place before a recording: home, and the app to be used closed, so it opens on its first
 * screen (not wherever the last recording left it).
 */
async function reset(start) {
  await adb(['shell', 'input', 'keyevent', '3']);
  if (STOP[start]) await adb(['shell', 'am', 'force-stop', STOP[start]]);
  await sleep(500);
}

module.exports = { availablePhone, reset, adbBin, adbEnv, adb, sleep, parseUi, usableNodes, describeNodes, inputText, actionCommands, screenSize, screenshot, readScreen, run, openApp, ensureDevice, APPS };
