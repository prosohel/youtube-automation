// Let Claude drive the virtual phone to a goal and keep the screenshots.
// Usage: npm run emulate -- "Turn on dark theme" [--start=settings|chrome|home|none] [--max=8] [--out=output/emulator/<name>]
// Needs a phone adb can see: start the emulator first (Android Studio > Device Manager, or `emulator -avd <name>`).
const path = require('path');
const cfg = require('./config');
const { log } = require('./util');
const { recordGoal } = require('./emulate');

const arg = (k, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.slice(k.length + 3) : def;
};

(async () => {
  const goal = process.argv.slice(2).filter((a) => !a.startsWith('--')).join(' ');
  const start = arg('start', 'settings');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const out = path.resolve(arg('out', path.join(cfg.OUT_DIR || 'output', 'emulator', stamp)));
  const r = await recordGoal(goal, { outDir: out, start: start === 'none' ? null : start, maxSteps: Number(arg('max', 8)) });
  log(`${r.reached ? 'Reached the goal' : 'Stopped before the goal'} in ${r.steps.length} step(s): ${out}`);
})().catch((e) => {
  log(`FAILED: ${e.message}`);
  process.exit(1);
});
