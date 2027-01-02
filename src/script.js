const cfg = require('./config');
const { log } = require('./util');
const { askJson } = require('./llm');
const { themeMenu, recentThemes } = require('./style');
const { listLocalClips } = require('./footage');
const { directionPrompt, recentDirection } = require('./direction');
const { BASIC_TYPES, LIBRARY_TYPES, graphicsPrompt, recentGraphics } = require('./graphics');
const { STORY_TYPES, storyPrompt } = require('./storyVisuals');
const { DRAMA_TYPES, dramaPrompt, isDramaMode } = require('./dramaVisuals');
const { FIGURES, THINGS, mathRules, mathProblems, fixPrompt } = require('./mathStory');
const whatIf = require('./whatIf');
const { OBJECT_AT, WHERE } = require('./dramaObjects');
const { metaRules, finishMeta } = require('./seo');
const { DEV_TYPES, devPrompt } = require('./devVisuals');
const { EMOJI_NAMES } = require('./emoji');
const { STYLES: THUMB_STYLES, thumbnailPrompt, recentThumbStyles } = require('./thumbnail');
const speech = require('./speech');

// Icons the animated visuals can draw (lucide-react names; unknown names fall back to Sparkles).
const ICON_NAMES =
  'Brain Bot Cpu Sparkles Zap Shield ShieldCheck Lock Eye Search Globe Smartphone Laptop Code Database Cloud Rocket ' +
  'TrendingUp TrendingDown Clock DollarSign Users User Lightbulb Target Wrench MessageSquare Mic Camera Image Video ' +
  'BookOpen GraduationCap Briefcase Heart Star Check X Wifi Battery Bell Mail Settings Layers Scale Flame Newspaper ' +
  'Gauge Key Download Play ThumbsUp ChartBar Factory Handshake Palette PenTool Headphones Tv Monitor Server Bug';

// One drama shot: every field a shot kind may use (src/dramaVisuals.js checks which apply to its kind).
const DRAMA_SHOT = {
  type: 'object',
  properties: {
    kind: { type: 'string' },
    cue: { type: 'string' },
    who: { type: 'string' },
    with: { type: 'string' },
    mood: { type: 'string' },
    withMood: { type: 'string' },
    pose: { type: 'string' },
    withPose: { type: 'string' },
    place: { type: 'string' },
    frame: { type: 'string' },
    hold: { type: 'string' },
    withHold: { type: 'string' },
    say: { type: 'string' },
    sayBy: { type: 'string' },
    night: { type: 'boolean' },
    tag: { type: 'boolean' },
    objects: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, at: { type: 'string', enum: OBJECT_AT }, where: { type: 'string', enum: WHERE } }, required: ['name'] } },
    name: { type: 'string' },
    status: { type: 'string' },
    messages: { type: 'array', items: { type: 'object', properties: { me: { type: 'boolean' }, text: { type: 'string' } }, required: ['text'] } },
    typing: { type: 'string' },
    header: { type: 'string' },
    sub: { type: 'string' },
    rows: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, ok: { type: 'boolean' } }, required: ['name'] } },
    mark: { type: 'integer' },
    verdict: { type: 'string' },
    pass: { type: 'boolean' },
    month: { type: 'string' },
    marks: { type: 'array', items: { type: 'integer' } },
    stamp: { type: 'string' },
    title: { type: 'string' },
    score: { type: 'string' },
    total: { type: 'string' },
    from: { type: 'string' },
    items: { type: 'array', items: { type: 'string' } },
    ticks: { type: 'integer' },
    time: { type: 'string' },
    label: { type: 'string' },
    withLabel: { type: 'string' },
    text: { type: 'string' },
    // the maths shots (src/mathStory.js; maths-story mode only)
    lines: { type: 'array', items: { type: 'string' } },
    thing: { type: 'string', enum: THINGS },
    groups: { type: 'array', items: { type: 'object', properties: { n: { type: 'integer' }, label: { type: 'string' } }, required: ['n'] } },
    take: { type: 'integer' },
    answer: { type: 'string' },
    shape: { type: 'string', enum: ['pie', 'bar', ...FIGURES] },
    parts: { type: 'array', items: { type: 'object', properties: { total: { type: 'integer' }, shaded: { type: 'integer' }, label: { type: 'string' } }, required: ['total', 'shaded'] } },
    sides: { type: 'array', items: { type: 'string' } },
    // the what-if shots (src/whatIf.js; what-if mode only)
    bodies: { type: 'array', items: { type: 'object', properties: { name: { type: 'string', enum: whatIf.BODIES }, at: { type: 'string', enum: whatIf.SIDES }, size: { type: 'string', enum: whatIf.SIZES }, face: { type: 'string', enum: whatIf.FACES }, off: { type: 'boolean' } }, required: ['name'] } },
    hero: { type: 'object', properties: { name: { type: 'string' }, at: { type: 'string', enum: whatIf.SIDES }, size: { type: 'string', enum: whatIf.SIZES }, move: { type: 'string', enum: whatIf.MOVES } }, required: ['name'] },
    effect: { type: 'string', enum: whatIf.EFFECTS },
    value: { type: 'string' },
    tone: { type: 'string', enum: whatIf.TONES },
    seconds: { type: 'integer' },
  },
  required: ['kind'],
};

const SCRIPT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    kicker: { type: 'string' },
    premise: { type: 'string', enum: ['imagined', 'possible'] }, // what-if mode only
    description: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    hashtags: { type: 'array', items: { type: 'string' } },
    // Drama mode: the people of the story, cast once (checked by src/dramaVisuals.js).
    cast: {
      type: 'array',
      items: { type: 'object', properties: { id: { type: 'string' }, kind: { type: 'string' }, name: { type: 'string' }, skin: { type: 'string' }, color: { type: 'string' }, outfit: { type: 'string' } }, required: ['id', 'kind', 'name'] },
    },
    style: {
      type: 'object',
      properties: {
        theme: { type: 'string' },
        energy: { type: 'string', enum: ['calm', 'normal', 'high'] },
        accent: { type: 'string' },
        reason: { type: 'string' },
      },
      required: ['theme', 'energy'],
    },
    // The thumbnail (checked by src/thumbnail.js).
    thumbnail: {
      type: 'object',
      properties: {
        style: { type: 'string', enum: THUMB_STYLES },
        text: { type: 'string' },
        highlight: { type: 'string' },
        tag: { type: 'string' },
        number: { type: 'string' },
        left: { type: 'string' },
        right: { type: 'string' },
        emoji: { type: 'string' },
        color: { type: 'string' },
        scene: { type: 'integer' },
        scene2: { type: 'integer' },
      },
      required: ['style', 'text', 'highlight', 'color'],
    },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          narration: { type: 'string' },
          headline: { type: 'string' },
          visual: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: [...BASIC_TYPES, ...LIBRARY_TYPES, ...STORY_TYPES, ...DRAMA_TYPES, ...DEV_TYPES] },
              // Drama scenes (checked by src/dramaVisuals.js; drama mode only): the shots that cut on the voice.
              shots: { type: 'array', items: DRAMA_SHOT },
              // Developer scenes (checked by src/devVisuals.js; dev mode only): code, a terminal, a flow of steps.
              code: { type: 'string' },
              lang: { type: 'string' },
              file: { type: 'string' },
              focus: { type: 'array', items: { type: 'integer' } },
              lines: { type: 'array', items: { type: 'object', properties: { cmd: { type: 'string' }, out: { type: 'string' }, ok: { type: 'string' }, err: { type: 'string' } } } },
              // Story scenes (checked by src/storyVisuals.js; story mode only).
              character: { type: 'string' },
              skin: { type: 'string' },
              outfit: { type: 'string' },
              pose: { type: 'string' },
              setting: { type: 'string' },
              props: { type: 'array', items: { type: 'string' } },
              line: { type: 'string' },
              keyword: { type: 'string' },
              banner: { type: 'string' },
              shot: { type: 'string' },
              speaker: { type: 'string' },
              notes: { type: 'array', items: { type: 'string' } },
              other: { type: 'object', properties: { character: { type: 'string' }, skin: { type: 'string' }, outfit: { type: 'string' }, pose: { type: 'string' }, label: { type: 'string' } } },
              kind: { type: 'string' },
              text: { type: 'string' },
              sub: { type: 'string' },
              icon: { type: 'string' },
              value: { type: 'string' },
              label: { type: 'string' },
              items: { type: 'array', items: { type: 'string' } },
              left: { type: 'object', properties: { title: { type: 'string' }, points: { type: 'array', items: { type: 'string' } } } },
              right: { type: 'object', properties: { title: { type: 'string' }, points: { type: 'array', items: { type: 'string' } } } },
              // Library graphics (checked by src/graphics.js; described only when switched on).
              pre: { type: 'string' },
              object: { type: 'string' },
              // explainer illustrations
              apps: { type: 'array', items: { type: 'string' } },
              url: { type: 'string' },
              button: { type: 'string' },
              root: { type: 'string' },
              children: { type: 'array', items: { type: 'string' } },
              scene: { type: 'string' },
              count: { type: 'integer' },
              highlight: { type: 'integer' },
              cards: { type: 'array', items: { type: 'object', properties: { icon: { type: 'string' }, label: { type: 'string' } }, required: ['label'] } },
              // printed-report scenes
              mode: { type: 'string' },
              kind: { type: 'string' },
              pointer: { type: 'boolean' },
              markers: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, lat: { type: 'number' }, lon: { type: 'number' } }, required: ['label', 'lat', 'lon'] } },
              unit: { type: 'string' },
              highlight: { type: 'integer' },
              bars: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'number' } }, required: ['label', 'value'] } },
              points: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'number' } }, required: ['label', 'value'] } },
              slices: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, share: { type: 'number' } }, required: ['label', 'share'] } },
              events: { type: 'array', items: { type: 'object', properties: { when: { type: 'string' }, text: { type: 'string' } }, required: ['when', 'text'] } },
              curve: { type: 'string' },
              formula: { type: 'string' },
              xLabel: { type: 'string' },
              yLabel: { type: 'string' },
              callouts: { type: 'array', items: { type: 'object', properties: { at: { type: 'number' }, text: { type: 'string' } }, required: ['at', 'text'] } },
            },
            required: ['type'],
          },
          emoji: { type: 'string' },
          broll: { type: 'boolean' },
          keywords: { type: 'array', items: { type: 'string' } },
          // Picked only when switched on in the dashboard; checked by src/direction.js.
          transition: { type: 'string' },
          camera: { type: 'string' },
          sfx: {
            type: 'array',
            items: { type: 'object', properties: { sound: { type: 'string' }, at: { type: 'string' } }, required: ['sound', 'at'] },
          },
        },
        required: ['narration', 'headline', 'visual'],
      },
    },
  },
  required: ['title', 'kicker', 'description', 'tags', 'hashtags', 'scenes', 'style', 'thumbnail'],
};

/** Dev mode's rules: how a programming / DevOps video is told, short (one idea) or long (build it step by step). */
const devRules = (c) => {
  const short = c.format === 'shorts' || Number(c.targetMinutes) <= 2;
  return `- DEV MODE. This is a programming, software-engineering or DevOps video for developers and people learning to code. Accuracy comes first: every command, flag, file name, config key and API must be real and current. If you are unsure of a detail, leave it out instead of guessing. Never invent versions, benchmarks, error codes or numbers.
${short ? `  SHORT FORM: teach ONE thing only (a tip, a gotcha, a command, a before/after, a "stop doing X, do Y"). The first sentence is the problem or the surprising result, never a greeting. Show it in 2-4 developer scenes (code, terminal): the broken or slow way, then the fixed way, then one line on why it works. No theory dump, no long setup. End with one short line asking viewers to follow for the next tip.
` : `  LONG FORM, built so a viewer can follow along: (1) hook: the problem, and what they will have working at the end; (2) the idea in plain words, with a flowDiagram of the parts; (3) build it in small cumulative steps, each step one codeBlock or terminal scene whose narration says what the stressed lines do; (4) run it and show the real output in a terminal scene; (5) the two or three mistakes people make, shown; (6) a short recap, then the subscribe line. One step per scene; never show more than ten lines at once.
`}  The narration says what the code does in plain spoken words; the code and the commands are on screen, so never read them out symbol by symbol.
`;
};

/** Drama mode's story rules (the arc of a family / school drama Short) plus how to cast and shoot each scene. */
const dramaRules = (language) => `- DRAMA MODE. This video is an original animated drama from everyday Bangladeshi life (a student and the family, friends, coaching, exams, a job, a marriage, money at home), told by a narrator in short spoken sentences, like the animated drama Shorts that hold viewers to the end:
  1. Hook (first 1-2 scenes, under 8 seconds): open on the painful or shocking RESULT first (a result list without the name, a fight, a phone call, tears), with a line of dialogue.
  2. Flashback: "অথচ ..." or "পাঁচ মাস আগে ...": how it started, the promise or the plan.
  3. The slide: small concrete signs it was going wrong (marks falling, nights wasted, a lie), each shown on screen.
  4. The reveal: what was really happening (the twist the hero did not know).
  5. The turn: the hero changes one concrete habit; show the proof getting better, step by step.
  6. The payoff and a last twist: the ending lands with a short line of dialogue the viewer will repeat. No moral lecture: the story shows the lesson, the narrator never states it.
- Dialogue is quoted inside the narration ("মা বললেন, ...") and the same words go in the shot's "say" bubble, with that person as the speaker: every character has a voice of their own, so quote only words a person says aloud, always in double quotes. Keep scenes short: 1-2 sentences, 5-9 seconds each.
${dramaPrompt(language)}
`;

/* ---------- video length ---------- */

const indent = (text) => text.split('\n').map((l) => `  ${l}`).join('\n');

/**
 * The brand owner's standing instructions, then the prompt typed for this one video, as prompt blocks ('' when
 * neither). They shape the video but never override the format rules.
 */
const ownerInstructions = (c) => {
  const standing = String(c.instructions || '').trim();
  const own = String(c.videoPrompt || '').trim();
  let out = '';
  if (standing) out += `- CHANNEL OWNER'S INSTRUCTIONS (follow them in every video; the rules above still apply):\n${indent(standing)}\n`;
  if (own) out += `- INSTRUCTIONS FOR THIS VIDEO (the owner typed them for this video; they come before the standing instructions when the two disagree, the rules above still apply):\n${indent(own)}\n`;
  return out;
};

const minutesLabel = (m) => `${m} minute${Number(m) === 1 ? '' : 's'}`;

/**
 * How long a script should be. TARGET_MINUTES sets the length of every video, Shorts included;
 * the format only sets the pace: Shorts cut to a new scene every ~6-8 s, landscape every ~10-15 s.
 * Returns { words, scenes: "lo-hi" }.
 */
function lengthPlan({ format, targetMinutes, language }) {
  const seconds = Math.max(15, (Number(targetMinutes) || 3) * 60);
  const [slow, fast] = format === 'shorts' ? [8, 6] : [15, 10];
  const lo = Math.max(3, Math.round(seconds / slow));
  const hi = Math.max(lo + 1, Math.round(seconds / fast));
  const speak = seconds - speech.INTRO_OUTRO_SEC - speech.SCENE_TAIL_SEC * ((lo + hi) / 2);
  return { words: Math.max(30, Math.round((speak / 60) * speech.wpmFor(language))), scenes: `${lo}-${hi}` };
}

/**
 * Write a scene-by-scene script plus YouTube metadata.
 * Returns { title, description, tags[], scenes: [{ narration, headline, visual, broll, keywords[] }] }
 */
async function writeScript(topic) {
  const isBangla = speech.isBangla(cfg.language);
  const { words, scenes: sceneCount } = lengthPlan(cfg);

  const math = cfg.scriptMode === 'mathstory'; // a drama that teaches one piece of maths (src/mathStory.js)
  const what = cfg.scriptMode === 'whatif'; // a "what if?" science film (src/whatIf.js)
  const drama = isDramaMode(cfg.scriptMode);
  const story = cfg.scriptMode === 'story' || drama; // drama is a story told in quick cuts: same rules for emoji, B-roll and graphics
  const essay = cfg.scriptMode === 'essay';
  const dev = cfg.scriptMode === 'dev'; // programming / DevOps: code, terminal and flow scenes (src/devVisuals.js)
  const recent = recentThemes();
  const direction = directionPrompt(cfg, recentDirection());
  const graphics = graphicsPrompt(cfg, recentGraphics());
  // Our own AI clips in ./footage; a scene only gets one if its keywords share 2+ words with the clip name
  const library = cfg.visuals === 'motion' || story || dev ? [] : listLocalClips();
  const prompt = `Write a YouTube video script.

Topic: ${topic.topic}
Angle: ${topic.angle}
Opening hook: ${topic.hook}
Primary search phrase: ${topic.searchQuery}
Language: ${cfg.language}
Total narration length: about ${words} words (~${minutesLabel(cfg.targetMinutes)} when read aloud).

Rules:
- Spoken-word style: short sentences, no stage directions, no emojis inside the narration, no markdown, nothing that cannot be read aloud.
${math ? '- Tell the story and teach the maths; the last scene is the practice question for the viewer, then one short line asking them to follow.' : what ? '- Open with the event itself; the last scene is the question to the viewer, then the subscribe line.' : drama ? '- Tell the story; the last scene ends on its final beat, then one short line asking viewers to follow for the next story.' : '- Start with the hook, deliver real value, end with a one-line call to action to subscribe.'}
${math ? '- The people and events are invented (never a real person); the maths and every real-world fact must be correct.' : what ? '- The premise is imagined; everything that follows from it must be real, established science. Do not invent numbers.' : drama ? '- The story is fiction: original characters and events. Never retell a film, show or book, never use a real title or a real person\'s name.' : '- Only state facts you are confident are true. Do not invent statistics, quotes or studies.'}
- Split into ${sceneCount} scenes. Each scene is 1-3 sentences of narration.
${ownerInstructions(cfg)}${dev ? devRules(cfg) : ''}${essay ? `- ESSAY MODE. This is a long explainer that argues ONE thesis, like a written essay read aloud:
  1. Hook (1-2 scenes): a concrete scene, number or question that makes the thesis urgent, then the thesis in one sentence.
  2. Three to five numbered chapters. Each chapter opens with a full-screen chapter card and makes one point with evidence: a real example, a mechanism ("here is how this actually works"), a number only if you are sure of it, or a comparison. Name real companies, tools and places when you are confident.
  3. One counterpoint chapter ("but isn't it true that..."), answered honestly.
  4. Closing (2-3 scenes): what the viewer should actually do, stated plainly, then the subscribe line.
  Conversational, first person plural is fine ("আমরা"), no listicle feel: every chapter follows from the last. Each chapter card scene's narration is the chapter's one-sentence claim.
` : ''}
${isBangla ? `- Narration is read by a text-to-speech voice, so write it for the ear. Use natural, conversational Bangla (not stiff bookish কথ্য-সাধু mixing), proper punctuation (comma for a short pause, দাঁড়ি । for a full stop, ? for questions).
- Write acronyms letter by letter with spaces as they are said (এ আই, ও টি পি, এস এম এস, বি সি এস), split long English loanwords into their spoken parts (স্মার্ট ফোন, পাস ওয়ার্ড), and prefer everyday spoken words over rare literary ones: the voice mispronounces glued acronyms and bookish words.
- Write every number in words (e.g. "সত্তর শতাংশ", not "70%") and write English names/terms in Bangla letters (e.g. চ্যাটজিপিটি, গুগল, এআই) so the voice pronounces them correctly. No digits and no Latin letters inside "narration".
` : ''}- For each scene give a "headline"${drama ? ' (not shown on screen in drama mode; a 2-4 word label of the beat)' : ''}: a punchy on-screen title card of 2-4 words in ${cfg.language} (the key idea of that scene, no punctuation at the end).
${math ? mathRules(cfg.language, dramaPrompt(cfg.language)) : what ? whatIf.whatIfRules(cfg.language, dramaPrompt(cfg.language), cfg.brandName) : drama ? dramaRules(cfg.language) : story ? `- STORY MODE. This video is a short parable told in cartoon scenes, like a picture book: a named main character, a place, a small everyday problem, a turn, and ONE lesson at the end. Think of a tea-stall owner, a student, a rickshaw puller, a shopkeeper, an office worker. Concrete and human, no abstract tips.
- The narration tells the story in short spoken sentences; it may quote the character ("সে বলল, ..."). The lesson is stated once, plainly, in the last two scenes.
${storyPrompt(cfg.language)}
` : `- For each scene give a "visual", the animated graphic shown on screen. Vary the types across scenes:
  - {"type":"icon","icon":"<name>"}: default. icon must be one of: ${ICON_NAMES}.
  - {"type":"stat","value":"70%","label":"short caption"}: ONLY when that scene's narration itself states a number or percentage. Never invent figures.
  - {"type":"list","items":["...","...","..."]}: 2-4 short points (max 4 words each) the narration lists.
  - {"type":"compare","left":{"title":"...","points":["..."]},"right":{"title":"...","points":["..."]}}: when the scene contrasts two things (max 3 short points each).
${graphics ? `${graphics}\n` : ''}${dev ? `${devPrompt()}\n` : ''}  All visual text must be in ${cfg.language}. The final call-to-action scene uses the icon "Bell".
${essay ? `  - {"type":"chapter","kind":"dark","text":"১. অধ্যায়ের নাম","sub":"এক লাইনে দাবি"}: a full-screen chapter card (text max 48, sub max 40). Use kind "title" for the thesis near the start, kind "dark" with a number for each chapter, kind "book" to quote a source by name. Prefer figures, phoneApps, wireframe, orgTree, priceTag, iconGrid and bars over plain icons: this is an illustrated essay.
` : ''}
`}${story ? '' : `- Optionally give an "emoji": an animated sticker that pops in to add emotion. Use it on about 60% of scenes (the hook, surprises, warnings, wins), never the same emoji on two scenes in a row. It must be exactly one of: ${EMOJI_NAMES}. Omit it when nothing fits.
`}${cfg.visuals === 'mixed' && !story && !dev ? `- B-roll: stock video clips are mixed in with the animated graphics. Set "broll": true on about 40% of scenes: the ones about real-world things a camera can show (people, work, phones, cities, devices). Use "broll": false for scenes that rely on a ${cfg.directGraphics ? 'stat, list, comparison or data graphic (bigNumber, bars, line, donut, timeline)' : 'stat, list or comparison graphic'}, and for the first and last scene. Never put two B-roll scenes in a row. On B-roll scenes give 2-3 "keywords": concrete, visual, English stock-footage search terms (e.g. "person typing laptop", "city traffic aerial"); avoid abstract words. The "visual" is still required (it is the fallback if no clip is found).
` : cfg.visuals === 'footage' && !story && !dev ? '- For each scene set "broll": true and give 2-3 "keywords": concrete, visual, English stock-footage search terms (e.g. "person typing laptop"). Avoid abstract words.\n' : ''}${library.length ? `- Our own B-roll library (looks better than stock footage, so prefer it whenever it fits). One clip per line:
${library.map((c) => `  - ${c}`).join('\n')}
  When a B-roll scene's subject fits one of these clips, make its FIRST keyword 2-4 words copied exactly from that clip's line (e.g. "humanoid robot face"), so that clip is chosen. A scene that fits a library clip may be a B-roll scene even when its subject is abstract (AI, privacy, security, job loss). Use each library clip at most once per video. Scenes that fit none of them still get normal stock-footage keywords.
` : ''}${direction ? `${direction}\n` : ''}
Visual style of this video ("style"):
- theme: pick the design that best fits this topic's mood.${essay ? ' For an essay prefer ledger, ledger-green, minimal or vox-paper (calm, one idea per frame).' : ''}${dev ? ' For a developer video prefer a dark theme: hacker, neon, glass or news.' : ''} One of:
${themeMenu()}
${recent.length ? `  Do NOT pick these, they were used in the last videos: ${recent.join(', ')}.
` : ''}- energy: "calm" (serious, elegant), "normal", or "high" (exciting, shocking, fast).
- accent (optional): one hex colour like "#ff3b30" that suits this specific topic (e.g. a brand colour of the company discussed). It must be bright enough to read on the theme's background; leave it out if unsure.
- reason: one short sentence why.

${thumbnailPrompt(cfg, recentThumbStyles())}

${metaRules({ language: cfg.language, story: story && !math && !what, ...(math ? { title: 'Name the maths topic and the class level when it is clear.', body: 'Say which maths the video teaches and give the worked example; leave the practice question unanswered.' } : what ? { title: 'For THIS video these come first: under 40 characters, all in the audience language, the event stated as a fact that has happened, at most one emoji (e.g. "সূর্য নিভে গেছে, আপনি জানেন না! 🌑").', body: 'Say plainly that the situation is imagined when it is, and end with the question the video asks.' } : {}), kicker: `- kicker: a 1-3 word tag in ${cfg.language} naming what kind of story this is (e.g. "স্ক্যাম সতর্কতা", "AI খবর", "প্রাইভেসি টিপস"), shown small on the video's title cards and used as the thumbnail tag when the thumbnail has none. Not the title, not a sentence, no punctuation.` })}`;

  const write = (extra) => askJson({
    prompt: prompt + extra,
    name: 'submit_script',
    description: 'Submit the finished video script and YouTube metadata.',
    schema: SCRIPT_SCHEMA,
    // A 10-minute Bangla script is 10-14k output tokens: give it about half a second per word on top of 2 min.
    // Drama scripts also carry 2-4 shots per scene (chats, result rows): about three times the output.
    timeoutSec: scriptTimeoutSec(words) * (drama ? 2 : 1),
    maxTokens: Math.max(drama ? 24000 : 8000, Math.round(words * (drama ? 36 : 12))),
  });

  let script = await write('');
  if (!script.scenes || !script.scenes.length) throw new Error('Script has no scenes');
  if (math) script = await rightMaths(script, write);
  if (what) script = whatIf.markPremise(await rightFacts(script, write), cfg.language);
  const total = script.scenes.reduce((n, s) => n + s.narration.split(/\s+/).length, 0);
  log(`Script: "${script.title}" - ${script.scenes.length} scenes, ~${total} words`);
  const short = scriptShortfall(total, words);
  if (short) log(`Warning: the script is ${short}% shorter than the ${words} words asked for; the video will run short of ${minutesLabel(cfg.targetMinutes)}`);
  return finishMeta(script);
}

/**
 * A maths story whose maths holds: the draft is checked and rewritten with its mistakes named, up to twice; a script
 * that is still wrong is refused (the stage fails and can be retried), because a wrong sum must never be published.
 */
async function rightMaths(draft, write) {
  let script = draft;
  for (let round = 0; ; round++) {
    const problems = await mathProblems(script, askJson);
    if (!problems.length) return script;
    log(`Maths check: ${problems.length} problem${problems.length === 1 ? '' : 's'}: ${problems.join(' | ').slice(0, 600)}`);
    if (round === 2) throw new Error(`The maths in the script is still wrong after two rewrites (${problems[0].slice(0, 200)}). Retry the video or give another topic.`);
    const next = await write(fixPrompt(script, problems));
    if (!next.scenes || !next.scenes.length) throw new Error('Script has no scenes');
    script = next;
  }
}

/** A what-if film whose science holds: checked and rewritten like the maths above; one that is still wrong is refused. */
async function rightFacts(draft, write) {
  let script = draft;
  for (let round = 0; ; round++) {
    const problems = await whatIf.factProblems(script, askJson);
    if (!problems.length) return script;
    log(`Fact check: ${problems.join(' | ').slice(0, 600)}`);
    if (round === 2) throw new Error(`The script still has a false fact after two rewrites (${problems[0].slice(0, 200)}). Retry the video or give another topic.`);
    const next = await write(whatIf.fixPrompt(script, problems));
    if (!next.scenes || !next.scenes.length) throw new Error('Script has no scenes');
    script = next;
  }
}

/** Seconds to allow Claude for a script of about `words` words (never below the configured timeout). */
const scriptTimeoutSec = (words) => Math.round(120 + words * 0.5);

/** Percent the script fell short of the asked length when it is well under (below 70%); 0 otherwise. */
function scriptShortfall(actualWords, askedWords) {
  if (!askedWords || actualWords >= askedWords * 0.7) return 0;
  return Math.round((1 - actualWords / askedWords) * 100);
}

module.exports = { writeScript, devRules, lengthPlan, minutesLabel, SCRIPT_SCHEMA, DRAMA_SHOT, scriptTimeoutSec, scriptShortfall, ownerInstructions };
