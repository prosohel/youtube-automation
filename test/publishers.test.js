const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { getPublisher } = require('../server/publishers');
const { authFor } = require('../server/publishers/youtube');
const { brandContext } = require('../server/publishFlow');
const settings = require('../server/settings');
const brands = require('../server/brands');
const cfg = require('../src/config');
const { uploadVideo } = require('../src/upload');
const { freshRedis, closeAll } = require('./helpers/redis');
const { seedBrand } = require('./helpers/brands');
const { fakeGoogle, fakeYoutubeApi } = require('./helpers/fakeGoogle');

const { defaults } = settings;
test.after(closeAll);

const TOKEN = 'tok_SECRET_123';
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pub-')), 'v.mp4');
fs.writeFileSync(file, Buffer.alloc(1000, 7));
const video = { id: 'v_1', title: 'AI কি চাকরি নেবে?', description: 'desc', script: { tags: ['ai', 'tech'] }, files: { video: file } };

/** fetch stand-in: answers from a list of [matcher, status, body] (first match wins, used once) and records every call. */
function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, opts = {}) => {
    const u = String(url);
    calls.push({ url: u, method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body });
    const i = routes.findIndex(([m]) => (typeof m === 'string' ? u.includes(m) : m.test(u)));
    if (i === -1) throw new Error(`unexpected call ${u}`);
    const [, status, body] = routes.splice(i, 1)[0];
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  };
  fn.calls = calls;
  return fn;
}

/** A publish ctx for a brand with nothing recorded yet. `accounts` keeps every account the publisher records. */
const ctx = (values, fetch, extra = {}) => {
  const ids = [];
  const accounts = [];
  return {
    video,
    brand: { id: 'b_test', name: 'Test', accounts: {} },
    settings: { ...defaults(), ...values },
    record: {},
    caption: 'Caption #ai',
    onRemoteId: async (id) => ids.push(id),
    ids,
    setAccount: async (platform, identity) => void accounts.push([platform, identity]),
    accounts,
    log: () => {},
    fetch,
    sleep: async () => {},
    ...extra,
  };
};

/** Values in the shared runtime config for one test: what the worker holds while it makes another brand's video. */
function applyCfg(t, values) {
  const before = Object.fromEntries(Object.keys(values).map((k) => [k, cfg[k]]));
  cfg.applySettings(values);
  t.after(() => cfg.applySettings(before));
}

const CLIENT = { installed: { client_id: 'cid', client_secret: 'csec' } };
const SIGNED_IN = { YOUTUBE_CLIENT_SECRET: CLIENT, YOUTUBE_TOKEN: { refresh_token: 'rt', access_token: 'at' } };

test('tiktok: creator info, init, one chunk, status; private by default', async () => {
  const fetch = fakeFetch([
    ['creator_info/query', 200, { data: { privacy_level_options: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'], creator_username: 'banglatech' }, error: { code: 'ok' } }],
    ['video/init', 200, { data: { publish_id: 'pub_1', upload_url: 'https://open-upload.tiktokapis.com/video/?upload_id=1' }, error: { code: 'ok' } }],
    ['open-upload.tiktokapis.com', 201, ''],
    ['status/fetch', 200, { data: { status: 'PUBLISH_COMPLETE', publicaly_available_post_id: [] }, error: { code: 'ok' } }],
  ]);
  const c = ctx({ TIKTOK_ACCESS_TOKEN: TOKEN }, fetch);
  const res = await getPublisher('tiktok').publish(c);
  const [info, init, put, status] = fetch.calls;
  assert.match(info.url, /^https:\/\/open\.tiktokapis\.com\/v2\/post\/publish\/creator_info\/query\/$/);
  assert.equal(info.headers.Authorization, `Bearer ${TOKEN}`);
  const body = JSON.parse(init.body);
  assert.equal(body.post_info.privacy_level, 'SELF_ONLY');
  assert.equal(body.post_info.title, 'Caption #ai');
  assert.deepEqual(body.source_info, { source: 'FILE_UPLOAD', video_size: 1000, chunk_size: 1000, total_chunk_count: 1 });
  assert.equal(put.method, 'PUT');
  assert.equal(put.headers['Content-Range'], 'bytes 0-999/1000');
  assert.equal(put.headers.Authorization, undefined);
  assert.match(status.url, /status\/fetch\/$/);
  assert.deepEqual(c.ids, ['pub_1']);
  assert.deepEqual(c.accounts, [['tiktok', { username: 'banglatech' }]], 'the account is recorded for the brand');
  assert.equal(res.remoteId, 'pub_1');
  assert.equal(res.state, 'published');
});

test('tiktok: the cover is the frame where the thumbnail intro has landed', async () => {
  const replies = () => fakeFetch([
    ['creator_info/query', 200, { data: { privacy_level_options: ['SELF_ONLY'], creator_username: 'banglatech' }, error: { code: 'ok' } }],
    ['video/init', 200, { data: { publish_id: 'pub_1', upload_url: 'https://open-upload.tiktokapis.com/video/?upload_id=1' }, error: { code: 'ok' } }],
    ['open-upload.tiktokapis.com', 201, ''],
    ['status/fetch', 200, { data: { status: 'PUBLISH_COMPLETE', publicaly_available_post_id: [] }, error: { code: 'ok' } }],
  ]);
  const withCover = replies();
  await getPublisher('tiktok').publish(ctx({ TIKTOK_ACCESS_TOKEN: TOKEN }, withCover, { video: { ...video, coverMs: 1200 } }));
  assert.equal(JSON.parse(withCover.calls[1].body).post_info.video_cover_timestamp_ms, 1200);
  const without = replies();
  await getPublisher('tiktok').publish(ctx({ TIKTOK_ACCESS_TOKEN: TOKEN }, without));
  assert.equal('video_cover_timestamp_ms' in JSON.parse(without.calls[1].body).post_info, false, 'TikTok picks its own cover');
});

test('tiktok: an account another brand already has is refused before upload', async () => {
  const fetch = fakeFetch([['creator_info/query', 200, { data: { privacy_level_options: ['SELF_ONLY'], creator_username: 'banglatech' }, error: { code: 'ok' } }]]);
  const setAccount = async () => {
    throw Object.assign(new Error('Already connected to brand "A"'), { conflict: true, status: 409 });
  };
  const err = await getPublisher('tiktok')
    .publish(ctx({ TIKTOK_ACCESS_TOKEN: TOKEN }, fetch, { setAccount }))
    .catch((e) => e);
  assert.match(err.message, /Already connected to brand "A"/);
  assert.equal(err.config, true, 'a setup problem: no attempt used');
  assert.equal(fetch.calls.length, 1, 'nothing uploaded');
});

test('tiktok: a privacy level the account does not offer is refused before upload', async () => {
  const fetch = fakeFetch([['creator_info/query', 200, { data: { privacy_level_options: ['SELF_ONLY'] }, error: { code: 'ok' } }]]);
  const c = ctx({ TIKTOK_ACCESS_TOKEN: TOKEN, TIKTOK_PRIVACY: 'PUBLIC_TO_EVERYONE' }, fetch);
  await assert.rejects(getPublisher('tiktok').publish(c), /TikTok.*PUBLIC_TO_EVERYONE/);
  assert.equal(fetch.calls.length, 1);
});

test('instagram: resumable container, binary upload, wait for FINISHED, publish, permalink', async () => {
  const fetch = fakeFetch([
    [/\/v27\.0\/1784\/media\?/, 200, { id: 'c_9', uri: 'https://rupload.facebook.com/ig-api-upload/v27.0/c_9' }],
    ['rupload.facebook.com/ig-api-upload', 200, { success: true }],
    [/\/c_9\?fields=status_code/, 200, { status_code: 'IN_PROGRESS' }],
    [/\/c_9\?fields=status_code/, 200, { status_code: 'FINISHED' }],
    ['/1784/media_publish', 200, { id: 'm_5' }],
    [/\/m_5\?fields=permalink/, 200, { permalink: 'https://www.instagram.com/reel/abc/' }],
  ]);
  const c = ctx({ INSTAGRAM_USER_ID: '1784', FACEBOOK_PAGE_TOKEN: TOKEN, META_GRAPH_VERSION: 'v27.0' }, fetch);
  const res = await getPublisher('instagram').publish(c);
  const [create, upload] = fetch.calls;
  assert.match(create.url, /media_type=REELS/);
  assert.match(create.url, /upload_type=resumable/);
  assert.equal(upload.headers.Authorization, `OAuth ${TOKEN}`);
  assert.equal(upload.headers.offset, '0');
  assert.equal(upload.headers.file_size, '1000');
  assert.deepEqual(c.ids, ['c_9']);
  assert.equal(res.url, 'https://www.instagram.com/reel/abc/');
  assert.equal(res.state, 'published');
});

test('facebook: start, upload, finish as PUBLISHED, status', async () => {
  const fetch = fakeFetch([
    [/\/v27\.0\/55\/video_reels$/, 200, { video_id: 'fv_1', upload_url: 'https://rupload.facebook.com/video-upload/v27.0/fv_1' }],
    ['rupload.facebook.com/video-upload', 200, { success: true }],
    [/\/v27\.0\/55\/video_reels$/, 200, { success: true }],
    [/\/fv_1\?fields=status/, 200, { status: { video_status: 'ready', publishing_phase: { publish_status: 'published' } } }],
  ]);
  const c = ctx({ FACEBOOK_PAGE_ID: '55', FACEBOOK_PAGE_TOKEN: TOKEN, META_GRAPH_VERSION: 'v27.0' }, fetch);
  const res = await getPublisher('facebook').publish(c);
  const [start, upload, finish] = fetch.calls;
  assert.equal(JSON.parse(start.body).upload_phase, 'start');
  assert.equal(upload.headers['Content-Type'], 'application/octet-stream');
  const fin = JSON.parse(finish.body);
  assert.equal(fin.upload_phase, 'finish');
  assert.equal(fin.video_state, 'PUBLISHED');
  assert.equal(fin.video_id, 'fv_1');
  assert.equal(fin.description, 'Caption #ai\n\n@followers', 'followers are mentioned by default');
  assert.equal(res.url, 'https://www.facebook.com/reel/fv_1');
  assert.equal(res.state, 'published');
});

test('facebook: a video over 90 s goes up as a Page video in the chunks Facebook asks for, then waits for processing', async () => {
  const fetch = fakeFetch([
    [/graph-video\.facebook\.com\/v27\.0\/55\/videos$/, 200, { video_id: 'pv_1', upload_session_id: 's_1', start_offset: '0', end_offset: '4' }],
    [/graph-video\.facebook\.com\/v27\.0\/55\/videos$/, 200, { start_offset: '4', end_offset: '7' }],
    [/graph-video\.facebook\.com\/v27\.0\/55\/videos$/, 200, { start_offset: '7', end_offset: '7' }],
    [/graph-video\.facebook\.com\/v27\.0\/55\/videos$/, 200, { success: true }],
    [/\/pv_1\?fields=status/, 200, { status: { video_status: 'processing' } }],
    [/\/pv_1\?fields=status/, 200, { status: { video_status: 'ready' } }],
  ]);
  const c = ctx({ FACEBOOK_PAGE_ID: '55', FACEBOOK_PAGE_TOKEN: TOKEN, META_GRAPH_VERSION: 'v27.0' }, fetch, { media: { durationSec: 112, bytes: 7 } });
  const res = await getPublisher('facebook').publish(c);
  const phases = fetch.calls.slice(0, 4).map((call) => Object.fromEntries([...call.body.entries()]));
  assert.equal(phases[0].upload_phase, 'start');
  assert.equal(phases[0].file_size, String(fs.statSync(file).size));
  assert.equal(phases[1].upload_phase, 'transfer');
  assert.equal(phases[1].start_offset, '0');
  assert.equal(phases[1].video_file_chunk.size, 4, 'the first chunk is what Facebook asked for');
  assert.equal(phases[2].start_offset, '4');
  assert.equal(phases[2].video_file_chunk.size, 3);
  assert.equal(phases[3].upload_phase, 'finish');
  assert.equal(phases[3].description, 'Caption #ai\n\n@followers');
  assert.deepEqual(c.ids, ['pv_1'], 'the id is recorded once finish went through');
  assert.equal(res.url, 'https://www.facebook.com/55/videos/pv_1');
  assert.equal(res.state, 'published');
  assert.equal(fetch.calls.some((x) => x.url.includes('video_reels')), false, 'no Reel call');
});

test('facebook: findExisting counts a Page video (no publishing phase) that is ready or processing as posted', async () => {
  const status = (st) => fakeFetch([[/fields=status/, 200, { status: st }]]);
  const s = { FACEBOOK_PAGE_ID: '55', FACEBOOK_PAGE_TOKEN: TOKEN };
  const find = (st) => getPublisher('facebook').findExisting(ctx(s, status(st), { record: { remoteId: 'pv_2' } }));
  assert.deepEqual(await find({ video_status: 'ready' }), { remoteId: 'pv_2', url: 'https://www.facebook.com/55/videos/pv_2', state: 'published' });
  assert.equal((await find({ video_status: 'processing' })).state, 'processing');
  assert.equal(await find({ video_status: 'error' }), null);
});

test('facebook: @followers is left out when the brand turns it off, and never doubled', async () => {
  const routes = () => [
    [/\/v27\.0\/55\/video_reels$/, 200, { video_id: 'fv_3', upload_url: 'https://rupload.facebook.com/video-upload/v27.0/fv_3' }],
    ['rupload.facebook.com/video-upload', 200, { success: true }],
    [/\/v27\.0\/55\/video_reels$/, 200, { success: true }],
    [/\/fv_3\?fields=status/, 200, { status: { video_status: 'ready', publishing_phase: { publish_status: 'published' } } }],
  ];
  const s = { FACEBOOK_PAGE_ID: '55', FACEBOOK_PAGE_TOKEN: TOKEN, META_GRAPH_VERSION: 'v27.0' };
  const off = fakeFetch(routes());
  await getPublisher('facebook').publish(ctx({ ...s, FACEBOOK_TAG_FOLLOWERS: false }, off));
  assert.equal(JSON.parse(off.calls[2].body).description, 'Caption #ai');
  const already = fakeFetch(routes());
  await getPublisher('facebook').publish(ctx(s, already, { caption: 'Hi @Followers friends' }));
  assert.equal(JSON.parse(already.calls[2].body).description, 'Hi @Followers friends');
  const empty = fakeFetch(routes());
  await getPublisher('facebook').publish(ctx(s, empty, { caption: '' }));
  assert.equal(JSON.parse(empty.calls[2].body).description, '@followers');
});

const thumbFile = path.join(path.dirname(file), 't.jpg');
fs.writeFileSync(thumbFile, Buffer.alloc(500, 1));
const withThumb = { ...video, files: { ...video.files, thumb: thumbFile } };
const FB = { FACEBOOK_PAGE_ID: '55', FACEBOOK_PAGE_TOKEN: TOKEN, META_GRAPH_VERSION: 'v27.0' };
const reelRoutes = (id) => [
  [/\/v27\.0\/55\/video_reels$/, 200, { video_id: id, upload_url: 'https://rupload.facebook.com/video-upload/v27.0/' + id }],
  ['rupload.facebook.com/video-upload', 200, { success: true }],
  [/\/v27\.0\/55\/video_reels$/, 200, { success: true }],
  [`/${id}?fields=status`, 200, { status: { video_status: 'ready', publishing_phase: { publish_status: 'published' } } }],
];

test('facebook: the designed thumbnail is sent as the preferred cover once the post is up', async () => {
  const fetch = fakeFetch([...reelRoutes('fv_9'), [/\/v27\.0\/fv_9\/thumbnails$/, 200, { success: true }]]);
  const logs = [];
  const res = await getPublisher('facebook').publish(ctx(FB, fetch, { video: withThumb, log: (l) => logs.push(l) }));
  const last = fetch.calls[fetch.calls.length - 1];
  assert.match(last.url, /\/fv_9\/thumbnails$/);
  const form = Object.fromEntries([...last.body.entries()]);
  assert.equal(form.is_preferred, 'true');
  assert.equal(form.source.size, 500, 'the thumbnail file itself is uploaded');
  assert.ok(logs.includes('Facebook: thumbnail set'));
  assert.equal(res.state, 'published');
});

test('facebook: a refused thumbnail is logged, tried twice and never fails the post', async () => {
  const bad = [/\/fv_8\/thumbnails$/, 400, { error: { message: 'Permission denied', code: 200 } }];
  const fetch = fakeFetch([...reelRoutes('fv_8'), bad, bad]);
  const logs = [];
  const res = await getPublisher('facebook').publish(ctx(FB, fetch, { video: withThumb, log: (l) => logs.push(l) }));
  assert.equal(res.state, 'published');
  assert.equal(fetch.calls.filter((c) => c.url.endsWith('/thumbnails')).length, 2);
  assert.ok(logs.some((l) => /thumbnail NOT set: .*Permission denied/.test(l)));
  assert.equal(logs.some((l) => l.includes(TOKEN)), false, 'the token is never logged');
});

test('youtube: a thumbnail not yet known is retried; a refusal says why and never fails the upload', async (t) => {
  const google = fakeGoogle(t);
  const notes = [];
  const auth = { credentials: { refresh_token: 'x' } };
  // First call: 404 (video still processing), then accepted.
  let calls = 0;
  const real = google.made;
  const yt = require('googleapis').google;
  const make = yt.youtube;
  yt.youtube = (o) => {
    const api = make(o);
    api.thumbnails.set = async () => {
      calls++;
      if (calls === 1) throw Object.assign(new Error('Not found'), { code: 404 });
      return {};
    };
    return api;
  };
  t.after(() => { yt.youtube = make; });
  const url = await uploadVideo({ videoFile: file, thumbFile, title: 'T', description: 'd', tags: [], auth, note: (l) => notes.push(l), thumbRetryMs: [0, 0] });
  assert.equal(url, 'https://youtu.be/yt_new');
  assert.equal(calls, 2);
  assert.ok(notes.includes('Thumbnail set on YouTube'));
  assert.ok(real);

  // A channel that is not verified: one try, a plain reason, the URL is still returned.
  calls = 0;
  yt.youtube = (o) => {
    const api = make(o);
    api.thumbnails.set = async () => { calls++; throw Object.assign(new Error('The authenticated user cannot upload custom video thumbnails'), { code: 403 }); };
    return api;
  };
  notes.length = 0;
  const url2 = await uploadVideo({ videoFile: file, thumbFile, title: 'T', description: 'd', tags: [], auth, note: (l) => notes.push(l), thumbRetryMs: [0, 0] });
  assert.equal(url2, 'https://youtu.be/yt_new');
  assert.equal(calls, 1, 'a 403 is not retried');
  assert.ok(notes.some((l) => /Thumbnail NOT set: .*youtube\.com\/verify/.test(l)));
});

test('youtube: a Short waits until YouTube has processed it before the thumbnail; a long video does not wait', async (t) => {
  const google = fakeGoogle(t);
  assert.ok(google);
  const auth = { credentials: { refresh_token: 'x' } };
  const yt = require('googleapis').google;
  const make = yt.youtube;
  t.after(() => { yt.youtube = make; });
  const run = async (statuses, opts) => {
    const events = [];
    let polls = 0;
    yt.youtube = (o) => {
      const api = make(o);
      api.videos.list = async () => {
        events.push('poll');
        const status = statuses[Math.min(polls++, statuses.length - 1)];
        if (status instanceof Error) throw status;
        return { data: { items: [{ processingDetails: { processingStatus: status } }] } };
      };
      api.thumbnails.set = async () => { events.push('thumbnail'); return {}; };
      return api;
    };
    const notes = [];
    await uploadVideo({ videoFile: file, thumbFile, title: 'T', description: 'd', tags: [], auth, note: (l) => notes.push(l), processPollMs: 0, thumbRetryMs: [0], ...opts });
    return { events, notes };
  };

  const short = await run(['processing', 'processing', 'succeeded'], { isShort: true });
  assert.deepEqual(short.events, ['poll', 'poll', 'poll', 'thumbnail'], 'the thumbnail comes after "succeeded"');
  assert.ok(short.notes.includes('YouTube finished processing the Short'));
  assert.ok(short.notes.includes('Thumbnail set on YouTube'));

  const long = await run(['processing'], { isShort: false });
  assert.deepEqual(long.events, ['thumbnail'], 'a long video is not waited for');

  const never = await run(['processing'], { isShort: true, processWaitMs: 5 });
  assert.equal(never.events.at(-1), 'thumbnail', 'still processing at the limit: set anyway');
  assert.ok(never.notes.some((l) => /still processing/.test(l)));

  const denied = await run([Object.assign(new Error('insufficientPermissions'), { code: 403 })], { isShort: true });
  assert.deepEqual(denied.events, ['poll', 'thumbnail'], 'a check that cannot be made never blocks the thumbnail');
  assert.ok(denied.notes.some((l) => /Could not check/.test(l)));

  const failed = await run(['failed'], { isShort: true });
  assert.deepEqual(failed.events, ['poll', 'thumbnail']);
});

test('an API error names the platform and the API message, never the token', async () => {
  const fetch = fakeFetch([[/video_reels/, 400, { error: { message: 'Invalid OAuth access token', code: 190 } }]]);
  const err = await getPublisher('facebook')
    .publish(ctx({ FACEBOOK_PAGE_ID: '55', FACEBOOK_PAGE_TOKEN: TOKEN }, fetch))
    .catch((e) => e);
  assert.match(err.message, /Facebook/);
  assert.match(err.message, /Invalid OAuth access token/);
  assert.ok(!err.message.includes(TOKEN));
});

test('youtube: findExisting matches the "#Shorts" title in the uploads playlist', async () => {
  const youtube = {
    channels: { list: async () => ({ data: { items: [{ contentDetails: { relatedPlaylists: { uploads: 'UU1' } } }] } }) },
    playlistItems: {
      list: async ({ playlistId }) => {
        assert.equal(playlistId, 'UU1');
        return {
          data: {
            items: [
              { snippet: { title: 'other', resourceId: { videoId: 'x' } } },
              { snippet: { title: 'AI কি চাকরি নেবে? #Shorts', resourceId: { videoId: 'abc123' } } },
            ],
          },
        };
      },
    },
  };
  const c = ctx({ VIDEO_FORMAT: 'shorts' }, null, { youtube });
  assert.deepEqual(await getPublisher('youtube').findExisting(c), { remoteId: 'abc123', url: 'https://youtu.be/abc123' });
  assert.equal(await getPublisher('youtube').findExisting({ ...c, video: { ...video, title: 'nope' } }), null);
});

test('F3: tiktok counts a post as existing only when it completed or all bytes arrived', async () => {
  const status = (data) => fakeFetch([['status/fetch', 200, { data, error: { code: 'ok' } }]]);
  const find = (data) =>
    getPublisher('tiktok').findExisting(ctx({ TIKTOK_ACCESS_TOKEN: TOKEN }, status(data), { record: { remoteId: 'pub_9' } }));
  assert.equal(await find({ status: 'PROCESSING_UPLOAD', uploaded_bytes: 300 }), null, 'half-uploaded post never finished');
  assert.deepEqual(await find({ status: 'PROCESSING_UPLOAD', uploaded_bytes: 1000 }), { remoteId: 'pub_9', url: null, state: 'processing' });
  assert.equal((await find({ status: 'PUBLISH_COMPLETE' })).state, 'published');
  assert.equal(await find({ status: 'FAILED' }), null);
});

test('F4: facebook treats a reel whose finish was sent as existing', async () => {
  const status = (st) => fakeFetch([[/fields=status/, 200, { status: st }]]);
  const s = { FACEBOOK_PAGE_ID: '55', FACEBOOK_PAGE_TOKEN: TOKEN };
  const find = (st) => getPublisher('facebook').findExisting(ctx(s, status(st), { record: { remoteId: 'fv_2' } }));
  assert.equal((await find({ video_status: 'processing', publishing_phase: { status: 'in_progress' } })).state, 'processing');
  assert.equal((await find({ video_status: 'ready', publishing_phase: { status: 'complete', publish_status: 'published' } })).state, 'published');
  assert.equal(await find({ video_status: 'upload_complete', publishing_phase: { status: 'not_started' } }), null);
  assert.equal(await find({ video_status: 'error', publishing_phase: { status: 'in_progress' } }), null);
  assert.equal(await find({ video_status: 'ready', publishing_phase: { status: 'error' } }), null, 'publishing failed: it will never appear');
});

/* ---------- code review fixes ---------- */

test('R2: tiktok renews an expired access token with the refresh token, saves it and carries on', async () => {
  const fetch = fakeFetch([
    ['creator_info/query', 401, { error: { code: 'access_token_invalid', message: 'The access token is invalid or not found in the request.' } }],
    ['oauth/token', 200, { access_token: 'tok_NEW', refresh_token: 'ref_NEW', expires_in: 86400, token_type: 'Bearer' }],
    ['creator_info/query', 200, { data: { privacy_level_options: ['SELF_ONLY'], creator_username: 'banglatech' }, error: { code: 'ok' } }],
  ]);
  const saved = [];
  const c = ctx(
    { TIKTOK_ACCESS_TOKEN: TOKEN, TIKTOK_REFRESH_TOKEN: 'ref_OLD', TIKTOK_CLIENT_KEY: 'key_1', TIKTOK_CLIENT_SECRET: 'sec_1' },
    fetch,
    { saveSettings: async (patch) => saved.push(patch) }
  );
  const res = await getPublisher('tiktok').test(c);
  assert.equal(res.ok, true);
  const [first, renew, second] = fetch.calls;
  assert.equal(first.headers.Authorization, `Bearer ${TOKEN}`);
  assert.match(renew.url, /^https:\/\/open\.tiktokapis\.com\/v2\/oauth\/token\/$/);
  assert.equal(renew.headers['Content-Type'], 'application/x-www-form-urlencoded');
  assert.deepEqual(Object.fromEntries(new URLSearchParams(renew.body)), {
    client_key: 'key_1',
    client_secret: 'sec_1',
    grant_type: 'refresh_token',
    refresh_token: 'ref_OLD',
  });
  assert.equal(second.headers.Authorization, 'Bearer tok_NEW');
  assert.deepEqual(saved, [{ TIKTOK_ACCESS_TOKEN: 'tok_NEW', TIKTOK_REFRESH_TOKEN: 'ref_NEW' }]);
  assert.equal(c.settings.TIKTOK_ACCESS_TOKEN, 'tok_NEW');
  assert.deepEqual(c.accounts, [['tiktok', { username: 'banglatech' }]], 'the test records the account');
});

test('R2: tiktok with only a refresh token gets an access token first; a failed renewal is a setup error', async () => {
  const creds = { TIKTOK_REFRESH_TOKEN: 'ref_OLD', TIKTOK_CLIENT_KEY: 'key_1', TIKTOK_CLIENT_SECRET: 'sec_SECRET' };
  const ok = fakeFetch([
    ['oauth/token', 200, { access_token: 'tok_NEW' }],
    ['status/fetch', 200, { data: { status: 'PUBLISH_COMPLETE' }, error: { code: 'ok' } }],
  ]);
  const found = await getPublisher('tiktok').findExisting(ctx(creds, ok, { record: { remoteId: 'pub_9' } }));
  assert.equal(found.state, 'published');
  assert.equal(ok.calls[1].headers.Authorization, 'Bearer tok_NEW');

  const bad = fakeFetch([['oauth/token', 400, { error: 'invalid_grant', error_description: 'Refresh token sec_SECRET is expired.' }]]);
  const err = await getPublisher('tiktok')
    .test(ctx(creds, bad))
    .catch((e) => e);
  assert.match(err.message, /could not renew the access token/);
  assert.match(err.message, /expired/);
  assert.equal(err.config, true, 'does not count as a publish attempt');
  assert.ok(!err.message.includes('sec_SECRET'));

  const none = await getPublisher('tiktok')
    .test(ctx({}, fakeFetch([])))
    .catch((e) => e);
  assert.match(none.message, /not connected/);
  assert.equal(none.config, true);
});

test('R2: without refresh details a rejected tiktok token is reported as a sign-in error, not retried', async () => {
  const fetch = fakeFetch([['creator_info/query', 401, { error: { code: 'access_token_invalid', message: 'The access token is invalid.' } }]]);
  const err = await getPublisher('tiktok')
    .test(ctx({ TIKTOK_ACCESS_TOKEN: TOKEN }, fetch))
    .catch((e) => e);
  assert.equal(err.auth, true);
  assert.equal(fetch.calls.length, 1);
});

/* ---------- YouTube: the brand's own sign-in and channel ---------- */

test("YouTube refuses to upload to a channel that is not the brand's own", async (t) => {
  const google = fakeGoogle(t); // an upload through any other client would land here
  const own = [];
  const youtube = fakeYoutubeApi({ id: 'UC2', name: 'Two' }, own);
  const c = ctx(SIGNED_IN, null, { youtube, brand: { id: 'b_1', name: 'A', accounts: { youtube: { id: 'UC1', name: 'One' } } } });
  const err = await getPublisher('youtube')
    .publish(c)
    .catch((e) => e);
  assert.match(String(err && err.message), /Reconnect YouTube for this brand/);
  assert.equal(err.message, 'Signed in to "Two", but this brand\'s channel is "One". Reconnect YouTube for this brand.');
  assert.equal(err.config, true, 'a setup problem: no attempt used');
  assert.deepEqual(own, [], 'videos.insert is never called');
  assert.deepEqual(google.inserts, []);
  assert.deepEqual(c.accounts, [], 'the recorded channel is kept');
});

test('YouTube records the channel on the first upload and refuses one that another brand already has', async (t) => {
  const r = await freshRedis();
  await settings.saveSettings(r, { YOUTUBE_CLIENT_SECRET: CLIENT });
  const a = await seedBrand(r, { name: 'A', settings: { YOUTUBE_TOKEN: { refresh_token: 'rt-a' } } });
  const b = await seedBrand(r, {
    name: 'B',
    settings: { YOUTUBE_TOKEN: { refresh_token: 'rt-b' }, PRIVACY_STATUS: 'unlisted', YT_CATEGORY_ID: '27', SYNTHETIC_MEDIA: false, VIDEO_FORMAT: 'shorts' },
  });
  const c = await seedBrand(r, { name: 'C', settings: { YOUTUBE_TOKEN: { refresh_token: 'rt-c' } } });
  await brands.setAccount(r, a.id, 'youtube', { id: 'UC1', name: 'One' });
  // The worker is making A's video: the shared config holds A's sign-in and A's channel settings.
  applyCfg(t, { youtubeToken: { refresh_token: 'rt-a' }, youtubeClientSecret: CLIENT, privacy: 'public', categoryId: '28', syntheticMedia: true, format: 'landscape' });
  // C signed in to A's channel by mistake (the wrong pick in Google's channel chooser).
  const google = fakeGoogle(t, { 'rt-a': { id: 'UC1', name: 'One' }, 'rt-b': { id: 'UC2', name: 'Two' }, 'rt-c': { id: 'UC1', name: 'One' } });
  const publishFor = async (brand) => getPublisher('youtube').publish(ctx({}, null, await brandContext(r, await brands.getBrand(r, brand.id))));

  const res = await publishFor(b);
  assert.equal(res.url, 'https://youtu.be/yt_new');
  assert.equal(res.privacy, 'unlisted');
  assert.equal(res.channelId, 'UC2', 'the channel it was uploaded to');
  assert.deepEqual((await brands.getBrand(r, b.id)).accounts.youtube, { id: 'UC2', name: 'Two' });
  assert.ok(google.made.length > 0);
  assert.ok(google.made.every((auth) => auth.credentials.refresh_token === 'rt-b'), "only B's sign-in is used");
  assert.equal(google.inserts.length, 1);
  const [body] = google.inserts;
  assert.equal(body.snippet.title, `${video.title} #Shorts`);
  assert.equal(body.snippet.categoryId, '27');
  assert.equal(body.status.privacyStatus, 'unlisted');
  assert.equal(body.status.containsSyntheticMedia, false);

  const err = await publishFor(c).catch((e) => e);
  assert.match(String(err && err.message), /Already connected to brand "A"/);
  assert.equal(err.config, true);
  assert.equal(google.inserts.length, 1, 'nothing uploaded for C');
  assert.equal((await brands.getBrand(r, c.id)).accounts.youtube, undefined);
});

test('YouTube: a sign-in without a readable channel uploads nothing and uses no attempt', async (t) => {
  const google = fakeGoogle(t);
  const noScope = fakeYoutubeApi(null);
  noScope.channels.list = async () => {
    throw Object.assign(new Error('Request had insufficient authentication scopes.'), { code: 403, status: 403 });
  };
  for (const [youtube, why] of [
    [noScope, /insufficient authentication scopes.*Reconnect YouTube for this brand/],
    [fakeYoutubeApi(null), /no YouTube channel.*Reconnect YouTube for this brand/],
  ]) {
    const err = await getPublisher('youtube')
      .publish(ctx(SIGNED_IN, null, { youtube }))
      .catch((e) => e);
    assert.match(String(err && err.message), why);
    assert.equal(err.config, true);
    assert.deepEqual(youtube.inserts, []);
  }
  assert.deepEqual(google.inserts, []);
});

test('authFor builds its client only from the settings it is given', (t) => {
  applyCfg(t, { youtubeToken: { refresh_token: 'shared' }, youtubeClientSecret: { installed: { client_id: 'other', client_secret: 'x' } } });
  const token = { refresh_token: 'rt-b', access_token: 'at-b' };
  const saved = [];
  const auth = authFor({ YOUTUBE_CLIENT_SECRET: CLIENT, YOUTUBE_TOKEN: token }, (merged) => saved.push(merged));
  assert.deepEqual(auth.credentials, token);
  assert.equal(auth._clientId, 'cid');
  auth.emit('tokens', { access_token: 'at-new' });
  assert.deepEqual(saved, [{ refresh_token: 'rt-b', access_token: 'at-new' }]);

  // Not signed in, or signed in without the shared Google client: a setup problem, never another login.
  for (const s of [{ YOUTUBE_CLIENT_SECRET: CLIENT, YOUTUBE_TOKEN: null }, { YOUTUBE_CLIENT_SECRET: null, YOUTUBE_TOKEN: token }]) {
    assert.throws(
      () => authFor(s, () => {}),
      (e) => e.config === true && /YouTube/.test(e.message)
    );
  }
});

test('uploadVideo uses the category, AI flag and Shorts title it is given', async (t) => {
  applyCfg(t, { categoryId: '28', syntheticMedia: true, format: 'landscape', privacy: 'public', language: 'English', playlist: '', notifySubscribers: true });
  const google = fakeGoogle(t);
  const auth = { credentials: { refresh_token: 'given' } };
  const url = await uploadVideo({ videoFile: file, title: 'Title', description: 'd', tags: ['x'], privacy: 'unlisted', auth, categoryId: '27', syntheticMedia: false, isShort: true, language: 'Bangla' });
  assert.equal(url, 'https://youtu.be/yt_new');
  assert.ok(google.made[0] === auth, 'the client is made with the auth it is given'); // never print an auth object: it may hold a real token
  const [body] = google.inserts;
  assert.equal(body.snippet.title, 'Title #Shorts');
  assert.equal(body.snippet.categoryId, '27');
  assert.equal(body.status.privacyStatus, 'unlisted');
  assert.equal(body.status.containsSyntheticMedia, false);
  assert.equal(body.status.license, 'youtube');
  assert.equal(body.status.embeddable, true);
  assert.equal(body.status.publicStatsViewable, true);
  assert.equal(body.snippet.defaultLanguage, 'bn', 'the brand language names the title/description language');
  assert.equal(body.snippet.defaultAudioLanguage, 'bn');
  assert.equal(body.params.notifySubscribers, false, 'an unlisted upload never notifies');

  // The CLI passes none of them: they come from cfg (.env), as before.
  await uploadVideo({ videoFile: file, title: 'Title', description: 'd', tags: [], auth });
  const cli = google.inserts[1];
  assert.equal(cli.snippet.title, 'Title');
  assert.equal(cli.snippet.categoryId, '28');
  assert.equal(cli.status.privacyStatus, 'public');
  assert.equal(cli.status.containsSyntheticMedia, true);
  assert.equal(cli.snippet.defaultLanguage, 'en', 'cfg.language (English) by default');
  assert.equal(cli.params.notifySubscribers, true, 'a public upload notifies (YT_NOTIFY_SUBSCRIBERS default)');
  assert.deepEqual(google.added(), [], 'no playlist set: none touched');
});

test('uploadVideo: "<" and ">" (math questions) become full-width signs; YouTube refuses the plain ones', async (t) => {
  applyCfg(t, { privacy: 'private', language: 'Bangla', playlist: '', notifySubscribers: false });
  const google = fakeGoogle(t);
  const auth = { credentials: { refresh_token: 'given' } };
  const title = '৪৩তম বিসিএস গণিত 5x - x² - 6 > 0 অসমতা শর্টকাট';
  await uploadVideo({ videoFile: file, title, description: 'x < 2 অথবা x > 3', tags: ['a<b', '<>', 'ok'], auth, isShort: true, footer: 'নোট <১>' });
  const [body] = google.inserts;
  assert.equal(body.snippet.title, '৪৩তম বিসিএস গণিত 5x - x² - 6 ＞ 0 অসমতা শর্টকাট #Shorts');
  assert.equal(body.snippet.description, 'x ＜ 2 অথবা x ＞ 3\n\n#Shorts\n\nনোট ＜১＞');
  assert.deepEqual(body.snippet.tags, ['a＜b', '＜＞', 'ok']);
  for (const text of [body.snippet.title, body.snippet.description, ...body.snippet.tags]) assert.doesNotMatch(text, /[<>]/);
});

test('youtubeTitle: crash recovery looks for the same cleaned title; 100 characters without splitting an emoji', () => {
  const { youtubeTitle } = require('../src/upload');
  assert.equal(youtubeTitle('a > b', true), 'a ＞ b #Shorts');
  assert.equal(youtubeTitle('a > b #shorts', true), 'a ＞ b #shorts');
  assert.equal(youtubeTitle('a < b', false), 'a ＜ b');
  const long = `${'ক'.repeat(99)}😀😀`;
  assert.equal(Array.from(youtubeTitle(long, false)).length, 100);
  assert.ok(youtubeTitle(long, false).endsWith('😀'), 'the emoji is whole, not half a surrogate pair');
});

test('uploadVideo adds the video to the named playlist, making it once, and a sign-in without playlist access only logs', async (t) => {
  applyCfg(t, { privacy: 'public', notifySubscribers: false, language: 'English' });
  const google = fakeGoogle(t);
  const auth = { credentials: { refresh_token: 'given' } };
  await uploadVideo({ videoFile: file, title: 'One', description: 'd', tags: [], auth, playlist: 'Math Tips' });
  assert.deepEqual(google.playlists, [{ id: 'PL_1', title: 'Math Tips' }], 'made public, once');
  assert.deepEqual(google.added(), [{ playlistId: 'PL_1', videoId: 'yt_new' }]);
  assert.equal(google.inserts[0].params.notifySubscribers, false, 'YT_NOTIFY_SUBSCRIBERS off: a public upload stays quiet');
  await uploadVideo({ videoFile: file, title: 'Two', description: 'd', tags: [], auth, playlist: 'math tips ' });
  assert.equal(google.playlists.length, 1, 'found by title, whatever the case and spaces');
  assert.equal(google.added().length, 2);

  // An old token (upload + readonly only): the playlist step fails with 403 and the upload still counts.
  const { languageCode, addToPlaylist } = require('../src/upload');
  const denied = { playlists: { list: async () => { throw Object.assign(new Error('Request had insufficient authentication scopes.'), { code: 403 }); } } };
  await assert.rejects(addToPlaylist(denied, 'yt_new', 'X'), /insufficient/);
  const real = google_youtube_denied(t, denied);
  const url = await uploadVideo({ videoFile: file, title: 'Three', description: 'd', tags: [], auth: { credentials: { refresh_token: 'old' } }, playlist: 'Math Tips' });
  assert.equal(url, 'https://youtu.be/yt_new');
  real();
  assert.equal(languageCode('Bangla'), 'bn');
  assert.equal(languageCode('Bengali (Bangladesh)'), 'bn');
  assert.equal(languageCode('Hindi'), 'hi');
  assert.equal(languageCode('English'), 'en');
  assert.equal(languageCode('Klingon'), 'en');
  assert.equal(languageCode(''), 'en');
});

/** google.youtube that uploads fine but has no playlist access: returns a restore function. */
function google_youtube_denied(t, denied) {
  const { google } = require('googleapis');
  const prev = google.youtube;
  google.youtube = () => ({ ...fakeYoutubeApi({ id: 'UC', name: 'c' }), playlists: denied.playlists });
  return () => {
    google.youtube = prev;
  };
}

test('uploadVideo with publishAt uploads private and lets YouTube make it public then, notifying subscribers', async (t) => {
  applyCfg(t, { privacy: 'public', language: 'English', playlist: '', notifySubscribers: true });
  const google = fakeGoogle(t);
  const auth = { credentials: { refresh_token: 'given' } };
  await uploadVideo({ videoFile: file, title: 'Later', description: 'd', tags: [], auth, privacy: 'public', publishAt: '2026-11-16T14:00:00.000Z' });
  const [body] = google.inserts;
  assert.equal(body.status.privacyStatus, 'private', 'YouTube only takes publishAt on a private video');
  assert.equal(body.status.publishAt, '2026-11-16T14:00:00.000Z');
  assert.equal(body.params.notifySubscribers, true, 'it goes public, so subscribers hear about it');

  await uploadVideo({ videoFile: file, title: 'Now', description: 'd', tags: [], auth, privacy: 'public' });
  assert.equal(google.inserts[1].status.publishAt, undefined);
});

test('http: a TikTok error that is only a guidelines link gets its code and a plain fix', async () => {
  const { request } = require('../server/publishers/http');
  const reply = (status, body) => ({ ctx: { fetch: async () => new Response(JSON.stringify(body), { status }) } });
  const guidelines = 'Please review our integration guidelines at https://developers.tiktok.com/doc/content-sharing-guidelines/';
  const unaudited = reply(403, { error: { code: 'unaudited_client_can_only_post_to_private_accounts', message: guidelines } });
  await assert.rejects(request(unaudited.ctx, 'tiktok', 'https://x'), (e) => {
    assert.match(e.message, /^TikTok: TikTok has not approved \(audited\) this app yet.*SELF_ONLY/);
    assert.match(e.message, /\[unaudited_client_can_only_post_to_private_accounts\] \(HTTP 403\)$/);
    return true;
  });
  const other = reply(400, { error: { code: 'invalid_params', message: 'bad title' } });
  await assert.rejects(request(other.ctx, 'tiktok', 'https://x'), { message: 'TikTok: bad title [invalid_params] (HTTP 400)' });
});
