// The drama cast's arms while they talk (src/remotion/drama/People.jsx armsAt): the gesture must read as a real arm.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const esbuild = require('esbuild');

const built = esbuild.buildSync({
  entryPoints: [path.join(__dirname, '../src/remotion/drama/People.jsx')],
  bundle: true, write: false, platform: 'node', format: 'cjs', external: ['remotion', 'react'],
});
const mod = { exports: {} };
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require);
const { armsAt } = mod.exports;

const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const SEEDS = [1, 2, 3, 4, 5];

test('a talking person\'s elbows never jump or cross the chest, and the arms keep their length', () => {
  for (const seed of SEEDS) {
    let prev = null;
    for (let t = 0; t < 400; t++) {
      const [l, r] = armsAt('stand', t, 1, seed);
      const at = `seed ${seed}, frame ${t}`;
      assert.ok(r[1][0] >= r[0][0], `right elbow inside the body: ${at}`);
      assert.ok(l[1][0] <= l[0][0], `left elbow inside the body: ${at}`);
      for (const [i, arm] of [l, r].entries()) {
        assert.ok(arm[1][1] > arm[0][1] + 90, `elbow winged up to the shoulder: ${at}`);
        const fore = dist(arm[1], arm[2]); // may foreshorten sideways, never stretch
        assert.ok(Math.abs(dist(arm[0], arm[1]) - 128) < 0.01 && fore > 80 && fore < 124.01, `bone length: ${at}`);
        assert.ok(arm[2][0] > -10 && arm[2][0] < 410, `hand reaches out of its own space: ${at}`);
        if (prev) {
          assert.ok(dist(arm[1], prev[i][1]) < 8, `elbow jumps: ${at}`);
          assert.ok(dist(arm[2], prev[i][2]) < 45, `hand jumps: ${at}`);
        }
      }
      prev = [l, r];
    }
  }
});

test('talking does lift a hand, and no gesture leaves the arms at rest', () => {
  const rest = armsAt('stand', 0, 0, 1);
  for (const seed of SEEDS) {
    let top = Infinity;
    for (let t = 0; t < 400; t++) {
      top = Math.min(top, ...armsAt('stand', t, 1, seed).map((a) => a[2][1]));
      assert.deepEqual(armsAt('stand', t, 0, seed), rest);
    }
    assert.ok(top < 420, `seed ${seed}: highest hand y ${top}`);
  }
});
