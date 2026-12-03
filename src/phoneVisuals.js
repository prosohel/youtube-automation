// Phone tutorial scenes: a phone screen redrawn from one of the owner's screenshots, and the one thing the viewer
// does on it (tap, toggle, type, scroll, long-press or just look). Claude reads the screenshots once
// (src/tutorial.js) and describes each screen as a short list of ELEMENTS from a small vocabulary; the renderer
// (src/remotion/phone) lays them out, so a tap lands on its element exactly, without any pixel coordinates.
//
// Like the drama cast, the screens are listed once (script.screens) and a scene names one by index: the checker
// copies that screen into the scene's visual, so the stored scene renders without the list or the screenshots
// (Redo > Video and the critique's re-render keep working after the uploads are gone).
//
// Labels are copied as they appear on the phone (English or Bangla): the viewer compares them with their own
// screen. Personal data never reaches the video: secret fields are masked here whatever the model wrote.

const PHONE_TYPES = ['phone'];

const ELEMENT_KINDS = ['appbar', 'search', 'tabs', 'section', 'row', 'toggle', 'check', 'button', 'input', 'text', 'grid', 'profile', 'image', 'navbar', 'fab', 'dialog', 'menu'];
// Drawn over the screen, not in its scrolling list: at most one per screen.
const OVERLAYS = ['dialog', 'menu'];
// Elements whose tap target is one of their items (tabs, app icons, bottom bar, menu entries, dialog buttons).
const WITH_ITEMS = ['tabs', 'grid', 'navbar', 'menu', 'dialog'];
const ACTIONS = ['tap', 'toggle', 'type', 'hold', 'scroll', 'look'];
const BUTTON_STYLES = ['filled', 'outline', 'text'];
const TEXT_SIZES = ['title', 'body', 'small'];

// lucide-react icons (checked against the installed package by test/phone.test.js); anything else draws a dot.
const ICONS = [
  'ArrowLeft', 'ChevronRight', 'Search', 'EllipsisVertical', 'Ellipsis', 'Settings', 'User', 'Users', 'UserPlus', 'CircleUser', 'Contact',
  'Lock', 'Key', 'Shield', 'ShieldCheck', 'FingerprintPattern', 'Bell', 'BellOff', 'Eye', 'EyeOff', 'Globe', 'Languages', 'Smartphone',
  'Wifi', 'Signal', 'Bluetooth', 'Battery', 'Camera', 'Image', 'Video', 'Mic', 'Phone', 'MessageSquare', 'MessageCircle', 'Mail',
  'Send', 'AtSign', 'Star', 'Heart', 'Bookmark', 'Trash', 'Download', 'Upload', 'Share2', 'Copy', 'Link', 'QrCode', 'Info',
  'Moon', 'Sun', 'Palette', 'Volume2', 'MapPin', 'Clock', 'Timer', 'Calendar', 'Plus', 'Pencil', 'LogOut', 'House', 'Folder',
  'FileText', 'Cloud', 'Database', 'HardDrive', 'RefreshCw', 'Archive', 'Ban', 'Check', 'X', 'Menu', 'LayoutGrid', 'Monitor',
  'Accessibility', 'Type', 'Paperclip', 'ListFilter', 'SlidersHorizontal', 'Play', 'Pause', 'Gift', 'Tag', 'Wallet', 'ShoppingCart',
  'Store', 'Layers', 'Zap', 'Sparkles', 'Bot', 'Hash',
];

const LIMIT = { title: 34, sub: 48, value: 16, text: 120, item: 18, label: 28, button: 24, input: 40, callout: 46, app: 24 };
const MAX_ELEMENTS = 14;
const MAX_ITEMS = { tabs: 5, grid: 12, navbar: 5, menu: 8, dialog: 3 };
const MIN_ITEMS = { tabs: 2, grid: 2, navbar: 2, menu: 1, dialog: 1 };
const DEFAULT_ACCENT = '#1a73e8';
const MASK = '••••••••';
// A field whose label reads like one of these is masked even when the model forgot "secret".
const SECRET_LABEL = /pass|pin\b|otp|cvv|cvc|card|কার্ড|পাসওয়ার্ড|পিন|ও টি পি|ওটিপি/i;

let clipFn = null;
/** Grapheme-safe clip (src/graphics.js; required lazily, graphics.js requires this file). */
const clip = (v, max) => {
  if (!clipFn) clipFn = require('./graphics').clip;
  return clipFn(v, max);
};
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const bool = (v) => v === true;
const intIn = (v, lo, hi, fallback) => (Number.isInteger(v) && v >= lo && v <= hi ? v : fallback);
const icon = (v) => (ICONS.includes(v) ? v : null);
const withOpt = (key, value) => (value ? { [key]: value } : {});

/** The items of a tabs / grid / navbar / menu / dialog element, cleaned; null when too few are usable. */
function itemsOf(kind, raw) {
  const list = (Array.isArray(raw) ? raw : []).slice(0, MAX_ITEMS[kind]);
  const out = [];
  for (const it of list) {
    if (kind === 'grid' || kind === 'navbar') {
      const o = it && typeof it === 'object' ? it : { label: it };
      const label = clip(o.label, LIMIT.item);
      if (label || icon(o.icon)) out.push({ label: label || '', ...withOpt('icon', icon(o.icon)) });
    } else {
      const label = clip(it && typeof it === 'object' ? it.label : it, kind === 'dialog' ? LIMIT.button : LIMIT.item);
      if (label) out.push(label);
    }
  }
  return out.length >= MIN_ITEMS[kind] ? out : null;
}

/** One element of a screen, cleaned; null when it has nothing to show. */
function checkElement(e) {
  if (!e || typeof e !== 'object') return null;
  const kind = ELEMENT_KINDS.includes(e.kind) ? e.kind : 'row'; // unknown: a plain row, if it has a title
  const title = clip(e.title, LIMIT.title);
  const sub = clip(e.sub, LIMIT.sub);
  const ic = icon(e.icon);
  switch (kind) {
    case 'appbar':
      return { kind, title: title || '', back: bool(e.back), icons: (Array.isArray(e.icons) ? e.icons : []).map(icon).filter(Boolean).slice(0, 3) };
    case 'search':
      return { kind, text: clip(e.text, LIMIT.input) || '' };
    case 'section': {
      const text = clip(e.text || e.title, LIMIT.title);
      return text ? { kind, text } : null;
    }
    case 'row':
      if (!title) return null;
      return { kind, title, ...withOpt('sub', sub), ...withOpt('icon', ic), ...withOpt('value', clip(e.value, LIMIT.value)), chevron: bool(e.chevron), avatar: bool(e.avatar), danger: bool(e.danger) };
    case 'toggle':
      return title ? { kind, title, ...withOpt('sub', sub), ...withOpt('icon', ic), on: bool(e.on) } : null;
    case 'check':
      return title ? { kind, title, ...withOpt('sub', sub), on: bool(e.on), radio: bool(e.radio) } : null;
    case 'button': {
      const text = clip(e.text || e.title, LIMIT.button);
      return text ? { kind, text, style: oneOf(e.style, BUTTON_STYLES, 'filled') } : null;
    }
    case 'input': {
      const label = clip(e.label || e.title, LIMIT.label);
      const secret = bool(e.secret) || SECRET_LABEL.test(String(e.label || e.title || ''));
      const text = clip(e.text, LIMIT.input);
      return { kind, ...withOpt('label', label), ...withOpt('text', secret ? (text ? MASK : '') : text), secret };
    }
    case 'text': {
      const text = clip(e.text || e.title, LIMIT.text);
      return text ? { kind, text, size: oneOf(e.size, TEXT_SIZES, 'body') } : null;
    }
    case 'grid':
    case 'navbar':
    case 'tabs':
    case 'menu': {
      const items = itemsOf(kind, e.items);
      if (!items) return null;
      const active = kind === 'tabs' || kind === 'navbar' ? { active: intIn(e.active, 0, items.length - 1, 0) } : {};
      return { kind, items, ...active };
    }
    case 'dialog': {
      const buttons = itemsOf('dialog', e.buttons || e.items);
      if (!title && !buttons) return null;
      return { kind, title: title || '', ...withOpt('text', clip(e.text, LIMIT.text)), items: buttons || ['OK'] };
    }
    case 'profile':
      return title ? { kind, title, ...withOpt('sub', sub) } : null;
    case 'image':
      return { kind, ...withOpt('label', clip(e.label || e.title, LIMIT.label)) };
    case 'fab':
      return { kind, icon: ic || 'Plus', ...withOpt('text', clip(e.text, LIMIT.item)) };
    default:
      return null;
  }
}

/**
 * One screen, cleaned: { app, dark, accent, elements }, or null without a usable element. The scrolling elements
 * keep their order; a navbar goes last among them and at most one overlay (dialog or menu) comes after it, so an
 * element's index (what a tap names) is stable once checked.
 */
function checkScreen(s) {
  if (!s || typeof s !== 'object') return null;
  const all = (Array.isArray(s.elements) ? s.elements : []).map((e, i) => ({ i, e: checkElement(e) }));
  const kept = all.filter((x) => x.e).slice(0, MAX_ELEMENTS);
  const flow = kept.filter((x) => x.e.kind !== 'navbar' && x.e.kind !== 'fab' && !OVERLAYS.includes(x.e.kind));
  const nav = kept.filter((x) => x.e.kind === 'navbar').slice(0, 1);
  const fab = kept.filter((x) => x.e.kind === 'fab').slice(0, 1);
  const over = kept.filter((x) => OVERLAYS.includes(x.e.kind)).slice(0, 1);
  const ordered = [...flow, ...nav, ...fab, ...over];
  if (!ordered.length) return null;
  const accent = typeof s.accent === 'string' && /^#[0-9a-f]{6}$/i.test(s.accent.trim()) ? s.accent.trim().toLowerCase() : DEFAULT_ACCENT;
  return {
    app: clip(s.app, LIMIT.app) || '',
    dark: bool(s.dark),
    accent,
    elements: ordered.map((x) => x.e),
    // the model's index of each kept element, so a tap named before the reorder still finds it
    from: ordered.map((x) => x.i),
  };
}

let digitsFn = null;
const stepLabel = (n, bangla) => {
  if (!digitsFn) digitsFn = require('./graphics').formatNumber;
  return digitsFn(n, bangla);
};

/**
 * The cleaned phone visual for a scene, or null. `screens` is the script's top-level list (the visual names one
 * by index); a visual checked before already holds its screen as an object and is checked again as it is.
 * opts.bangla writes the step number in Bangla digits.
 */
function checkPhoneVisual(v, { screens = [], bangla = false } = {}) {
  if (!v || typeof v !== 'object' || v.type !== 'phone') return null;
  let screen;
  let target = Number.isInteger(v.target) ? v.target : -1;
  if (v.screen && typeof v.screen === 'object') {
    screen = checkScreen(v.screen);
    if (screen && Array.isArray(v.screen.elements) && screen.elements.length !== v.screen.elements.length) target = -1; // indices moved
    if (screen) screen.from = screen.elements.map((_, i) => i);
  } else {
    const list = Array.isArray(screens) ? screens : [];
    screen = Number.isInteger(v.screen) && list[v.screen] ? checkScreen(list[v.screen]) : null;
  }
  if (!screen) return null;
  // the model's element index -> the index in the cleaned list
  const t = target >= 0 ? screen.from.indexOf(target) : -1;
  const el = t >= 0 ? screen.elements[t] : null;
  let action = oneOf(v.action, ACTIONS, el ? 'tap' : 'look');
  if (!el && ['tap', 'toggle', 'type', 'hold'].includes(action)) action = 'look';
  if (action === 'toggle' && el && el.kind !== 'toggle' && el.kind !== 'check') action = 'tap';
  if (action === 'type' && el && el.kind !== 'input' && el.kind !== 'search') action = 'tap';
  // an appbar's items are its icons (the ⋮ menu, search): a tap may name one
  const items = !el ? 0 : el.kind === 'appbar' ? el.icons.length : WITH_ITEMS.includes(el.kind) ? el.items.length : 0;
  const item = items ? intIn(v.item, 0, items - 1, 0) : null;
  const typed = action === 'type' ? clip(v.text, LIMIT.input) : '';
  const step = intIn(v.step, 1, 99, 0);
  delete screen.from;
  return {
    type: 'phone',
    screen,
    action,
    target: el ? t : -1,
    ...(item !== null ? { item } : {}),
    ...(typed ? { text: el.secret ? MASK : typed } : {}),
    ...withOpt('callout', clip(v.callout, LIMIT.callout)),
    ...(step ? { step, badge: stepLabel(step, bangla) } : {}),
  };
}

/**
 * The screen as it is after a checked visual's action: a flipped toggle or check, the tapped tab or bottom-bar
 * item selected. The next scene on the same screenshot starts from this, so a switch turned off stays off.
 */
function afterAction(v) {
  const screen = { ...v.screen, elements: v.screen.elements.map((e) => ({ ...e })) };
  const el = v.target >= 0 ? screen.elements[v.target] : null;
  if (!el) return screen;
  if ((el.kind === 'toggle' || el.kind === 'check') && (v.action === 'toggle' || v.action === 'tap')) el.on = !el.on;
  else if ((el.kind === 'tabs' || el.kind === 'navbar') && v.action === 'tap' && Number.isInteger(v.item)) el.active = v.item;
  else if (el.kind === 'input' || el.kind === 'search') {
    if (v.action === 'type' && v.text) el.text = v.text;
  }
  return screen;
}

/** Prompt lines describing how to write a screen and the phone visual of each scene. */
function phonePrompt() {
  const L = LIMIT;
  return [
    '- SCREENS: give a top-level "screens": one entry per screenshot, in the order given (screens[0] is screenshot 1). Redraw each screenshot as {"app":"WhatsApp","dark":false,"accent":"#25d366","elements":[...]}: the elements top to bottom as the user sees them (skip the phone\'s own status bar and the gesture bar). accent: the app\'s main colour as a hex code; dark: true for a dark-mode screen.',
    '  Copy every label EXACTLY as written on the screenshot, in its own language and spelling (English stays English): viewers compare it with their own phone. Keep only what matters for the steps: at most 12 elements; leave out ads and long lists below the fold.',
    '  PRIVACY: never copy personal data. Replace real people\'s names with neutral ones ("Contact 1", "বন্ধু"), phone numbers with "+880 1XXX-XXXXXX", emails with "name@example.com", and chat or post contents with a short neutral line. Mark password, PIN, OTP and card fields "secret": true and leave their "text" empty.',
    '  Element kinds:',
    `  - {"kind":"appbar","title":"Privacy","back":true,"icons":["Search","EllipsisVertical"]}: the top bar (title max ${L.title}; icons optional, max 3).`,
    '  - {"kind":"search","text":"Search settings"}: a search box with its placeholder.',
    '  - {"kind":"tabs","items":["Chats","Updates","Calls"],"active":0}: 2-5 tabs, "active" is the selected one.',
    '  - {"kind":"section","text":"Who can see my personal info"}: a small grey group heading.',
    `  - {"kind":"row","title":"Last seen and online","sub":"Nobody","icon":"Eye","value":"On","chevron":true,"avatar":false,"danger":false}: a list item (title max ${L.title}, sub max ${L.sub}, value: short text on the right, max ${L.value}); avatar: a round picture on the left (a chat or contact); danger: red text (Delete, Log out).`,
    '  - {"kind":"toggle","title":"Read receipts","sub":"...","on":true}: a row with a switch, "on" as it is on the screenshot.',
    '  - {"kind":"check","title":"My contacts","on":false,"radio":true}: a checkbox or (radio: true) a radio choice.',
    `  - {"kind":"button","text":"Save","style":"filled"}: a button (text max ${L.button}); style: filled|outline|text.`,
    '  - {"kind":"input","label":"Name","text":"","secret":false}: a text field.',
    `  - {"kind":"text","text":"...","size":"body"}: plain text (max ${L.text}); size: title|body|small.`,
    '  - {"kind":"grid","items":[{"label":"Camera","icon":"Camera"}]}: app icons or quick-setting tiles, 2-12 items, 4 per row.',
    '  - {"kind":"profile","title":"Your name","sub":"Hey there!"}: a big round picture with a name under it.',
    '  - {"kind":"image","label":"Photo"}: a picture or a video area, drawn as a grey block.',
    '  - {"kind":"navbar","items":[{"label":"Home","icon":"House"}],"active":0}: the bottom navigation bar, 2-5 items.',
    '  - {"kind":"fab","icon":"Plus","text":"New chat"}: the round floating button at the bottom right.',
    '  - {"kind":"menu","items":["New group","Settings"]}: a pop-up menu open over the screen (1-8 entries).',
    '  - {"kind":"dialog","title":"Delete this chat?","text":"...","buttons":["Cancel","Delete"]}: a dialog box open over the screen (1-3 buttons).',
    `  icon (optional on rows, toggles, grid and navbar items, fab): one of ${ICONS.join(' ')}. Pick the closest; never an app's logo.`,
    '- For each scene the "visual" is {"type":"phone","screen":0,"action":"tap","target":5,"item":0,"text":"","callout":"Privacy-তে ট্যাপ করুন","step":2}:',
    '  screen: the index in "screens" this scene shows; target: the index (in that screen\'s elements) of the element the viewer acts on; item: for tabs, grid, navbar, menu and dialog, which of its items (0-based); for an appbar, which of its icons (e.g. the EllipsisVertical menu button).',
    '  action: tap | toggle (flip a toggle or tick a check) | type ("text" is what to type, max 40, never a real password) | hold (long press) | scroll (scroll down to the target) | look (no touch: point out the target, or the whole screen when target is -1).',
    `  callout: the instruction on screen in the video's language, one short line (max ${L.callout}), naming the label as it appears on the phone (e.g. "Privacy-তে ট্যাপ করুন"). step: the step number shown in a badge (1, 2, 3...); 0 for the intro and the closing scene.`,
  ].join('\n');
}

module.exports = { PHONE_TYPES, ELEMENT_KINDS, OVERLAYS, WITH_ITEMS, ACTIONS, ICONS, LIMIT, MASK, checkElement, checkScreen, checkPhoneVisual, afterAction, phonePrompt };
