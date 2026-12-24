const test = require('node:test');
const assert = require('node:assert/strict');
const seo = require('../src/seo');
const { youtubeTitle } = require('../src/upload');
const { renderCaption } = require('../server/publishFlow');

test('finishMeta: clean hashtags end the description, tags lose # and repeats, doing it twice changes nothing', () => {
  const once = seo.finishMeta({ title: 't', description: 'এক\n\nদুই\n\n#পুরনো', tags: ['CU admission', 'cu  admission', '#চবি ভর্তি', '', 5], hashtags: ['#চবি ভর্তি', 'চবিভর্তি', 'CUAdmission!', 'Shorts', '২০২৬', ''] });
  assert.deepEqual(once.hashtags, ['চবিভর্তি', 'CUAdmission']);
  assert.deepEqual(once.tags, ['CU admission', 'চবি ভর্তি']);
  assert.equal(once.description, 'এক\n\nদুই\n\n#চবিভর্তি #CUAdmission');
  assert.deepEqual(seo.finishMeta(once), once);
  assert.deepEqual(seo.finishMeta({ description: 'লেখা\n\n#ক #খ' }).hashtags, ['ক', 'খ'], 'an answer without the field: its last line');
});

test('the title gets the first hashtags that fit in 100 characters; without any it is as before', () => {
  const title = 'CU Admission 2026-27: ৭টি ইউনিটের তারিখ, আসন, নম্বর ও GPA এক ভিডিওতে';
  assert.equal(youtubeTitle(title, true, ['চবিভর্তি', 'ভর্তিপরীক্ষা', 'CUAdmission']), `${title} #চবিভর্তি #ভর্তিপরীক্ষা`);
  assert.equal(youtubeTitle('x'.repeat(95), true, ['চবিভর্তি']), 'x'.repeat(95));
  assert.equal(youtubeTitle('a', true, []), 'a #Shorts');
});

test('the description: #Shorts with the hashtags of a Short, then credits and the footer', () => {
  const d = 'এক\n\nআরও দেখুন: https://ziggasa.com\n\n#চবিভর্তি #CUAdmission\n\nEmoji: CC BY';
  assert.equal(seo.youtubeDescription(d, { isShort: true, footer: 'Fair use' }), 'এক\n\nআরও দেখুন: https://ziggasa.com\n\n#চবিভর্তি #CUAdmission #Shorts\n\nEmoji: CC BY\n\nFair use');
  assert.equal(seo.youtubeDescription(d), d);
  assert.equal(seo.youtubeDescription('', { isShort: true }), '#Shorts');
});

test('a too long description loses words from its longest paragraph, never the link, hashtags or footer; tags stay in the limit', () => {
  const d = `শুরু\n\n${'বাংলা বাক্য এখানে। '.repeat(200)}\n\nhttps://ziggasa.com\n\n#চবিভর্তি`;
  const out = seo.youtubeDescription(d, { isShort: true, footer: seo.DEFAULT_FOOTER });
  assert.ok(Buffer.byteLength(out) <= seo.DESCRIPTION_MAX);
  for (const part of ['শুরু', 'https://ziggasa.com', '#চবিভর্তি #Shorts', seo.DEFAULT_FOOTER]) assert.ok(out.includes(part), part.slice(0, 20));
  const tags = seo.youtubeTags(Array.from({ length: 40 }, (_, i) => `chittagong university admission ${i}`));
  assert.ok(tags.length > 5 && tags.map((t) => t.length + 3).reduce((a, b) => a + b) <= seo.TAGS_MAX);
});

test('captions of the other platforms use the script\'s hashtags, an older video its tags', () => {
  assert.equal(renderCaption('{hashtags}', { script: { tags: ['long search phrase'], hashtags: ['চবিভর্তি'] } }), '#চবিভর্তি');
  assert.equal(renderCaption('{hashtags}', { script: { tags: ['AI tools'] } }), '#AItools');
});

test('every script mode asks for the same metadata pattern', () => {
  const fs = require('node:fs');
  for (const f of ['script.js', 'tutorial.js', 'questions/script.js']) {
    const src = fs.readFileSync(require.resolve(`../src/${f}`), 'utf8');
    assert.match(src, /\$\{metaRules\(\{/, f);
    assert.match(src, /'tags', 'hashtags'/, f);
    assert.match(src, /finishMeta\(/, f);
  }
});
