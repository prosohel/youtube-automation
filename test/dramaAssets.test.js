const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../src/dramaAssets');
const { validateVisuals } = require('../src/graphics');

const RICKSHAW = '<g stroke="#5a3524" stroke-width="4"><circle cx="110" cy="338" r="40" fill="none"/><rect x="150" y="248" width="190" height="26" rx="8" fill="#f1c63d"/></g>';
const kinds = (n, out = []) => {
  out.push(n.tag);
  n.children.forEach((c) => kinds(c, out));
  return out;
};

test('a valid asset keeps its shapes and numbers', () => {
  const r = A.sanitizeSvg(RICKSHAW);
  assert.ok(r);
  assert.deepEqual(kinds(r.tree), ['g', 'g', 'circle', 'rect']);
  assert.equal(r.tree.children[0].children[1].attrs.fill, '#f1c63d');
});

test('scripts, events, links, images, uses, animations, styles and text never get in', () => {
  const evil = `<svg onload="x()"><script>alert(1)</script><style>*{x:y}</style><foreignObject><div/></foreignObject>
    <image href="http://evil/x.png"/><use xlink:href="#a"/><a href="javascript:1"><rect x="0" y="0" width="9" height="9"/></a>
    <text x="0" y="0">hi</text><g onclick="x()" href="#"><rect x="1" y="2" width="30" height="40" fill="#fff" onmouseover="x()"><animate attributeName="x" to="9"/></rect></g></svg>`;
  const r = A.sanitizeSvg(evil);
  assert.ok(r);
  assert.deepEqual(kinds(r.tree), ['g', 'g', 'rect']); // only the plain g > rect survives (the <a> and its rect go with it)
  const json = JSON.stringify(r.tree);
  for (const bad of ['script', 'onload', 'onclick', 'onmouseover', 'href', 'animate', 'javascript', 'evil', 'foreignObject', 'text']) assert.ok(!json.includes(bad), bad);
});

test('url(...) paints become a flat stand-in, a style attribute is folded into plain paint attributes', () => {
  const r = A.sanitizeSvg('<rect x="0" y="0" width="50" height="40" fill="url(#g)" style="stroke:#123;stroke-width:3;background:url(x)"/>');
  const a = r.tree.children[0].attrs;
  assert.equal(a.fill, '#b8ad9a');
  assert.equal(a.stroke, '#123');
  assert.equal(a['stroke-width'], '3');
  assert.equal(a.style, undefined);
  assert.equal(r.stats.degraded, 1);
});

test('geometry must be numbers, path data must look like path data, colour names map to hex', () => {
  assert.equal(A.sanitizeSvg('<rect x="0" y="0" height="40"/>'), null, 'a rect without a width is dropped');
  assert.equal(A.sanitizeSvg('<rect x="a" y="0" width="50" height="40"/>'), null, 'a bad number drops the shape, it is not moved to the origin');
  assert.equal(A.sanitizeSvg('<rect y="0" width="50" height="40"/>').tree.children[0].attrs.x, undefined, 'an absent optional number stays absent (0)');
  assert.equal(A.sanitizeSvg('<path d="M 0 0 L 10 10 <script>"/>'), null);
  assert.equal(A.sanitizeSvg('<path d="M 0 0 L url(#a)"/>'), null);
  assert.equal(A.sanitizeSvg('<circle cx="1e9" cy="0" r="5"/>'), null, 'out of range');
  const r = A.sanitizeSvg('<circle cx="5" cy="5" r="5" fill="red" transform="translate(5,5) rotate(20)"/><circle cx="5" cy="5" r="5" transform="matrix(1 2 3 4 5 6)"/>');
  assert.equal(r.tree.children[0].attrs.fill, '#d9483c');
  assert.equal(r.tree.children[0].attrs.transform, 'translate(5,5) rotate(20)');
  assert.equal(r.tree.children[1].attrs.transform, undefined);
});

test('the size caps hold: element count, depth, text length', () => {
  const many = Array.from({ length: 300 }, () => '<rect x="0" y="0" width="5" height="5"/>').join('');
  const r = A.sanitizeSvg(many);
  assert.ok(kinds(r.tree).length <= A.LIMITS.elements + 1);
  assert.equal(A.sanitizeSvg('x'.repeat(A.LIMITS.chars + 1)), null);
  const deep = '<g>'.repeat(12) + '<rect x="0" y="0" width="5" height="5"/>' + '</g>'.repeat(12);
  assert.equal(A.sanitizeSvg(deep), null, 'nested past the depth limit: nothing drawable is left');
});

test('checking a checked tree gives the same tree (Redo and re-render keep working)', () => {
  const once = A.sanitizeSvg(RICKSHAW).tree;
  const twice = A.sanitizeSvg(once).tree;
  assert.deepEqual(twice, once);
  const items = A.checkItems([{ svg: RICKSHAW, at: 'right', size: 'large', front: true }]);
  assert.deepEqual(A.checkItems(items), items);
});

test('items: bad ones dropped, at / size defaulted, at most three', () => {
  const items = A.checkItems([
    { svg: RICKSHAW, at: 'nowhere', size: 'huge' },
    { svg: '<script>1</script>' },
    { tree: { tag: 'script', attrs: {}, children: [] } },
    null,
    { svg: RICKSHAW }, { svg: RICKSHAW }, { svg: RICKSHAW },
  ]);
  assert.equal(items.length, 3);
  assert.equal(items[0].at, 'left');
  assert.equal(items[0].size, 'medium');
});

test('assets: unique ids, unusable ones dropped, at most six', () => {
  const list = [{ id: 'Rickshaw!', svg: RICKSHAW }, { id: 'rickshaw', svg: RICKSHAW }, { id: 'bad', svg: '<script/>' }, { svg: RICKSHAW }, ...Array.from({ length: 9 }, (_, i) => ({ id: `a${i}`, svg: RICKSHAW }))];
  const out = A.checkAssets(list);
  assert.equal(out[0].id, 'rickshaw');
  assert.equal(new Set(out.map((a) => a.id)).size, out.length);
  assert.ok(out.length <= A.LIMITS.assets);
});

const cast = [{ id: 'rafi', kind: 'boy', name: 'রাফি', skin: '2', color: 'blue' }];
const script = (shots) => ({ cast, scenes: [{ narration: 'রাফি গ্রামে ফিরল', visual: { type: 'drama', shots } }, { narration: 'পরে', visual: { type: 'icon', icon: 'Sparkles' } }] });

test('a shot keeps its items through validation, and validating again changes nothing', () => {
  const s = script([{ kind: 'person', who: 'rafi', place: 'village', items: [{ svg: RICKSHAW, at: 'right', size: 'small' }, { svg: '<script/>', at: 'left' }] }]);
  const once = validateVisuals(s, {});
  const shot = once.scenes[0].visual.shots[0];
  assert.equal(shot.items.length, 1);
  assert.equal(shot.items[0].at, 'right');
  assert.deepEqual(validateVisuals(once, {}).scenes, once.scenes);
});

test('withAssets puts Claude\'s scenery into the shots, drops unknown asset ids, and never throws', async () => {
  const s = validateVisuals(script([{ kind: 'person', who: 'rafi', place: 'village' }, { kind: 'two', who: 'rafi', with: 'rafi', place: 'street' }]), {});
  const ask = async () => ({
    assets: [{ id: 'rickshaw', name: 'Rickshaw', svg: RICKSHAW }, { id: 'broken', svg: '<script>x</script>' }],
    placements: [
      { scene: 0, shot: 0, items: [{ asset: 'rickshaw', at: 'left', size: 'medium' }, { asset: 'broken', at: 'right' }, { asset: 'nope', at: 'right' }] },
      { scene: 0, shot: 5, items: [{ asset: 'rickshaw', at: 'left' }] },
      { scene: 1, shot: 0, items: [{ asset: 'rickshaw', at: 'left' }] },
    ],
  });
  const out = await A.withAssets(s, { ask });
  assert.equal(out.scenes[0].visual.shots[0].items.length, 1);
  assert.equal(out.scenes[0].visual.shots[1].items, undefined);
  assert.deepEqual(validateVisuals(out, {}).scenes, out.scenes);
  // the call fails or answers rubbish: the script is returned as it was
  const before = JSON.stringify(s);
  assert.equal(JSON.stringify(await A.withAssets(JSON.parse(before), { ask: async () => { throw new Error('boom'); } })), before);
  assert.equal(JSON.stringify(await A.withAssets(JSON.parse(before), { ask: async () => ({ assets: 'x', placements: 7 }) })), before);
});

test('the renderer builds elements from trees and the pass is wired into both pipelines, off by DRAMA_ASSETS', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const r = read('src/remotion/drama/Assets.jsx');
  assert.ok(!r.includes('dangerouslySetInnerHTML'));
  assert.match(r, /React\.createElement/);
  assert.match(read('src/remotion/drama/index.jsx'), /<Items items=\{s\.items\}/);
  assert.match(read('server/pipeline.js'), /cfg\.dramaAssets/);
  assert.match(read('src/index.js'), /cfg\.dramaAssets/);
  assert.match(read('src/config.js'), /dramaAssets: \(process\.env\.DRAMA_ASSETS/);
  assert.match(read('server/settings.js'), /key: 'DRAMA_ASSETS'/);
  const p = A.assetPrompt({ title: 't', description: 'd', scenes: [] }, []);
  for (const w of ['#5a3524', '400 x 400', 'y=380', ...A.AT, ...A.SIZES]) assert.ok(p.includes(w), w);
});

test('an item carries the bounding box of what it draws (transforms and paths counted), the same when checked again', () => {
  const tree = A.sanitizeSvg('<g transform="translate(100,50)"><rect x="0" y="0" width="20" height="40" fill="#fff"/><path d="M 0 0 l 30 0 l 0 60 z" fill="#fff"/><circle cx="10" cy="10" r="5" fill="#fff" transform="scale(2)"/></g>').tree;
  assert.deepEqual(A.bboxOf(tree), [100, 50, 130, 110]);
  const items = A.checkItems([{ svg: '<circle cx="200" cy="300" r="30" fill="#fff"/>', box: [0, 0, 1, 1] }]);
  assert.deepEqual(items[0].box, [170, 270, 230, 330], 'worked out from the drawing, a box given is ignored');
  assert.deepEqual(A.checkItems(items), items);
});

test('the renderer keeps items out of the people\'s span and shows none where the ground is not in view', () => {
  const r = fs.readFileSync(path.join(__dirname, '../src/remotion/drama/Assets.jsx'), 'utf8');
  assert.match(r, /avoid/);
  assert.match(r, /feet > bottom/);
  const shot = fs.readFileSync(path.join(__dirname, '../src/remotion/drama/index.jsx'), 'utf8');
  assert.equal(shot.match(/avoid=\{avoid\}/g).length, 2);
  assert.match(shot, /const avoid = \[Math\.min\(\.\.\.xs\) - move/, 'scenery must not follow someone who runs across');
});
