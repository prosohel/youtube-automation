const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const S = require('../server/screens');

const out = () => fs.mkdtempSync(path.join(os.tmpdir(), 'screens-'));
const jpeg = (extra = 'x') => `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(extra)]).toString('base64')}`;
const png = () => `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]).toString('base64')}`;

test('staged screenshots move to the video folder in the order given', () => {
  const dir = out();
  const a = S.stageScreen(dir, jpeg('a'));
  const b = S.stageScreen(dir, png());
  S.checkScreenIds(dir, [b, a]);
  const names = S.adoptScreens(dir, 'v_abc', [b, a]);
  assert.deepEqual(names, ['01.png', '02.jpg']);
  assert.ok(S.screenFile(dir, { id: 'v_abc', screens: names }, 1).endsWith(path.join('v_abc', '02.jpg')));
  assert.equal(S.screenFile(dir, { id: 'v_abc', screens: names }, 5), null);
  S.removeScreens(dir, 'v_abc');
  assert.equal(fs.existsSync(path.join(dir, 'uploads', 'v_abc')), false);
});

test('only real JPEG or PNG data is accepted', () => {
  const dir = out();
  assert.throws(() => S.stageScreen(dir, 'hello'), /JPEG or PNG/);
  assert.throws(() => S.stageScreen(dir, `data:image/jpeg;base64,${Buffer.from('<svg>').toString('base64')}`), /not a JPEG/);
  assert.throws(() => S.stageScreen(dir, 'data:image/gif;base64,R0lG'), /JPEG or PNG/);
});

test('unknown, malformed or too many ids are refused before a video is made', () => {
  const dir = out();
  assert.throws(() => S.checkScreenIds(dir, []), /list/);
  assert.throws(() => S.checkScreenIds(dir, ['../../etc/passwd']), /not found/);
  assert.throws(() => S.checkScreenIds(dir, ['a'.repeat(24)]), /not found/);
  assert.throws(() => S.checkScreenIds(dir, Array(S.MAX_SCREENS + 1).fill('a'.repeat(24))), /At most/);
});

test('staged files nobody used are swept after a day', () => {
  const dir = out();
  const id = S.stageScreen(dir, jpeg());
  S.sweepStage(dir, Date.now() + 25 * 3600e3);
  assert.throws(() => S.checkScreenIds(dir, [id]), /not found/);
});
