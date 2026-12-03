const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/direction');

const load = () => import('../src/remotion/sfxMap.js');

test('every transition the composition can draw has a sound, and every sound is one we ship', async () => {
  const M = await load();
  for (const t of D.TRANSITIONS) {
    const s = M.transitionSound(t);
    assert.ok(M.TRANSITION_SOUND[t], `${t} has no sound`);
    assert.ok(D.SOUNDS.includes(s.sound), `${t} -> ${s.sound} is not in SOUNDS`);
    assert.ok(s.volume > 0 && s.volume <= 0.5, `${t} volume`);
  }
  for (const m of M.MOVEMENT_SOUNDS) assert.ok(D.SOUNDS.includes(m), m);
});

test('a phone step is a tap, a punch camera thuds, slow camera moves stay silent', async () => {
  const M = await load();
  assert.equal(M.transitionSound('cut', { phoneStep: true }).sound, 'mouse-click');
  assert.equal(M.cameraSound('punch').sound, 'impact');
  for (const c of D.CAMERAS.filter((x) => x !== 'punch')) assert.equal(M.cameraSound(c), null, c);
  assert.ok(D.SOUNDS.includes(M.cameraSound('punch').sound));
});

test('the sounds differ with the transition feel: calm fade is quieter than a slide, a flash is a hit', async () => {
  const M = await load();
  assert.ok(M.transitionSound('fade').volume < M.transitionSound('slideLeft').volume);
  assert.equal(M.transitionSound('flashCut').sound, 'impact');
  assert.equal(M.transitionSound('cut').sound, 'tick');
});
