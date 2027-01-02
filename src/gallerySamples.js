// One raw sample per scene graphic for `npm run render:gallery`. Library samples use labels at
// exactly their character limits (see src/graphics.js) so the gallery shows the worst case.

// 44th BCS preliminary, question 1 (mathsuggestion.com): the question the exam looks were designed with.
const BCS_Q1 = {
  text: 'ক্রয়মূল্য বিক্রয়মূল্যের দ্বিগুণ হলে শতকরা লাভ বা ক্ষতির পরিমাণ কত?',
  options: ['লাভ 25%', 'ক্ষতি 25%', 'লাভ 10%', 'ক্ষতি 50%'],
  answer: 3,
};

module.exports = [
  { name: 'figures-laptop', visual: { type: 'figures', scene: 'laptop', label: 'রাত দুটোয় বসে ক্লায়েন্টের রিভিশন করা ফ্রিল্যান্সার' } },
  { name: 'figures-podium', visual: { type: 'figures', scene: 'podium', label: 'ফাইভারের সিইও ঘোষণা দিলেন' } },
  { name: 'figures-group', visual: { type: 'figures', scene: 'group', count: 5, highlight: 2, label: 'একশ জনের মধ্যে একজন কাজ পান' } },
  { name: 'figures-phone', visual: { type: 'figures', scene: 'phone', label: 'ক্লায়েন্ট এখন নিজেই এআই দিয়ে করে নেন' } },
  { name: 'figures-handshake', visual: { type: 'figures', scene: 'handshake' } },
  { name: 'crowd-walk', visual: { type: 'crowd', mode: 'walk', count: 14, highlight: 5, label: 'প্রতি দশজন কর্মীর একজনের চাকরি এআই নিয়ে নেবে বলে ভয়' } },
  { name: 'crowd-queue', visual: { type: 'crowd', mode: 'queue', count: 10, highlight: 0, label: 'নতুন মডেলের জন্য লাইনে দাঁড়ানো মানুষ' } },
  { name: 'crowd-gather', visual: { type: 'crowd', mode: 'gather', count: 20 } },
  { name: 'cityscape', visual: { type: 'cityscape', label: 'এক বছরে ডেটা সেন্টারে খরচ হয়েছে তিনশ বিলিয়ন ডলার' } },
  { name: 'worldMap', visual: { type: 'worldMap', markers: [{ label: 'ঢাকা', lat: 23.8, lon: 90.4 }, { label: 'দুবাই', lat: 25.2, lon: 55.3 }, { label: 'সিলিকন ভ্যালি', lat: 37.4, lon: -122 }], label: 'ফ্রিল্যান্সারের টাকা কোন পথে বাংলাদেশে আসে' } },
  { name: 'metaphor-castle', visual: { type: 'metaphor', kind: 'castle', label: 'গুগলের পরিখা: সার্চের অভ্যাস' } },
  { name: 'metaphor-bubble', visual: { type: 'metaphor', kind: 'bubble', label: 'এআই বাবল কি ফাটতে যাচ্ছে?' } },
  { name: 'metaphor-balance', visual: { type: 'metaphor', kind: 'balance', label: 'গতি বনাম নিরাপত্তা' } },
  { name: 'metaphor-fire', visual: { type: 'metaphor', kind: 'fire', label: 'প্রতি মাসে পুড়ছে একশ কোটি টাকা' } },
  { name: 'metaphor-bridge', visual: { type: 'metaphor', kind: 'bridge', label: 'পুরনো চাকরি থেকে নতুন দক্ষতায়' } },
  { name: 'bars-pointer', visual: { type: 'bars', pointer: true, highlight: 1, unit: 'বিলিয়ন ডলার', bars: [{ label: 'মাইক্রোসফট', value: 80 }, { label: 'গুগল', value: 75 }, { label: 'মেটা', value: 65 }, { label: 'অ্যামাজন', value: 100 }] } },
  { name: 'phoneApps', visual: { type: 'phoneApps', apps: ['ক্যানভা', 'ক্লড', 'চ্যাটজিপিটি', 'ফিগমা'], label: 'একটা ফোনেই পুরো ডিজাইন স্টুডিও, কোনো ল্যাপটপ ছাড়াই' } },
  { name: 'wireframe', visual: { type: 'wireframe', title: 'নিজের পোর্টফোলিও সাইট: কাজ, দাম আর যোগাযোগ', url: 'sohel-design.com', button: 'অর্ডার করুন' } },
  { name: 'orgTree', visual: { type: 'orgTree', root: 'ফ্রিল্যান্স আয়ের উৎস', children: ['ডিজাইন ক্লায়েন্ট', 'নিজের টেমপ্লেট', 'ইউটিউব', 'কোর্স বিক্রি'] } },
  // Developer scenes (src/devVisuals.js), worst case: ten lines of forty-four characters, eight terminal lines, six steps.
  { name: 'codeBlock', visual: { type: 'codeBlock', lang: 'js', file: 'server.js', focus: [3, 4], label: 'একটা রুট আর তার উত্তর', code: ['const express = require("express");', 'const app = express();', 'app.get("/api/users/:id", async (req, res) => {', '  const user = await db.find(req.params.id);', '  if (!user) return res.status(404).end();', '  res.json(user);', '});', '', '// listen on the port from the environment', 'app.listen(process.env.PORT || 3000);'].join('\n') } },
  { name: 'terminal', visual: { type: 'terminal', file: 'bash - ~/app', label: 'ইমেজ বানিয়ে চালানো', lines: [{ cmd: 'docker build -t my-app:1.0 .' }, { out: '[+] Building 14.2s (9/9) FINISHED' }, { out: ' => naming to docker.io/library/my-app:1.0' }, { cmd: 'docker run -d -p 3000:3000 my-app:1.0' }, { out: '9f3c1b7e2a64d0c58b11' }, { cmd: 'curl localhost:3000/health' }, { ok: '{"status":"ok"}' }, { err: 'warning: image runs as root' }] } },
  { name: 'flowDiagram', visual: { type: 'flowDiagram', items: ['Git push', 'Build image', 'Run tests', 'Push registry', 'Deploy', 'Monitor'], highlight: 2, label: 'সিআই সিডি পাইপলাইন' } },
  { name: 'priceTag', visual: { type: 'priceTag', value: '$১০,০০০', label: 'একটা ওয়েবসাইট প্রজেক্টের দাম, যেটা এখন এআই দিয়ে এক দিনে হয়' } },
  { name: 'iconGrid', visual: { type: 'iconGrid', cards: [{ icon: 'Stethoscope', label: 'লোকাল ডেন্টিস্ট' }, { icon: 'Scale', label: 'ছোট ল ফার্ম' }, { icon: 'Home', label: 'রিয়েল এস্টেট এজেন্সি' }, { icon: 'Wrench', label: 'প্লাম্বার' }] } },
  {
    name: 'bigNumber',
    visual: { type: 'bigNumber', value: '৳১২,৫০০ কোটি', label: 'প্রতিদিন অনলাইন প্রতারণার শিকার হন মানুষ', pre: 'গত বছরের তুলনায় এখন মোট' },
  },
  { name: 'bigNumber-ascii', visual: { type: 'bigNumber', value: '1,200', label: 'জন প্রতি মিনিটে প্রতারিত' } },
  {
    name: 'bars',
    visual: {
      type: 'bars',
      bars: [
        { label: 'ঢাকা দক্ষিণ সিটিতে', value: 12000 },
        { label: 'টেলিগ্রাম চ্যানেলে', value: 300 },
        { label: 'রাজশাহী', value: 45 },
        { label: 'খুলনা', value: 8 },
        { label: 'সিলেট', value: 2 },
        { label: 'বরিশাল বিভাগ', value: 1500 },
      ],
      unit: 'লক্ষ কোটি টাকা',
      highlight: 1,
    },
  },
  {
    name: 'line',
    visual: {
      type: 'line',
      points: [
        { label: 'জানুয়ারি ২০২৪', value: 12 },
        { label: 'ফেব্রুয়ারি ২০২৪', value: 18 },
        { label: 'মার্চ ২০২৪', value: 15 },
        { label: 'এপ্রিল ২০২৪', value: 27 },
        { label: 'মে ২০২৪', value: 33 },
        { label: 'জুন ২০২৪', value: 30 },
        { label: 'জুলাই ২০২৪', value: 48.5 },
        { label: 'সেপ্টেম্বর ২০২৪', value: 61.25 },
      ],
      unit: 'লক্ষ কোটি টাকা',
    },
  },
  {
    name: 'line-flat',
    visual: {
      type: 'line',
      points: [
        { label: '২০২১', value: 50 },
        { label: '২০২২', value: 50 },
        { label: '২০২৩', value: 50 },
        { label: '২০২৪', value: 50 },
      ],
      unit: '%',
    },
  },
  {
    name: 'donut',
    visual: {
      type: 'donut',
      slices: [
        { label: 'টেলিগ্রাম চ্যানেলে', share: 40 },
        { label: 'হোয়াটসঅ্যাপ গ্রুপ', share: 25 },
        { label: 'ফেসবুক মার্কেটে', share: 15 },
        { label: 'ভুয়া ওয়েবসাইট', share: 12 },
        { label: 'অন্যান্য মাধ্যম', share: 8 },
      ],
    },
  },
  {
    name: 'mathDraw',
    visual: {
      type: 'mathDraw',
      curve: 'sCurve',
      formula: 'y = x^2 + 2x - 1',
      xLabel: 'সময়ের সাথে সাথে',
      yLabel: 'ব্যবহারকারী',
      callouts: [
        { at: 0.28, text: 'ধীর শুরু শুরু' },
        { at: 0.72, text: 'হঠাৎ বড় লাফ' },
      ],
    },
  },
  {
    name: 'timeline',
    visual: {
      type: 'timeline',
      events: [
        { when: '২০১৯ সালে মে', text: 'প্রথমবার অ্যাপটি বাজারে আসে সবার' },
        { when: '২০২১ সালে', text: 'নতুন এআই ফিচার যোগ হয়' },
        { when: '২০২৩', text: 'প্রতারকেরা নকল অ্যাপ বানায়' },
        { when: '২০২৪ সাল', text: 'সরকার নতুন নিয়ম চালু করে' },
        { when: 'গত মাসে', text: 'লাখো মানুষ সতর্কবার্তা পায়' },
      ],
    },
  },
  { name: 'icon', visual: { type: 'icon', icon: 'ShieldCheck' } },
  { name: 'stat', visual: { type: 'stat', value: '70%', label: 'মানুষ প্রতারণার শিকার' } },
  { name: 'list', visual: { type: 'list', items: ['গ্যারান্টি লাভ', 'তাড়াহুড়া', 'অগ্রিম টাকা', 'গোপন গ্রুপ'] } },
  {
    name: 'compare',
    visual: { type: 'compare', left: { title: 'আসল অ্যাপ', points: ['প্লে স্টোরে', 'যাচাই করা'] }, right: { title: 'নকল অ্যাপ', points: ['লিংকে আসে', 'তাড়া দেয়'] } },
  },

  // Exam scenes (src/examVisuals.js). The real 44th BCS preliminary Q1 from mathsuggestion.com, and a worst
  // case at the text limits: a 160-character question and 48-character options mixing Latin and Bangla.
  { name: 'question', visual: { type: 'question', ...BCS_Q1, countdown: 5, source: '৪৪তম বিসিএস প্রিলিমিনারি · প্রশ্ন ১' } },
  {
    name: 'question-long',
    visual: {
      type: 'question',
      text: 'একটি ট্রেন 72 km/h বেগে চলে 150 m লম্বা একটি platform $\\dfrac{3}{4}$ মিনিটে পার হয়। Platform-টির দৈর্ঘ্য কত মিটার, আর ট্রেনটি 1.5 km যেতে কত সেকেন্ড সময় নেবে?',
      options: [
        'প্ল্যাটফর্ম 750 m এবং সময় লাগবে 75 seconds মোটে',
        'প্ল্যাটফর্ম 600 m, সময় $\\dfrac{150}{2}$ সেকেন্ড',
        'Platform length 750 m and time taken 90 seconds.',
        'কোনোটিই নয়, কারণ ট্রেনের দৈর্ঘ্য জানা নেই এখানে',
      ],
      answer: 0,
      countdown: 5,
      source: 'রেলওয়ে স্টেশন মাস্টার ২০২৪ · প্রশ্ন ১০৭',
    },
  },
  {
    name: 'solution',
    visual: {
      type: 'solution',
      lines: [
        { text: 'ধরি, ক্রয়মূল্য $= 100$ টাকা', words: 4 },
        { text: 'বিক্রয়মূল্য $= \\dfrac{100}{2} = 50$ টাকা', words: 6 },
        { text: 'ক্ষতি $= 100 - 50 = 50$ টাকা', words: 6 },
        { text: 'শতকরা ক্ষতি $= \\dfrac{50}{100} \\times 100 = 50\\%$', words: 8 },
      ],
    },
  },
  {
    name: 'solution-long',
    visual: {
      type: 'solution',
      lines: [
        { text: 'ধরি, সংখ্যাটি $= x$, তাহলে শর্তমতে $x^2 + 2x = 15$', words: 5 },
        { text: 'বা, $x^2 + 2x - 15 = 0$', words: 5 },
        { text: 'বা, $x^2 + 5x - 3x - 15 = 0$', words: 5 },
        { text: 'বা, $x(x + 5) - 3(x + 5) = 0$', words: 5 },
        { text: 'বা, $(x + 5)(x - 3) = 0$, অতএব $x = 3$; কারণ সংখ্যাটি ধনাত্মক, তাই $-5$ বাদ যাবে', words: 5 },
        { text: 'এখন $\\sqrt{x^2 + 16} = \\sqrt{9 + 16} = \\sqrt{25} = 5$', words: 5 },
        { text: 'আবার $\\dfrac{x^3 - 1}{x - 1} = x^2 + x + 1 = 13$', words: 5 },
        { text: 'নির্ণেয় মান $= \\dfrac{5}{13}$ এবং $i^{-49} = -i$', words: 5 },
      ],
    },
  },
  // Formulas too wide to wrap (a braced group or one fraction never breaks): the question's still overflows at the
  // smallest size step in both formats, so that block shrinks its own text; the option and the line step down.
  {
    name: 'question-wide',
    visual: {
      type: 'question',
      text: 'সরল করুন: ${\\dfrac{(x+1)(x+2)(x+3)(x+4)(x+5)(x+6)(x+7)(x+8)(x+9)(x+10)(x+11)(x+12)(x+13)(x+14)}{x+15}}$',
      options: ['${1234567 \\times 7654321 = 9449772114007}$', '$x + 1$', '$x^{14}$', 'কোনোটিই নয়'],
      answer: 3,
      countdown: 3,
      source: 'বীজগণিত অনুশীলনী',
    },
  },
  {
    name: 'solution-wide',
    visual: {
      type: 'solution',
      lines: [
        { text: 'ধরি, $y = (x+1)(x+2)(x+3)$', words: 3 },
        { text: 'ফলে $\\dfrac{(x+1)(x+2)(x+3)(x+4)(x+5)(x+6)(x+7)(x+8)(x+9)}{2}$', words: 3 },
        { text: 'অতএব $2^{64} = 18446744073709551616$', words: 3 },
      ],
    },
  },
  { name: 'reveal', visual: { type: 'reveal', ...BCS_Q1 } },
  {
    name: 'tip',
    visual: {
      type: 'tip',
      text: 'শতকরা লাভ ও ক্ষতি সবসময় ক্রয়মূল্যের উপর হিসাব হয়, বিক্রয়মূল্যের উপর নয়। তাই, লাভ% $= \\dfrac{\\text{লাভ}}{\\text{ক্রয়মূল্য}} \\times 100$ এই সূত্রটি মনে রাখুন',
    },
  },
  // Story scenes (src/storyVisuals.js), vox-story theme. Two people with name tags and papers, a hook banner, a close shot.
  { name: 'story-two', visual: { type: 'scene', character: 'man', skin: '2', outfit: 'blue', pose: 'hold', setting: 'office', props: ['paper', 'paper'], notes: ['৳ ২৫,০০০', '৳ ১২,০০০'], label: 'রাফি', speaker: 'other', other: { character: 'boss', skin: '1', outfit: 'purple', pose: 'point', label: 'ম্যানেজার' }, banner: 'নিজের মুখের এক কথায় গেলো ৩ লাখ ১২ হাজার!', line: 'তোমার যা ইচ্ছে দিন, স্যার', keyword: 'স্যার' } },
  { name: 'story-close', visual: { type: 'scene', character: 'woman', skin: '3', outfit: 'green', pose: 'sad', setting: 'village', props: [], label: 'রহিমা', shot: 'close', line: 'সেদিন সে চুপ করে রইল', keyword: 'চুপ' } },
  { name: 'story-class', visual: { type: 'scene', character: 'girl', skin: '1', outfit: 'yellow', pose: 'happy', setting: 'classroom', props: ['book'], line: 'পরীক্ষায় প্রথম হলো মিতু', keyword: 'প্রথম', other: { character: 'woman', skin: '2', outfit: 'red', pose: 'stand', label: 'শিক্ষিকা' } } },
  { name: 'story-shop', visual: { type: 'scene', character: 'man', skin: '2', outfit: 'red', pose: 'point', setting: 'shop', props: ['paper'], notes: ['বাকি ৫০০'], label: 'দোকানদার', other: { character: 'boy', skin: '3', outfit: 'green', pose: 'sad', label: 'ক্রেতা' }, line: 'বাকির খাতা ভরে উঠল', keyword: 'বাকির' } },
  { name: 'story-field', visual: { type: 'scene', character: 'man', skin: '3', outfit: 'yellow', pose: 'think', setting: 'field', props: ['basket'], label: 'কৃষক', line: 'এবার ফলন হলো না', keyword: 'ফলন' } },
  { name: 'story-family', visual: { type: 'scene', character: 'elder', skin: '2', outfit: 'green', pose: 'think', setting: 'home', props: ['cup'], label: 'দাদু', speaker: 'main', other: { character: 'hijab', skin: '1', outfit: 'purple', pose: 'happy', label: 'মা' }, line: 'আগে ভাবো, তারপর কথা দাও', keyword: 'ভাবো' } },
  // Drama shots (src/dramaVisuals.js), drama-bd theme: one shot per sample, the video's cast passed alongside.
  ...(() => {
    const cast = [
      { id: 'sumaiya', kind: 'girl', name: 'সুমাইয়া', skin: '2', color: 'pink' },
      { id: 'ma', kind: 'mother', name: 'মা', skin: '2', color: 'green' },
      { id: 'lamiya', kind: 'woman', name: 'লামিয়া', skin: '1', color: 'purple' },
      { id: 'baba', kind: 'father', name: 'বাবা', skin: '3', color: 'white' },
      { id: 'rafi', kind: 'boy', name: 'রাফি', skin: '2', color: 'blue' },
      { id: 'dadi', kind: 'grandma', name: 'দাদি', skin: '2', color: 'white' },
      { id: 'dadu', kind: 'grandpa', name: 'দাদু', skin: '3', color: 'white' },
      { id: 'mitu', kind: 'hijabi', name: 'মিতু আপা', skin: '1', color: 'teal' },
      { id: 'sir', kind: 'man', name: 'স্যার', skin: '2', color: 'orange' },
    ];
    const narration = 'রোজ রাত এগারোটা পর্যন্ত একসাথে পড়ব দোস্ত';
    const d = (name, shot) => ({ name, cast, narration, visual: { type: 'drama', shots: [shot] } });
    return [
      d('drama-cry', { kind: 'person', who: 'sumaiya', mood: 'cry', pose: 'face', place: 'bedroom', frame: 'close', night: true }),
      d('drama-mother', { kind: 'person', who: 'ma', mood: 'angry', pose: 'point', place: 'home', frame: 'mid', say: 'এগারোটা বাজে মা, এখন ঘুমা!' }),
      d('drama-two', { kind: 'two', who: 'ma', with: 'sumaiya', mood: 'sad', withMood: 'cry', pose: 'chest', withPose: 'face', place: 'home', say: 'কাঁদিস না মা', sayBy: 'who', tag: true }),
      d('drama-father', { kind: 'person', who: 'baba', mood: 'think', pose: 'arms', place: 'home', frame: 'full', tag: true }),
      d('drama-boy', { kind: 'person', who: 'rafi', mood: 'happy', pose: 'phone', place: 'street', frame: 'mid' }),
      d('drama-elders', { kind: 'two', who: 'dadu', with: 'dadi', mood: 'happy', withMood: 'neutral', pose: 'wave', withPose: 'stand', place: 'village' }),
      d('drama-hijabi', { kind: 'person', who: 'mitu', mood: 'shocked', pose: 'hold', hold: 'paper', place: 'classroom', frame: 'mid' }),
      d('drama-sir', { kind: 'two', who: 'sir', with: 'lamiya', mood: 'neutral', withMood: 'happy', pose: 'point', withPose: 'hold', place: 'coaching' }),
      d('drama-study', { kind: 'person', who: 'lamiya', mood: 'sleep', pose: 'hold', hold: 'book', place: 'study', frame: 'mid', night: true }),
      // Scenery Claude drew for the story (src/dramaAssets.js): a rickshaw and a banana tree (its gradient and script are dropped by the checker).
      d('drama-scenery', { kind: 'person', who: 'rafi', mood: 'happy', pose: 'wave', place: 'village', frame: 'full', items: [{ svg: "<g stroke=\"#5a3524\" stroke-width=\"4\" stroke-linejoin=\"round\"><circle cx=\"110\" cy=\"338\" r=\"40\" fill=\"none\"/><circle cx=\"300\" cy=\"338\" r=\"40\" fill=\"none\"/><path d=\"M 110 338 L 190 338 L 300 338 M 190 338 L 160 250 L 250 250 L 300 338\" fill=\"none\"/><path d=\"M 150 250 Q 190 170 290 175 L 330 250 Z\" fill=\"#d9483c\"/><rect x=\"150\" y=\"248\" width=\"190\" height=\"26\" rx=\"8\" fill=\"#f1c63d\"/><path d=\"M 160 175 Q 200 120 280 130 L 290 175 Z\" fill=\"#3b7bd4\"/><line x1=\"160\" y1=\"338\" x2=\"215\" y2=\"285\"/><circle cx=\"110\" cy=\"338\" r=\"8\" fill=\"#7a5233\"/><circle cx=\"300\" cy=\"338\" r=\"8\" fill=\"#7a5233\"/></g>", at: 'right', size: 'medium' }, { svg: "<svg viewBox=\"0 0 400 400\"><defs><linearGradient id=\"g\"><stop offset=\"0\" stop-color=\"#3f9\"/></linearGradient></defs><g stroke=\"#5a3524\" stroke-width=\"4\" stroke-linejoin=\"round\"><rect x=\"188\" y=\"150\" width=\"26\" height=\"230\" rx=\"10\" fill=\"#9a6a43\"/><path d=\"M 200 160 Q 110 130 60 190 Q 120 160 200 190 Z\" fill=\"url(#g)\" style=\"fill:#3f9a72\"/><path d=\"M 200 160 Q 290 130 340 190 Q 280 160 200 190 Z\" fill=\"#3f9a72\"/><path d=\"M 200 150 Q 160 60 110 70 Q 160 100 200 170 Z\" fill=\"#8fbf6a\"/><path d=\"M 200 150 Q 240 60 290 70 Q 240 100 200 170 Z\" fill=\"#8fbf6a\"/><ellipse cx=\"206\" cy=\"200\" rx=\"14\" ry=\"22\" fill=\"#f1c63d\"/></g><script>alert(1)</script></svg>", at: 'far-left', size: 'large' }] }),
      d('drama-chat', { kind: 'chat', who: 'lamiya', name: 'লামিয়া', messages: [{ me: false, text: 'দোস্ত কাল রেজাল্ট... ভয় লাগতেছে' }, { me: true, text: 'আরে টেনশন নিস না, দুইজনই টিকবো' }], typing: 'দোস্ত আমি টিকিনি' }),
      d('drama-results', { kind: 'results', header: 'মেডিকেল ভর্তি পরীক্ষা ২০২৫-২৬', sub: 'ফলাফল · মেধাতালিকা', rows: [{ name: 'নুসরাত জাহান', ok: true }, { name: 'তাসনিম রহমান', ok: true }, { name: 'লামিয়া আক্তার', ok: true }, { name: 'ফারহান হোসেন', ok: true }], mark: 2, verdict: 'তালিকায় নাম নেই', pass: false }),
      d('drama-calendar', { kind: 'calendar', month: 'অক্টোবর ২০২৫', marks: [4, 5, 6, 7, 8, 9], stamp: 'মুভি' }),
      d('drama-score', { kind: 'score', title: 'মডেল টেস্ট ০৮', score: '৬২', total: '১০০', from: '৮০' }),
      d('drama-notebook', { kind: 'notebook', title: 'নিজের হিসাবের খাতা', items: ['জীব: কোষ বিভাজন', 'রসায়ন: জৈব যৌগ', 'পদার্থ: তরঙ্গ'], ticks: 2 }),
      d('drama-clock', { kind: 'clock', time: '23:00', label: 'পরীক্ষার আগের রাত' }),
      d('drama-split', { kind: 'split', who: 'lamiya', with: 'sumaiya', mood: 'think', withMood: 'sleep', pose: 'hold', hold: 'book', label: 'লামিয়া · রাত ৩টা', withLabel: 'সুমাইয়া · ঘুমে', night: true }),
      d('drama-call', { kind: 'call', who: 'lamiya', mood: 'happy', night: true }),
      d('drama-incoming', { kind: 'incoming', name: 'রিয়া (কোচিং)', status: 'কল করছে...' }),
      // the picture shows what the voice says (src/dramaMatch.js): lying, running, holding a hand, turned away, a ward
      ...(() => {
        const people = [
          { id: 'baba', kind: 'father', name: 'বাবা', skin: '2', color: 'white' },
          { id: 'rafi', kind: 'boy', name: 'রাফি', skin: '2', color: 'blue' },
          { id: 'pothik', kind: 'man', name: 'পথচারী', skin: '3', color: 'green', outfit: 'tshirt' },
          { id: 'daktar', kind: 'woman', name: 'ডাক্তার', skin: '1', color: 'teal', outfit: 'doctor' },
        ];
        const m = (name, words, shot) => ({ name, cast: people, narration: words, visual: { type: 'drama', shots: [shot] } });
        return [
          m('match-fallen', 'রাস্তায় পড়ে আছেন এক বয়স্ক মানুষ, অজ্ঞান।', { kind: 'person', who: 'baba', mood: 'sleep', pose: 'lie', place: 'street', night: false }),
          m('match-passerby', '"কেউ কি উনাকে চেনেন? কেউ কি চেনেন উনাকে? একটু দেখুন না ভাই"', { kind: 'two', who: 'baba', with: 'pothik', mood: 'sleep', withMood: 'shocked', pose: 'lie', withPose: 'wave', place: 'street', say: 'কেউ কি উনাকে চেনেন?', sayBy: 'with' }),
          m('match-run', 'কথা শুনেই সে দৌড়ে বেরিয়ে গেল।', { kind: 'person', who: 'rafi', mood: 'scared', pose: 'run', place: 'street' }),
          m('match-ward', 'হাসপাতালে বাবা ঘুমিয়ে আছেন।', { kind: 'two', who: 'baba', with: 'daktar', mood: 'sleep', pose: 'lie', withPose: 'hold', withHold: 'paper', place: 'hospital' }),
          m('match-hand', '"ফালতু জিনিসটা তোর মায়ের ফোনেও চালু করিস, বুঝলি বাবা"', { kind: 'two', who: 'baba', with: 'rafi', mood: 'tired', withMood: 'cry', pose: 'lie', withPose: 'holdhand', place: 'hospital', night: true, say: 'ফালতু জিনিসটা তোর মায়ের ফোনেও চালু করিস' }),
          m('match-hands', 'দুজন হাত ধরে দাঁড়িয়ে আছে।', { kind: 'two', who: 'baba', with: 'rafi', mood: 'happy', withMood: 'happy', pose: 'holdhand', place: 'home' }),
          m('match-away', 'বাবা মুখ ফিরিয়ে টিভি দেখতে লাগলেন।', { kind: 'two', who: 'baba', with: 'rafi', pose: 'away', withMood: 'sad', withPose: 'hold', withHold: 'phone', place: 'home', night: true }),
          m('match-call', '"আপনার বাবা রাস্তায় পড়ে গেছেন, তাড়াতাড়ি আসুন, দেরি করবেন না"', { kind: 'person', who: 'pothik', mood: 'worried', pose: 'phone', place: 'street', frame: 'full', tag: true, say: 'আপনার বাবা রাস্তায় পড়ে গেছেন, তাড়াতাড়ি আসুন' }),
          m('match-seated', 'রাতে বাবা চোখ খুললেন।', { kind: 'person', who: 'baba', mood: 'tired', pose: 'sit', place: 'home', frame: 'close' }),
        ];
      })(),
      d('drama-text', { kind: 'text', text: 'যতদিন না রেজাল্টের রাত এলো।' }),
      // more poses, moods and outfits: a second cast, dressed explicitly
      ...(() => {
        const cast2 = [
          { id: 'baba', kind: 'father', name: 'বাবা', skin: '2', color: 'white' },
          { id: 'rafi', kind: 'boy', name: 'রাফি', skin: '2', color: 'red', outfit: 'tshirt' },
          { id: 'ma', kind: 'mother', name: 'মা', skin: '2', color: 'maroon' },
          { id: 'nadia', kind: 'girl', name: 'নাদিয়া', skin: '1', color: 'blue', outfit: 'school' },
          { id: 'boss', kind: 'man', name: 'বস', skin: '1', color: 'red', outfit: 'suit' },
          { id: 'chacha', kind: 'grandpa', name: 'চাচা', skin: '3', color: 'green', outfit: 'lungi' },
          { id: 'apa', kind: 'hijabi', name: 'আপা', skin: '2', color: 'black', outfit: 'burqa' },
          { id: 'dadi', kind: 'grandma', name: 'দাদি', skin: '2', color: 'white' },
          { id: 'tumpa', kind: 'woman', name: 'টুম্পা', skin: '3', color: 'yellow' },
          { id: 'sabbir', kind: 'boy', name: 'সাব্বির', skin: '3', color: 'blue', outfit: 'school' },
        ];
        const cast3 = [
          { id: 'mishu', kind: 'littleboy', name: 'মিশু', skin: '2', color: 'orange' },
          { id: 'babu', kind: 'baby', name: 'বাবু', skin: '1', color: 'yellow' },
          { id: 'tuni', kind: 'littlegirl', name: 'টুনি', skin: '1', color: 'pink' },
          { id: 'sirt', kind: 'man', name: 'স্যার', skin: '2', color: 'maroon', outfit: 'teacher' },
          { id: 'madam', kind: 'woman', name: 'ম্যাডাম', skin: '1', color: 'teal', outfit: 'teacher' },
          { id: 'daktar', kind: 'woman', name: 'ডাক্তার', skin: '2', color: 'blue', outfit: 'doctor' },
          { id: 'daktarm', kind: 'father', name: 'ডাক্তার', skin: '2', color: 'green', outfit: 'doctor' },
          { id: 'police', kind: 'man', name: 'পুলিশ', skin: '2', color: 'blue', outfit: 'police' },
          { id: 'dokandar', kind: 'grandpa', name: 'দোকানদার', skin: '3', color: 'green', outfit: 'shopkeeper' },
          { id: 'ma', kind: 'mother', name: 'মা', skin: '2', color: 'maroon' },
        ];
        const k = (name, shot) => ({ name, cast: cast3, narration, visual: { type: 'drama', shots: [shot] } });
        const e = (name, shot) => ({ name, cast: cast2, narration, visual: { type: 'drama', shots: [shot] } });
        return [
          // small children and people at work
          k('drama-kids', { kind: 'two', who: 'mishu', with: 'tuni', mood: 'laugh', withMood: 'happy', pose: 'wave', place: 'home', tag: true }),
          k('drama-kid-ma', { kind: 'two', who: 'tuni', with: 'ma', mood: 'cry', withMood: 'worried', pose: 'face', place: 'bedroom', tag: true }),
          k('drama-baby', { kind: 'person', who: 'babu', mood: 'laugh', place: 'home', frame: 'full' }),
          k('drama-baby-close', { kind: 'person', who: 'babu', mood: 'cry', place: 'bedroom', frame: 'close' }),
          k('drama-baby-two', { kind: 'two', who: 'tuni', with: 'babu', mood: 'happy', pose: 'clap', place: 'home', tag: true }),
          k('drama-baby-ma', { kind: 'two', who: 'ma', with: 'babu', mood: 'happy', withMood: 'laugh', place: 'home', say: 'বাবু হাসছে!', objects: ['football', 'cat'] }),
          k('drama-baby-held', { kind: 'two', who: 'ma', with: 'daktar', hold: 'baby', mood: 'worried', place: 'office' }),
          k('drama-baby-sleep', { kind: 'person', who: 'babu', mood: 'sleep', place: 'bedroom' }),
          k('drama-kid-close', { kind: 'person', who: 'mishu', mood: 'shocked', place: 'street', frame: 'close' }),
          k('drama-kid-mid', { kind: 'person', who: 'tuni', mood: 'happy', pose: 'clap', place: 'village', frame: 'mid' }),
          k('drama-kid-sleep', { kind: 'person', who: 'mishu', mood: 'sleep', place: 'bedroom' }),
          k('drama-teachers', { kind: 'two', who: 'sirt', with: 'madam', withMood: 'happy', pose: 'point', place: 'classroom' }),
          k('drama-doctors', { kind: 'two', who: 'daktar', with: 'daktarm', mood: 'worried', place: 'office' }),
          k('drama-police', { kind: 'two', who: 'police', with: 'dokandar', mood: 'angry', withMood: 'scared', pose: 'hips', withPose: 'shrug', place: 'shop' }),
          k('drama-doctor-sit', { kind: 'person', who: 'daktar', mood: 'think', pose: 'sit', place: 'office', frame: 'full' }),
          // ready-made objects (src/dramaObjects.js); between them these samples show every one
          e('drama-obj-frog', { kind: 'person', who: 'rafi', mood: 'scared', pose: 'stand', place: 'village', frame: 'full', objects: [{ name: 'frog', at: 'left' }, { name: 'snake', at: 'right' }, { name: 'bird', at: 'left' }] }),
          e('drama-obj-cricket', { kind: 'person', who: 'rafi', mood: 'happy', pose: 'thumbs', place: 'village', frame: 'full', objects: [{ name: 'cricketBat', at: 'left' }, { name: 'ball', at: 'center' }, { name: 'kite', at: 'right' }] }),
          e('drama-obj-snacks', { kind: 'two', who: 'ma', with: 'rafi', mood: 'happy', withMood: 'happy', place: 'home', say: 'নাস্তা খেয়ে নে বাবা', sayBy: 'who', objects: [{ name: 'snacks', at: 'center' }, { name: 'tea' }, { name: 'cat', at: 'right' }] }),
          e('drama-obj-study', { kind: 'person', who: 'nadia', mood: 'think', pose: 'hold', hold: 'book', place: 'classroom', frame: 'full', objects: [{ name: 'pencil', at: 'right' }, { name: 'books' }, { name: 'schoolBag', at: 'left' }] }),
          e('drama-obj-bat', { kind: 'person', who: 'tumpa', mood: 'scared', pose: 'head', place: 'village', frame: 'mid', night: true, objects: [{ name: 'flyingBat', at: 'left' }] }),
          e('drama-obj-yard', { kind: 'two', who: 'dadi', with: 'chacha', mood: 'happy', withMood: 'laugh', place: 'village', objects: [{ name: 'goat', at: 'left' }, { name: 'hen', at: 'center' }, { name: 'crow', at: 'center' }] }),
          e('drama-obj-sick', { kind: 'person', who: 'baba', mood: 'tired', pose: 'sit', place: 'bedroom', frame: 'full', objects: [{ name: 'medicine', at: 'right' }, { name: 'fruits' }, { name: 'plant', at: 'left' }] }),
          e('drama-obj-street', { kind: 'person', who: 'sabbir', mood: 'happy', pose: 'wave', place: 'street', frame: 'full', objects: [{ name: 'bicycle', at: 'left' }, { name: 'dog', at: 'right' }, { name: 'parrot', at: 'left' }] }),
          e('drama-obj-gift', { kind: 'person', who: 'ma', mood: 'happy', pose: 'clap', place: 'home', frame: 'full', objects: [{ name: 'gift', at: 'right' }, { name: 'chair', at: 'left' }, { name: 'butterfly', at: 'left' }] }),
          // talking with the arms at rest: the speaker's hands gesture (look at several frames: --at=0,9,20,36)
          e('drama-talk', { kind: 'two', who: 'rafi', with: 'baba', pose: 'stand', withPose: 'stand', place: 'home', say: 'বাবা, একটা কথা ছিল', sayBy: 'who' }),
          e('drama-talk-saree', { kind: 'person', who: 'ma', pose: 'stand', place: 'home', frame: 'mid', say: 'শোন বাবা, কথাটা মন দিয়ে শোন' }),
          e('drama-sit', { kind: 'person', who: 'baba', mood: 'tired', pose: 'sit', place: 'home', frame: 'full' }),
          e('drama-walk', { kind: 'person', who: 'rafi', mood: 'happy', pose: 'walk', place: 'street', frame: 'full' }),
          e('drama-hug', { kind: 'two', who: 'ma', with: 'nadia', mood: 'happy', withMood: 'cry', pose: 'hug', withPose: 'hug', place: 'home' }),
          e('drama-head', { kind: 'person', who: 'nadia', mood: 'worried', pose: 'head', place: 'classroom', frame: 'mid' }),
          e('drama-cover', { kind: 'person', who: 'tumpa', mood: 'cry', pose: 'cover', place: 'bedroom', frame: 'mid' }),
          e('drama-pray', { kind: 'person', who: 'dadi', mood: 'sad', pose: 'pray', place: 'home', frame: 'mid' }),
          e('drama-boss', { kind: 'person', who: 'boss', mood: 'proud', pose: 'thumbs', place: 'office', frame: 'mid' }),
          e('drama-hips', { kind: 'person', who: 'ma', mood: 'angry', pose: 'hips', place: 'kitchen', frame: 'full' }),
          e('drama-lungi', { kind: 'person', who: 'chacha', mood: 'laugh', pose: 'clap', place: 'village', frame: 'full' }),
          e('drama-burqa', { kind: 'person', who: 'apa', mood: 'scared', pose: 'chest', place: 'street', frame: 'mid' }),
          e('drama-shrug', { kind: 'person', who: 'sabbir', mood: 'shy', pose: 'shrug', place: 'classroom', frame: 'mid' }),
          e('drama-love', { kind: 'person', who: 'tumpa', mood: 'love', pose: 'phone', place: 'bedroom', frame: 'close' }),
        ];
      })(),
    ];
  })(),
  // The maths shots of a maths story (src/mathStory.js), for the line-* themes.
  ...(() => {
    const cast = [
      { id: 'rafi', kind: 'boy', name: 'রাফি', skin: '2', color: 'yellow' },
      { id: 'dadi', kind: 'grandma', name: 'দাদি', skin: '2', color: 'black' },
      { id: 'tuni', kind: 'littlegirl', name: 'টুনি', skin: '1', color: 'orange' },
      { id: 'sir', kind: 'man', name: 'স্যার', skin: '2', color: 'white', outfit: 'teacher' },
    ];
    const m = (name, shot) => ({ name, cast, narration: 'তাহলে ছয়টি আমের দাম কত হবে বলো তো', visual: { type: 'drama', shots: [shot] } });
    return [
      m('math-two', { kind: 'two', who: 'rafi', with: 'dadi', mood: 'worried', withMood: 'happy', pose: 'shrug', withPose: 'point', place: 'shop', say: 'দাদি, টাকা কি কম পড়বে?', tag: true }),
      m('math-sum', { kind: 'sum', who: 'dadi', pose: 'point', mood: 'happy', title: 'মোট দাম', lines: ['১টি আম = ২০ টাকা', '৬টি আম = ৬ × ২০', '= ১২০ টাকা'] }),
      m('math-frac', { kind: 'sum', title: 'ভাগের ভাগ', lines: ['$\\frac{৩}{৪} \\times ২০$', '$= \\frac{৩ \\times ২০}{৪}$', '$= ১৫$টি'] }),
      m('math-count', { kind: 'count', who: 'tuni', pose: 'clap', mood: 'laugh', title: 'কয়টি আম?', thing: 'mango', groups: [{ n: 6, label: 'রাফি' }, { n: 4, label: 'টুনি' }], take: 3, answer: 'রইল ৭টি' }),
      m('math-groups', { kind: 'count', thing: 'egg', title: 'সমান ভাগ', groups: [{ n: 4 }, { n: 4 }, { n: 4 }, { n: 4 }, { n: 4 }, { n: 4 }], answer: '৬ × ৪ = ২৪' }),
      m('math-pie', { kind: 'parts', who: 'rafi', mood: 'think', shape: 'pie', title: 'কেক', parts: [{ total: 4, shaded: 3, label: '$\\frac{৩}{৪}$' }, { total: 8, shaded: 5, label: '$\\frac{৫}{৮}$' }], answer: 'প্রথমটি বড়' }),
      m('math-bar', { kind: 'parts', shape: 'bar', title: '২০% ছাড়', parts: [{ total: 10, shaded: 2, label: '১০ ভাগের ২ ভাগ' }], answer: '৫০০ টাকায় ছাড় ১০০' }),
      m('math-field', { kind: 'figure', who: 'sir', pose: 'point', shape: 'rectangle', title: 'ক্ষেত্রফল', sides: ['৮ মিটার', '৫ মিটার'], answer: '৪০ বর্গমিটার' }),
      m('math-triangle', { kind: 'figure', shape: 'rightTriangle', title: 'মই কত লম্বা?', sides: ['৩ মি', '৪ মি', '৫ মি'] }),
      m('math-triangle2', { kind: 'figure', shape: 'triangle', sides: ['৬ মি', '৪ মি'] }),
      m('math-circle', { kind: 'figure', shape: 'circle', sides: ['৭ সেমি'] }),
      m('math-square', { kind: 'figure', shape: 'square', sides: ['৫ মি'] }),
      m('math-road', { kind: 'figure', shape: 'road', title: 'কত সময় লাগবে?', sides: ['ঢাকা', 'কুমিল্লা', '১০০ কিমি'], answer: '২ ঘণ্টা' }),
    ];
  })(),
  // The what-if shots (src/whatIf.js), for the paper-whatif theme.
  ...(() => {
    const cast = [{ id: 'apni', kind: 'man', name: 'আপনি', skin: '2', color: 'teal' }];
    const shark = '<path d="M20 230 Q90 130 230 140 Q330 145 385 215 Q330 290 220 300 Q100 300 20 230 Z" fill="#4F7186" stroke="#101F33"/><path d="M60 245 Q200 300 370 228 Q320 290 220 298 Q110 296 60 245 Z" fill="#DCEFF2"/><path d="M180 145 L215 60 L250 142 Z" fill="#3B5A6E" stroke="#101F33"/><path d="M30 230 L0 150 L70 205 Z" fill="#3B5A6E" stroke="#101F33"/><path d="M385 215 L300 232 L370 250 Z" fill="#5E120C" stroke="#101F33"/><circle cx="318" cy="190" r="9" fill="#101F33"/>';
    const w = (name, shot, note) => ({ name, cast, narration: 'এই মুহূর্তে সূর্যটা নিভে গেছে আপনি জানেন না', visual: { type: 'drama', shots: [shot], ...(note ? { note } : {}) } });
    return [
      w('whatif-sun', { kind: 'world', place: 'space', bodies: [{ name: 'sun', size: 'huge', face: 'smile', off: true }] }, 'কাল্পনিক পরিস্থিতি'),
      w('whatif-hero', { kind: 'world', place: 'deepsea', hero: { name: 'megalodon shark', at: 'right', size: 'huge', move: 'near', tree: shark }, who: 'apni', mood: 'scared', pose: 'head', label: 'বঙ্গোপসাগর' }),
      w('whatif-ice', { kind: 'world', place: 'ice', effect: 'snow', bodies: [{ name: 'moon', at: 'right', size: 'medium', face: 'sad' }], who: 'apni', mood: 'worried', pose: 'arms', label: '১ সপ্তাহ পর' }),
      w('whatif-planets', { kind: 'world', place: 'space', bodies: [{ name: 'earth', at: 'left', size: 'medium', face: 'shocked' }, { name: 'blackhole', at: 'right', size: 'medium' }] }),
      w('whatif-jupiter', { kind: 'world', place: 'space', bodies: [{ name: 'jupiter', size: 'large', face: 'smile' }], who: 'apni', mood: 'shocked', pose: 'cover' }),
      w('whatif-village', { kind: 'world', place: 'village', bodies: [{ name: 'sun', at: 'left', size: 'medium', face: 'smile' }], who: 'apni', mood: 'happy', pose: 'wave' }),
      w('whatif-city', { kind: 'world', place: 'city', effect: 'dust', who: 'apni', mood: 'shocked', pose: 'point' }),
      w('whatif-lava', { kind: 'world', place: 'lava', effect: 'embers', bodies: [{ name: 'saturn', at: 'right', size: 'small' }] }),
      w('whatif-sea', { kind: 'world', place: 'sea', bodies: [{ name: 'mars', at: 'left', size: 'small', face: 'none' }, { name: 'venus', at: 'right', size: 'small', face: 'sad' }], effect: 'rain' }),
      w('whatif-big', { kind: 'big', value: '−৭৩°', label: 'ভূপৃষ্ঠের গড় তাপমাত্রা', tone: 'cold' }),
      w('whatif-words', { kind: 'big', value: 'সব শেষ?', tone: 'dark' }),
      w('whatif-timer', { kind: 'timer', seconds: 500, label: 'শেষ আলো পৌঁছাবে', tone: 'hot' }),
      w('whatif-ask', { kind: 'ask', text: 'কাকে ফোন করবেন?', items: ['মা', 'বন্ধু', '???'], tone: 'gold' }),
    ];
  })(),
  // Phone tutorial steps (src/phoneVisuals.js): a redrawn app screen and the one action on it.
  ...(() => {
    const privacy = {
      app: 'WhatsApp', dark: false, accent: '#008069',
      elements: [
        { kind: 'appbar', title: 'Privacy', back: true },
        { kind: 'section', text: 'Who can see my personal info' },
        { kind: 'row', title: 'Last seen and online', sub: 'Nobody' },
        { kind: 'row', title: 'Profile photo', sub: 'My contacts' },
        { kind: 'row', title: 'About', sub: 'Everyone' },
        { kind: 'row', title: 'Status', sub: 'My contacts' },
        { kind: 'toggle', title: 'Read receipts', sub: "If turned off, you won't send or receive Read receipts.", on: true },
        { kind: 'section', text: 'Disappearing messages' },
        { kind: 'row', title: 'Default message timer', sub: 'Off', chevron: true },
        { kind: 'row', title: 'Groups', sub: 'Everyone' },
        { kind: 'row', title: 'Blocked contacts', sub: '3' },
      ],
    };
    const settings = {
      app: 'WhatsApp', dark: true, accent: '#21c063',
      elements: [
        { kind: 'appbar', title: 'Settings', icons: ['Search'] },
        { kind: 'row', title: 'Contact 1', sub: 'Hey there! I am using WhatsApp.', avatar: true },
        { kind: 'row', title: 'Account', sub: 'Security notifications, change number', icon: 'Key' },
        { kind: 'row', title: 'Privacy', sub: 'Block contacts, disappearing messages', icon: 'Lock' },
        { kind: 'row', title: 'Chats', sub: 'Theme, wallpapers, chat history', icon: 'MessageSquare' },
        { kind: 'row', title: 'Notifications', sub: 'Message, group & call tones', icon: 'Bell' },
        { kind: 'row', title: 'Storage and data', sub: 'Network usage, auto-download', icon: 'Database' },
      ],
    };
    const chats = {
      app: 'WhatsApp', dark: false, accent: '#008069',
      elements: [
        { kind: 'appbar', title: 'WhatsApp', icons: ['Camera', 'EllipsisVertical'] },
        { kind: 'search', text: 'Ask Meta AI or Search' },
        { kind: 'row', title: 'Contact 1', sub: 'আজকে আসবি?', avatar: true, value: '10:42' },
        { kind: 'row', title: 'Family', sub: 'Photo', avatar: true, value: '9:15' },
        { kind: 'navbar', items: [{ label: 'Chats', icon: 'MessageCircle' }, { label: 'Updates', icon: 'RefreshCw' }, { label: 'Communities', icon: 'Users' }, { label: 'Calls', icon: 'Phone' }], active: 0 },
        { kind: 'menu', items: ['New group', 'New broadcast', 'Linked devices', 'Starred', 'Settings'] },
      ],
    };
    const quick = {
      app: 'Android', dark: true, accent: '#8ab4f8',
      elements: [
        { kind: 'grid', items: [{ label: 'Internet', icon: 'Wifi' }, { label: 'Bluetooth', icon: 'Bluetooth' }, { label: 'Flashlight', icon: 'Zap' }, { label: 'Dark theme', icon: 'Moon' }, { label: 'Hotspot', icon: 'Signal' }, { label: 'Location', icon: 'MapPin' }, { label: 'Battery Saver', icon: 'Battery' }, { label: 'Screen record', icon: 'Video' }] },
        { kind: 'text', text: 'Tap and hold a tile to open its settings', size: 'small' },
      ],
    };
    const del = {
      app: 'Gmail', dark: false, accent: '#0b57d0',
      elements: [
        { kind: 'appbar', title: 'Inbox', icons: ['Search'] },
        { kind: 'row', title: 'Contact 1', sub: 'Meeting notes', avatar: true },
        { kind: 'dialog', title: 'Delete this account?', text: 'All messages and contacts of this account will be removed from this phone.', buttons: ['Cancel', 'Remove'] },
      ],
    };
    const ph = (name, visual) => ({ name, narration: 'এবার প্রাইভেসিতে গিয়ে রিড রিসিপ্ট বন্ধ করে দিন, তাহলে কেউ আর বুঝবে না আপনি মেসেজ পড়েছেন', visual: { type: 'phone', ...visual } });
    return [
      ph('phone-toggle', { screen: privacy, action: 'toggle', target: 6, callout: 'Read receipts বন্ধ করুন', step: 3 }),
      ph('phone-tap', { screen: settings, action: 'tap', target: 3, callout: 'Privacy-তে ট্যাপ করুন', step: 2 }),
      ph('phone-scroll', { screen: privacy, action: 'scroll', target: 10, callout: 'নিচে Blocked contacts', step: 4 }),
      ph('phone-menu', { screen: chats, action: 'tap', target: 5, item: 4, callout: 'Settings চাপুন', step: 1 }),
      ph('phone-type', { screen: { ...chats, elements: chats.elements.filter((e) => e.kind !== 'menu') }, action: 'type', target: 1, text: 'Family', callout: 'নাম লিখে খুঁজুন', step: 5 }),
      ph('phone-hold', { screen: quick, action: 'hold', target: 0, item: 3, callout: 'Dark theme চেপে ধরুন', step: 1 }),
      ph('phone-dialog', { screen: del, action: 'tap', target: 2, item: 1, callout: 'Remove চাপুন' }),
      ph('phone-look', { screen: settings, action: 'look', target: 1, callout: 'আপনার প্রোফাইল এখানে' }),
    ];
  })(),
];
