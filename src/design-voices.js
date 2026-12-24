// Design one ElevenLabs voice per character and keep the ids as the defaults (src/characterVoiceIds.json).
// Usage: npm run voice:design [-- --only=mother,boy]           design 3 previews each, saved in output/voices/
//        npm run voice:design -- --save=mother:0,boy:2         keep a preview as a voice in the account
// The API key needs the "Voice Generation" permission (and "Voices: write" to save).
const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const { VOICES } = require('./characterVoices');

const DIR = path.join(cfg.OUT_DIR, 'voices');
const IDS = path.join(__dirname, 'characterVoiceIds.json');
const LIST = path.join(DIR, 'previews.json');
const NATIVE = 'Native Bangladeshi Bengali speaker with a natural Dhaka accent, speaking everyday spoken Bangla like an actor in a family drama. Clean, close studio recording, no background noise.';

// who they are, and a line of 100+ characters in their manner
const DESIGN = {
  youngwoman: ['A 22-year-old adult woman. Bright, clear, light and lively voice, a little emotional and quick.', 'মা, আমি সত্যি বলছি, এবার আমি অনেক পরিশ্রম করেছি। তুমি একবার শুধু বিশ্বাস করো। চাকরিটা হয়ে গেলে সবার আগে তোমাকেই ফোন করব, দেখে নিও।'],
  youngman: ['A 22-year-old adult man. Light, energetic, friendly voice, slightly cheeky and informal.', 'আরে দোস্ত, এত চিন্তা করিস কেন? কাল সকালে মাঠে আয়, আগে এক ওভার খেলি, তারপর একসাথে বসে কাজগুলো শেষ করে ফেলব। কথা দিলাম!'],
  woman: ['A 28-year-old woman. Confident, warm, clear mid-range voice, modern and friendly.', 'দেখুন, কাজটা কঠিন, কিন্তু অসম্ভব না। আমি নিজে করে দেখেছি। আপনি শুধু প্রতিদিন এক ঘণ্টা সময় দিন, এক মাস পর পার্থক্যটা নিজেই বুঝবেন।'],
  man: ['A 32-year-old man. Medium-low, steady, natural and practical voice.', 'ভাই, টাকাটা আমি মাসের শেষে দিয়ে দেব। অফিসে একটু ঝামেলা চলছে, তবে চিন্তার কিছু নেই। আপনি আমাকে আর কয়েকটা দিন সময় দিন।'],
  mother: ['A 44-year-old mother. Soft, warm, caring, medium-low female voice with a little worry.', 'বাবা, এত রাত হলো, এখনো ঘুমাসনি? কাল সকালে তোর পরীক্ষা। আয়, আগে দুইটা ভাত খেয়ে নে, তারপর একটু ঘুমা। চিন্তা করিস না, আমি তো আছি।'],
  father: ['A 50-year-old father. Deep, firm, slightly tired and dignified male voice, strict but loving.', 'সারা জীবন কষ্ট করেছি, যেন তোরা মানুষ হতে পারিস। নম্বর কম পেয়েছিস, তাতে দুঃখ নেই। কিন্তু মিথ্যা বললি কেন, সেটাই আমাকে বল।'],
  grandma: ['A 72-year-old grandmother. Thin, aged, slightly trembling, very affectionate, slow storytelling pace.', 'আয় দাদুভাই, আমার কাছে এসে বস। আমাদের সময়ে তো এত কিছু ছিল না রে। একটা কুপি জ্বেলে সবাই মিলে পড়তাম, আর কত গল্প যে শুনতাম!'],
  grandpa: ['A 74-year-old grandfather. Deep, aged, raspy, slow, wise and gently humorous.', 'শোনো দাদু, তাড়াহুড়া করে কোনো কাজ ভালো হয় না। আমি এই বয়সে এসে একটা কথাই বুঝেছি, সৎ পথে থাকলে শেষে মানুষ জেতেই।'],
  hijabi: ['A 25-year-old woman. Calm, polite, gentle, soft-spoken and composed.', 'আসসালামু আলাইকুম। আপনি একটু বসুন, আমি বিষয়টা দেখছি। ধৈর্য ধরুন, ইনশাআল্লাহ সব ঠিক হয়ে যাবে। আগে এক গ্লাস পানি খান।'],
};

// ElevenLabs does not design voices of children or teenagers: young adult voices play those characters.
const PLAYS = { youngwoman: ['girl', 'littlegirl', 'littleboy'], youngman: ['boy'] };
const NAMES = { youngwoman: 'Young woman', youngman: 'Young man' };
const playsOf = (kind) => PLAYS[kind] || [kind];
const nameOf = (kind) => NAMES[kind] || VOICES.find((v) => v.kind === kind).label;

const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const writeJson = (f, v) => fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`);
const flag = (k) => ((process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || '').split(',').filter(Boolean);
const describe = (kind) => `${DESIGN[kind][0]} ${NATIVE}`;

async function post(route, body) {
  const res = await fetch(`https://api.elevenlabs.io/v1/${route}`, { method: 'POST', headers: { 'xi-api-key': cfg.elevenKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function main() {
  if (!cfg.elevenKey) throw new Error('ELEVENLABS_API_KEY is not set');
  fs.mkdirSync(DIR, { recursive: true });
  const previews = readJson(LIST);
  const save = flag('save');
  if (save.length) {
    for (const item of save) {
      const [kind, n] = item.split(':');
      const id = (previews[kind] || [])[Number(n)];
      if (!id) throw new Error(`No preview ${item}: design it first`);
      const voice = await post('text-to-voice', { voice_name: `Drama - ${nameOf(kind)}`, voice_description: describe(kind), generated_voice_id: id });
      writeJson(IDS, { ...readJson(IDS), ...Object.fromEntries(playsOf(kind).map((k) => [k, voice.voice_id])) });
      console.log(`${kind}: ${voice.voice_id}`);
    }
    return;
  }
  const only = flag('only');
  const queue = Object.keys(DESIGN).filter((kind) => !only.length || only.includes(kind));
  const design = async (kind) => {
    const out = await post('text-to-voice/design', { model_id: 'eleven_ttv_v3', voice_description: describe(kind), text: DESIGN[kind][1] });
    previews[kind] = out.previews.map((p, i) => {
      fs.writeFileSync(path.join(DIR, `${kind}-${i}.mp3`), Buffer.from(p.audio_base_64, 'base64'));
      return p.generated_voice_id;
    });
    writeJson(LIST, previews);
    console.log(`${kind}: ${previews[kind].length} previews in ${DIR}`);
  };
  // Three at a time: ElevenLabs limits how many requests run together.
  await Promise.all([0, 1, 2].map(async () => {
    while (queue.length) {
      const kind = queue.shift();
      await design(kind).catch((e) => console.error(`${kind}: ${e.message}`)); // one refused voice does not stop the others
    }
  }));
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
module.exports = { DESIGN, playsOf };
