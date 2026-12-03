const fs = require('fs');
const path = require('path');

/**
 * Stand-ins for the real pipeline stages. Every call is pushed to `calls`.
 * opts: { title, scenes = 5, failVoiceOn: 'scene-02.mp3', renderFailsOnce, delayMs, outDir, onRender(args), questionInfo, noQuestionReason }
 */
function fakeDeps(calls, opts = {}) {
  const wait = () => new Promise((r) => setTimeout(r, opts.delayMs || 0));
  let renderFailed = false;
  return {
    findTopic: async (category) => {
      calls.push(`topic:${category || ''}`);
      await wait();
      return { topic: 'auto topic', angle: 'a', hook: 'h', searchQuery: 'q' };
    },
    // Question mode: none found unless opts.questionInfo is given; opts.noQuestionReason is logged through opts.log.
    findQuestions: async (category, { log } = {}) => {
      calls.push(`questions:${category || ''}`);
      await wait();
      if (opts.questionInfo) return opts.questionInfo;
      if (log && opts.noQuestionReason) log(opts.noQuestionReason);
      return null;
    },
    writeScript: async () => {
      calls.push('script');
      await wait();
      return {
        title: opts.title || 'শিরোনাম',
        description: 'desc',
        tags: ['ai'],
        style: {},
        scenes: Array.from({ length: opts.scenes || 5 }, (_, i) => ({ narration: `scene ${i}` })),
      };
    },
    // Question mode's script: hook, one question card and its reveal, closing.
    writeQuestionScript: async (info) => {
      calls.push(`questionScript:${info.questions.length}`);
      await wait();
      const card = { text: 'শতকরা ক্ষতি কত?', options: ['লাভ 25%', 'ক্ষতি 25%', 'লাভ 10%', 'ক্ষতি 50%'], answer: 3 };
      return {
        title: opts.title || 'প্রশ্ন সমাধান',
        description: 'desc',
        tags: ['math'],
        style: { theme: 'neon' },
        scenes: [
          { narration: 'হুক', headline: 'h', visual: { type: 'icon', icon: 'GraduationCap' }, broll: false },
          { narration: 'প্রশ্ন', headline: '', visual: { type: 'question', ...card, countdown: 3, source: null }, broll: false },
          { narration: 'সঠিক উত্তর ঘ।', headline: '', visual: { type: 'reveal', ...card }, broll: false },
          { narration: 'সাবস্ক্রাইব', headline: '', visual: { type: 'icon', icon: 'Bell' }, broll: false },
        ],
      };
    },
    // Phone tutorial's script: one redrawn screen, an opening look and one tap on it. Records the files it was given.
    writeTutorialScript: async (info, files) => {
      calls.push(`tutorialScript:${files.map((f) => path.basename(f)).join(',')}`);
      await wait();
      return {
        title: opts.title || 'টিউটোরিয়াল',
        description: 'desc',
        tags: ['phone'],
        style: { theme: 'glass' },
        screens: [{ app: 'WhatsApp', accent: '#008069', elements: [{ kind: 'appbar', title: 'Settings' }, { kind: 'row', title: 'Privacy' }] }],
        scenes: [
          { narration: 'শুরু', headline: 'h', visual: { type: 'phone', screen: 0, action: 'look', target: -1, step: 0 } },
          { narration: 'প্রাইভেসি চাপুন', headline: 'h', visual: { type: 'phone', screen: 0, action: 'tap', target: 1, step: 1, callout: 'Privacy-তে ট্যাপ করুন' } },
        ],
      };
    },
    // Phone tutorial recorded on the emulator: two screens (a step and the result). Records its goal and start.
    recordEmulator: async (goal, o) => {
      calls.push(`record:${goal}:${o.start}`);
      await wait();
      if (opts.recordFails) throw new Error(opts.recordFails);
      return { goal, reached: true, steps: [{ action: 'tap' }], screens: ['screen-01.png', 'screen-02.png'].map((n) => path.join(o.outDir, n)) };
    },
    resolveStyle: () => ({ theme: { id: 'neon', seed: 7 } }),
    pickProvider: () => ({ name: 'eleven' }),
    edgeProvider: () => ({ name: 'edge', edge: true }),
    synthScene: async (provider, text, file) => {
      calls.push(`voice:${provider.name}:${path.basename(file)}`);
      await wait();
      if (opts.failVoiceOn && provider.name === 'eleven' && file.endsWith(opts.failVoiceOn)) throw new Error('quota exceeded');
      fs.writeFileSync(file, `audio by ${provider.name}`);
    },
    audioDuration: async (file) => (fs.existsSync(file) ? 2.5 : 0),
    renderAny: async (args) => {
      const { slug, scenes } = args;
      if (opts.onRender) opts.onRender(args);
      const mp4 = path.join(opts.outDir, `${slug}.mp4`);
      calls.push(`render:existed=${fs.existsSync(mp4)}:scenes=${scenes.length}`);
      await wait();
      fs.writeFileSync(mp4, 'partial');
      if (opts.renderFailsOnce && !renderFailed) {
        renderFailed = true;
        throw new Error('chrome crashed');
      }
      fs.writeFileSync(mp4, 'mp4');
      return { videoFile: mp4, thumbFile: null, credits: ['Emoji: CC BY'], ...(opts.renderResult || {}) };
    },
    renderThumbnail: async (args) => {
      const jpg = path.join(opts.outDir, `${args.slug}.jpg`);
      calls.push(`thumb:${args.thumbnail ? args.thumbnail.style : 'none'}`);
      await wait();
      fs.writeFileSync(jpg, 'jpg');
      return { thumbFile: jpg };
    },
  };
}

module.exports = { fakeDeps };
