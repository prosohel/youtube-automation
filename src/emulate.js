// Claude drives the virtual phone (src/emulator.js) to a goal and records it: one screenshot of the screen before each
// action, one of the screen it ended on, and the action taken. The screenshots, in order, are exactly what the phone
// tutorial (src/tutorial.js) takes as its input, so a recording turns into a video the same way uploaded ones do.

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { askJson } = require('./llm');
const { log } = require('./util');
const { throwIfStopped } = require('./cancel');
const emu = require('./emulator');

const MAX_STEPS = 11; // + the final screen = 12 = MAX_SCREENS of the tutorial
const ACTION_NAMES = ['tap', 'hold', 'type', 'scroll', 'back', 'home'];

const STEP_SCHEMA = {
  type: 'object',
  properties: {
    done: { type: 'boolean' },
    action: { type: 'string', enum: ACTION_NAMES },
    node: { type: 'integer' },
    text: { type: 'string' },
    direction: { type: 'string', enum: ['down', 'up'] },
    why: { type: 'string' },
  },
  required: ['done', 'why'],
};

/** The prompt for one decision; `steps` are the actions taken so far. */
function stepPrompt(goal, { elements, size, steps, imageName }) {
  const so = steps.length ? steps.map((s, i) => `${i + 1}. ${s.action}${s.label ? ` "${s.label}"` : ''}${s.text ? ` "${s.text}"` : ''}${s.changed === false ? ' (the screen did not change)' : ''}`).join('\n') : '(none yet)';
  return `You are operating a real Android phone (an emulator) to record a short how-to tutorial.

Goal: ${goal}
The screen now: Read ${imageName} (a ${size.width}x${size.height} screenshot).
Elements on it (index | label | kind | centre x,y):
${elements}

Steps taken so far:
${so}

Choose the ONE next action that gets closest to the goal by the shortest route an ordinary user would take.
- tap / hold: "node" is the element's index. type: "text" is plain English letters and digits only; "node" is the field to tap first (omit if it already has focus). scroll: "direction" down shows what is further down. back / home: no node.
- When the screen already shows the goal done (for example the switch is on), answer done: true and no action. Do not do extra steps.
- If the last action did nothing or went the wrong way, go back or try another element; never repeat an action that did not change the screen.
- Safety: never type or reveal a password, PIN, code or account; never erase, reset, uninstall, buy, call, send or post anything; never change a setting other than the goal's.
- "why": one short sentence (it is for the log).`;
}

/**
 * Drive the phone to `goal`. opts: outDir (where screen-NN.png and steps.json go), start ('settings' | 'chrome' | 'home' |
 * null to start where the phone is), maxSteps, log. Returns { goal, dir, screens: [paths], steps: [...], reached }.
 */
async function recordGoal(goal, { outDir, start = 'settings', maxSteps = MAX_STEPS, log: say = log, settleMs = 1600 } = {}) {
  if (!String(goal || '').trim()) throw new Error('Say what to do on the phone (the goal)');
  const serial = await emu.ensureDevice();
  const size = await emu.screenSize();
  fs.mkdirSync(outDir, { recursive: true });
  // Claude Code reads the current screenshot from its own folder; the numbered ones stay in outDir.
  const work = path.join(os.tmpdir(), `yt-emulate-${crypto.randomBytes(6).toString('hex')}`);
  fs.mkdirSync(work, { recursive: true });
  const steps = [];
  const screens = [];
  let reached = false;
  say(`Phone ${serial} ${size.width}x${size.height}: "${goal}"`);
  try {
    if (start) {
      await emu.reset(start); // a known starting place, whatever the last recording left behind
      await emu.openApp(start);
      await emu.sleep(settleMs * 2);
    }
    let lastLabels = '';
    for (let i = 0; i <= maxSteps; i++) {
      throwIfStopped(); // "Stop" on a video being made
      const file = path.join(outDir, `screen-${String(i + 1).padStart(2, '0')}.png`);
      await emu.screenshot(file);
      const list = await emu.readScreen(size);
      const labels = list.map((n) => n.label).join('|');
      if (steps.length) steps[steps.length - 1].changed = labels !== lastLabels;
      lastLabels = labels;
      screens.push(file);
      if (i === maxSteps) break; // the last screen is kept, no further action
      fs.copyFileSync(file, path.join(work, 'current.png'));
      const answer = await askJson({
        prompt: stepPrompt(goal, { elements: emu.describeNodes(list), size, steps, imageName: 'current.png' }),
        name: 'next_step',
        description: 'The next action on the phone, or done.',
        schema: STEP_SCHEMA,
        tools: ['Read'],
        cwd: work,
        images: [path.join(work, 'current.png')],
        maxTokens: 600,
      });
      if (answer.done) {
        reached = true;
        say(`Done: ${answer.why}`);
        break;
      }
      const node = Number.isInteger(answer.node) ? list.find((n) => n.index === answer.node) || null : null;
      const step = { action: answer.action, label: node ? node.label : '', text: answer.text || '', direction: answer.direction || 'down', why: answer.why, screen: path.basename(file), node: node ? { index: node.index, cx: node.cx, cy: node.cy, checkable: node.checkable, checked: node.checked } : null };
      say(`Step ${i + 1}: ${step.action}${step.label ? ` "${step.label}"` : ''} - ${answer.why}`);
      try {
        await emu.run(answer.action, { node, text: answer.text, direction: answer.direction, ...size });
      } catch (e) {
        step.error = e.message;
        say(`  could not do it: ${e.message}`);
      }
      steps.push(step);
      await emu.sleep(settleMs);
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  const result = { goal, dir: outDir, screens, steps, reached };
  fs.writeFileSync(path.join(outDir, 'steps.json'), JSON.stringify(result, null, 2));
  return result;
}

/**
 * A recording the tutorial can be made from: it did something, and it reached the goal. Throws otherwise with a
 * message fit for the video's error line.
 */
function assertRecorded(r) {
  if (!r.steps.length) throw new Error('The phone already shows "' + r.goal + '", so there was nothing to record. Switch that setting back on the phone, then Retry');
  if (!r.reached) throw new Error('The goal was not reached in ' + r.steps.length + ' steps (' + r.goal + '). Make the goal smaller or say it more clearly, then Retry');
  return r;
}

module.exports = { assertRecorded, recordGoal, stepPrompt, STEP_SCHEMA, MAX_STEPS };
