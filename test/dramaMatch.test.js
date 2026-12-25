// The picture shows what the voice says: the checker's repairs, the line timing, the scene check and its wiring.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../src/dramaVisuals');
const { matchScenes } = require('../src/dramaMatch');
const { designPrompt } = require('../src/design');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const cast = [
  { id: 'baba', kind: 'father', name: 'বাবা', skin: '2', color: 'white' },
  { id: 'rafi', kind: 'boy', name: 'রাফি', skin: '2', color: 'blue' },
];
const check = (shots, narration = 'এক দুই তিন চার') => D.checkDramaVisual({ type: 'drama', shots }, { cast, narration });
const same = (v, narration) => assert.deepEqual(D.checkDramaVisual(v, { cast, narration }), v);

test('a cue of two words cuts on the first of them', () => {
  assert.equal(D.cueIndex('রাতে বাবা চোখ খুললেন রাফির হাত ধরে'.split(' '), 'রাফির হাত', 0), 4);
});

test('hands hold what the script names, for either person, and never a stand-in', () => {
  const v = check([{ kind: 'two', who: 'baba', with: 'rafi', pose: 'hips', withPose: 'hold', withHold: 'phone' }]);
  assert.equal(v.shots[0].withHold, 'phone');
  assert.equal(v.shots[0].b.pose, 'hold');
  same(v, 'এক দুই তিন চার');
  assert.equal(check([{ kind: 'person', who: 'rafi', pose: 'hold' }]).shots[0].a.pose, 'stand');
  assert.equal(check([{ kind: 'person', who: 'rafi', hold: 'phone' }]).shots[0].a.pose, 'hold');
});

test('a patient lies in the ward, by day when the script says so; a fall or a run shows the whole body', () => {
  const v = check([{ kind: 'person', who: 'baba', mood: 'sleep', place: 'hospital', night: false }]);
  assert.deepEqual([v.shots[0].a.pose, v.shots[0].place, v.shots[0].night, v.shots[0].frame], ['lie', 'hospital', false, 'full']);
  same(v, 'এক দুই তিন চার');
  assert.equal(check([{ kind: 'person', who: 'rafi', pose: 'run', frame: 'close', place: 'street' }]).shots[0].frame, 'full');
  assert.equal(check([{ kind: 'person', who: 'baba', mood: 'sleep', place: 'bedroom' }]).shots[0].a.pose, 'stand'); // asleep at home: as before
});

test('unconscious on the road is never a bed at home, even without the lie pose', () => {
  assert.equal(check([{ kind: 'person', who: 'baba', mood: 'sleep', pose: 'sit', place: 'street' }]).shots[0].a.pose, 'lie');
});

test('a split keeps what each one holds; shots that cannot draw a pose or a prop fall back to standing', () => {
  const v = check([{ kind: 'split', who: 'baba', with: 'rafi', pose: 'lie', withPose: 'hold', withHold: 'book' }]);
  assert.deepEqual([v.shots[0].a.pose, v.shots[0].b.pose, v.shots[0].withHold], ['stand', 'hold', 'book']);
  same(v, 'এক দুই তিন চার');
  for (const pose of ['hold', 'run', 'lie', 'away', 'holdhand']) assert.equal(check([{ kind: 'call', who: 'rafi', pose }]).shots[0].a.pose, 'stand', pose);
});

test('hands are held by both, and by the visitor beside a bed', () => {
  const poses = (s) => { const v = check([{ kind: 'two', who: 'baba', with: 'rafi', ...s }]); same(v, 'এক দুই তিন চার'); return [v.shots[0].a.pose, v.shots[0].b.pose]; };
  assert.deepEqual(poses({ pose: 'holdhand', place: 'home' }), ['holdhand', 'holdhand']);
  assert.deepEqual(poses({ pose: 'lie', withPose: 'holdhand', place: 'hospital' }), ['lie', 'bedside']);
  assert.deepEqual(poses({ pose: 'lie', withPose: 'holdhand', place: 'street' }), ['lie', 'chest']);
  assert.equal(check([{ kind: 'person', who: 'rafi', pose: 'holdhand' }]).shots[0].a.pose, 'stand');
});

test('a cut to someone else waits until the quoted line is over', () => {
  const n = 'বাবা বললেন, "এসব ফালতু জিনিস, আমার কিছু হবে না।" রাফি চুপ করে রইল।';
  const say = { kind: 'person', who: 'baba', say: 'এসব ফালতু জিনিস, আমার কিছু হবে না' };
  let v = check([say, { kind: 'person', who: 'rafi', cue: 'কিছু' }], n);
  assert.equal(n.split(' ')[v.shots[1].at], 'রাফি');
  same(v, n);
  v = check([say, { kind: 'two', who: 'rafi', with: 'baba', cue: 'কিছু' }], n); // the speaker is still there
  assert.equal(n.split(' ')[v.shots[1].at], 'কিছু');
  const end = 'বাবা বললেন, "আমার কিছু হবে না।"';
  assert.equal(check([say, { kind: 'person', who: 'rafi', cue: 'কিছু' }], end).shots.length, 1); // nothing left after the line
});

test('a line is spoken only on its own quoted words', () => {
  const src = read('src/remotion/timeline.js').replace(/^export /gm, '');
  const { lineFrames } = new Function(`${src}; return { lineFrames };`)();
  const n = 'বাবা হেসে বললেন, "দুই মিনিট দে।" ফলো করে রাখুন';
  const starts = n.split(' ').map((_, i) => i * 10);
  const ask = (o) => lineFrames({ narration: n, say: 'দুই মিনিট দে', starts, first: 0, last: Infinity, end: 95, ...o });
  assert.deepEqual(ask(), [30, 60]);
  assert.deepEqual(ask({ first: 6 }), []); // the narrator is talking in this shot
  assert.equal(ask({ narration: 'কোনো উদ্ধৃতি নেই' }), null);
  assert.deepEqual(ask({ narration: 'ক "এক দুই" খ "দুই মিনিট দে"', starts: [0, 10, 20, 30, 40, 50, 60] }), [40, 95]); // the quote that is this line
});

const story = () => ({
  title: 't', cast,
  scenes: [
    { narration: 'কথা শুনেই সে দৌড়ে বেরিয়ে গেল।', visual: check([{ kind: 'person', who: 'rafi', place: 'street' }], 'কথা শুনেই সে দৌড়ে বেরিয়ে গেল।') },
    { narration: 'বাবা বসে আছেন।', visual: check([{ kind: 'person', who: 'baba', pose: 'sit' }], 'বাবা বসে আছেন।') },
  ],
});

test('the scene check corrects the wrong scene, keeps the right one and looks once more at what it changed', async () => {
  const s = story();
  const right = JSON.stringify(s.scenes[1]);
  const prompts = [];
  const answers = [{ scenes: [{ scene: 0, problem: 'he stands', shots: [{ kind: 'person', who: 'rafi', pose: 'run', mood: 'scared', place: 'street' }], mustShow: 'Rafi bursting out of the office door' }] }, { scenes: [{ scene: 1, problem: 'not asked', shots: [{ kind: 'person', who: 'rafi' }] }] }];
  await matchScenes(s, { language: 'Bangla', ask: async ({ prompt }) => { prompts.push(prompt); return answers[prompts.length - 1]; } });
  assert.equal(s.scenes[0].visual.shots[0].a.pose, 'run');
  assert.match(s.scenes[0].mustShow, /office door/);
  assert.equal(JSON.stringify(s.scenes[1]), right);
  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /CHECK these scenes: 0, 1\./);
  assert.match(prompts[1], /CHECK these scenes: 0\./);
  assert.match(prompts[0], /"id": "rafi"/);
});

test('an unusable correction, a maths shot or a failed call leaves the script as it was', async () => {
  const run = async (s, ask) => { const before = JSON.stringify(s); await matchScenes(s, { language: 'Bangla', ask }); assert.equal(JSON.stringify(s), before); };
  await run(story(), async () => { throw new Error('down'); });
  await run(story(), async () => ({ scenes: [{ scene: 0, problem: 'x', shots: [{ kind: 'person', who: 'stranger' }] }, { scene: 9, problem: 'x' }, null] }));
  const m = story();
  m.scenes[0].visual.shots = [{ kind: 'sum', at: 0 }];
  await run(m, async () => ({ scenes: [{ scene: 0, problem: 'x', shots: [{ kind: 'person', who: 'baba' }] }] }));
});

test('the check runs before the scenery in both pipelines, and the design pass gets the drama rules only for a drama', () => {
  for (const f of ['server/pipeline.js', 'src/index.js']) {
    const src = read(f);
    assert.ok(src.indexOf('matchScenes(script)') > 0 && src.indexOf('matchScenes(script)') < src.indexOf('withAssets(script)'), f);
    assert.match(src, /cfg\.dramaMatch/);
  }
  const o = { dir: '.', isShort: true, fps: 30, sceneCount: 5, language: 'Bangla' };
  assert.match(designPrompt({ ...o, drama: true }), /mustShow[\s\S]*yt\/drama\/People/);
  assert.match(designPrompt({ ...o, drama: true }), /start \(= 0\)/);
  assert.doesNotMatch(designPrompt(o), /THIS IS A DRAMA/);
});

test('someone lying down is drawn from the side, face to the sky, and the bedroom shows one bed', () => {
  const fs = require('node:fs');
  const read = (f) => fs.readFileSync(require('node:path').join(__dirname, '../src/remotion/drama', f), 'utf8');
  const shots = read('index.jsx');
  assert.match(shots, /BACK \* s\}\) scale\(\$\{s\}\) rotate\(-90\)`\}>\s*<PersonSide /);
  assert.equal(shots.match(/bed=\{(false|lyingAt < 0)\}/g).length, 2);
  const side = read('LieSide.jsx');
  assert.doesNotMatch(side, /Math\.random|Date\.now/);
});
