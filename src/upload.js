const fs = require('fs');
const { google } = require('googleapis');
const cfg = require('./config');
const { getAuthorizedClient } = require('./auth');
const { log } = require('./util');

/** YouTube's language code (BCP-47) for a LANGUAGE setting such as "Bangla" or "English"; unknown names give 'en'. */
const LANGUAGE_CODES = [
  [/bangla|bengali|\bbn\b/i, 'bn'], [/hindi|\bhi\b/i, 'hi'], [/urdu|\bur\b/i, 'ur'], [/arabic|\bar\b/i, 'ar'],
  [/spanish|español|\bes\b/i, 'es'], [/french|français|\bfr\b/i, 'fr'], [/german|deutsch|\bde\b/i, 'de'],
  [/portuguese|português|\bpt\b/i, 'pt'], [/indonesian|\bid\b/i, 'id'], [/malay|\bms\b/i, 'ms'], [/tamil|\bta\b/i, 'ta'],
  [/telugu|\bte\b/i, 'te'], [/turkish|türkçe|\btr\b/i, 'tr'], [/russian|\bru\b/i, 'ru'], [/japanese|\bja\b/i, 'ja'],
  [/korean|\bko\b/i, 'ko'], [/chinese|mandarin|\bzh\b/i, 'zh'], [/vietnamese|\bvi\b/i, 'vi'], [/english|\ben\b/i, 'en'],
];
const languageCode = (language) => {
  const hit = LANGUAGE_CODES.find(([re]) => re.test(String(language || '')));
  return hit ? hit[1] : 'en';
};

/**
 * Put an uploaded video into the channel's playlist with this title (made, public, when the channel has none).
 * Never fails the upload: a sign-in without playlist access (tokens from before the 'youtube' scope) is logged.
 */
async function addToPlaylist(youtube, videoId, title) {
  const want = String(title || '').trim();
  if (!want) return null;
  const mine = await youtube.playlists.list({ part: ['snippet'], mine: true, maxResults: 50 });
  let playlist = (mine.data.items || []).find((p) => p.snippet && p.snippet.title.trim().toLowerCase() === want.toLowerCase());
  if (!playlist) {
    const made = await youtube.playlists.insert({ part: ['snippet', 'status'], requestBody: { snippet: { title: want }, status: { privacyStatus: 'public' } } });
    playlist = made.data;
    log(`Playlist made: ${want}`);
  }
  await youtube.playlistItems.insert({
    part: ['snippet'],
    requestBody: { snippet: { playlistId: playlist.id, resourceId: { kind: 'youtube#video', videoId } } },
  });
  return playlist.id;
}

const { titleWithHashtags, youtubeDescription, youtubeTags } = require('./seo');

/**
 * YouTube refuses a title, description or tag holding "<" or ">" ("invalid or empty video title"), which math
 * questions often do ("x² - 6 > 0"). They become the full-width signs, which read the same.
 */
const ytSafe = (text) => String(text ?? '').replace(/</g, '＜').replace(/>/g, '＞');

/** At most n characters, never cutting an emoji or other two-part character in half. */
const clip = (text, n) => Array.from(text).slice(0, n).join('');

/** The title YouTube receives: with the video's own first hashtags, or for one without any "#Shorts" on a Short. The worker also uses it to find an upload after a crash. */
const youtubeTitle = (title, isShort = cfg.format === 'shorts', hashtags = []) => {
  const t = ytSafe(title);
  if (hashtags && hashtags.length) return clip(titleWithHashtags(t, hashtags), 100);
  return clip(isShort && !/#shorts/i.test(t) ? `${t} #Shorts` : t, 100);
};

// YouTube takes a custom thumbnail up to 2 MB (JPG/PNG). Right after an upload the video may not be known to the
// thumbnail endpoint yet, so a "not found", a rate limit or a server error is tried again after these waits.
const THUMB_MAX = 2 * 1024 * 1024;
const THUMB_RETRY_MS = [5000, 15000, 30000];

// A Short's custom thumbnail is only applied once YouTube has finished processing the video: Google's reference for
// thumbnails.set says a call made earlier "might not be applied to the Short" even though it answers success. So a Short
// waits for processingDetails.processingStatus = succeeded (a read-only check, 1 quota unit a poll) before the thumbnail.
const PROCESS_WAIT_MS = 5 * 60 * 1000;
const PROCESS_POLL_MS = 6000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Wait until YouTube has processed the video. Never throws; false when it could not be confirmed (the caller carries on). */
async function waitForProcessing(youtube, videoId, note, waitMs, pollMs) {
  const end = Date.now() + waitMs;
  for (;;) {
    try {
      const r = await youtube.videos.list({ part: ['processingDetails'], id: [videoId] });
      const status = r && r.data && r.data.items && r.data.items[0] && r.data.items[0].processingDetails && r.data.items[0].processingDetails.processingStatus;
      if (status === 'succeeded') return true;
      if (status === 'failed' || status === 'terminated') {
        note(`YouTube processing ${status}: the thumbnail is set anyway`);
        return false;
      }
    } catch (e) {
      note(`Could not check YouTube's processing (${e.message}): the thumbnail is set now`);
      return false;
    }
    if (Date.now() + pollMs > end) {
      note(`YouTube was still processing the video after ${Math.round(waitMs / 60000)} min: the thumbnail is set anyway`);
      return false;
    }
    await sleep(pollMs);
  }
}

/** Why a thumbnail was refused, in words that say what to do. */
function thumbReason(e) {
  const status = Number(e.status || e.code);
  const msg = String(e.message || e);
  if (status === 403 || /forbidden|permission|verif/i.test(msg)) {
    return `${msg} (YouTube only allows custom thumbnails on a verified channel: verify the channel at youtube.com/verify; if it is verified, press Reconnect YouTube in Integrations)`;
  }
  if (status === 400) return `${msg} (the image was refused: it must be a JPG or PNG under 2 MB)`;
  return msg;
}

/** Set the video's thumbnail; never throws. Returns true when YouTube accepted it. */
async function setThumbnail(youtube, videoId, thumbFile, note, retryMs) {
  if (!fs.existsSync(thumbFile)) {
    note(`Thumbnail skipped: the file ${thumbFile} is missing`);
    return false;
  }
  const size = fs.statSync(thumbFile).size;
  if (size > THUMB_MAX) {
    note(`Thumbnail skipped: ${Math.round(size / 1024)} KB is over YouTube's 2 MB limit`);
    return false;
  }
  for (let i = 0; ; i++) {
    try {
      await youtube.thumbnails.set({ videoId, media: { body: fs.createReadStream(thumbFile) } });
      note('Thumbnail set on YouTube');
      return true;
    } catch (e) {
      const status = Number(e.status || e.code);
      const again = (status === 404 || status === 429 || status >= 500 || !status) && i < retryMs.length;
      if (!again) {
        note(`Thumbnail NOT set: ${thumbReason(e)}`);
        return false;
      }
      await new Promise((r) => setTimeout(r, retryMs[i]));
    }
  }
}

/**
 * Upload a finished video. Returns the watch URL.
 * privacy: overrides PRIVACY_STATUS (a schedule rule can set its own).
 * auth, categoryId, syntheticMedia, isShort, language, playlist, notifySubscribers: the worker passes the video's brand's own;
 * the CLI leaves them to cfg (.env, token.json).
 * hashtags: the script's own (without #): the first ones go in the title; footer: the last words of the description.
 * language: the LANGUAGE setting; it becomes the video's audio language and its title/description language.
 * playlist: a playlist title; the video is added to it (the playlist is made when missing). Needs a sign-in with the
 * 'youtube' scope (Reconnect YouTube in Integrations for tokens from before that); otherwise it is logged and skipped.
 * notifySubscribers: only a public upload notifies; private and unlisted never do.
 * publishAt: an ISO time; the video is uploaded private and YouTube makes it public then (a scheduled release,
 * which notifies like a public upload). privacy is ignored with it.
 * note: a function that gets the upload's notes (thumbnail set or refused, playlist); default: the console log.
 * Note: each upload costs ~1,600 quota units of the default 10,000/day (a playlist adds ~100).
 */
async function uploadVideo({
  videoFile,
  thumbFile,
  title,
  description,
  tags,
  hashtags = [],
  footer = cfg.descriptionFooter,
  privacy = cfg.privacy,
  auth = getAuthorizedClient(),
  categoryId = cfg.categoryId,
  syntheticMedia = cfg.syntheticMedia,
  isShort = cfg.format === 'shorts',
  language = cfg.language,
  playlist = cfg.playlist,
  notifySubscribers = cfg.notifySubscribers,
  publishAt = null,
  note = log, // where upload notes go; the dashboard passes its job log so a failed thumbnail is seen
  thumbRetryMs = THUMB_RETRY_MS,
  processWaitMs = PROCESS_WAIT_MS,
  processPollMs = PROCESS_POLL_MS,
}) {
  const youtube = google.youtube({ version: 'v3', auth });
  if (publishAt) privacy = 'private'; // YouTube only takes publishAt on a private video
  const goesPublic = publishAt ? true : privacy === 'public';

  const res = await youtube.videos.insert(
    {
      part: ['snippet', 'status'],
      notifySubscribers: Boolean(notifySubscribers) && goesPublic,
      requestBody: {
        snippet: {
          title: youtubeTitle(title, isShort, hashtags),
          description: youtubeDescription(ytSafe(description), { isShort, footer: ytSafe(footer) }),
          tags: youtubeTags((tags || []).map(ytSafe)).slice(0, 15),
          categoryId,
          defaultLanguage: languageCode(language), // the title and description's language
          defaultAudioLanguage: languageCode(language), // the spoken language ("Video language" in Studio)
        },
        status: {
          privacyStatus: privacy,
          ...(publishAt ? { publishAt } : {}),
          selfDeclaredMadeForKids: false,
          // YouTube's "altered or synthetic content" disclosure. On by default because AI video clips
          // (Higgsfield) can look real. Set SYNTHETIC_MEDIA=false in .env for videos without them.
          containsSyntheticMedia: syntheticMedia,
          license: 'youtube',
          embeddable: true,
          publicStatsViewable: true,
        },
      },
      media: { body: fs.createReadStream(videoFile) },
    },
    {
      onUploadProgress: (e) => {
        const pct = Math.round((e.bytesRead / fs.statSync(videoFile).size) * 100);
        process.stdout.write(`\rUploading... ${pct}%`);
      },
    }
  );
  process.stdout.write('\n');

  const id = res.data.id;
  log(`Uploaded: https://youtu.be/${id} (${publishAt ? `private, goes public ${publishAt}` : privacy})`);

  // Custom thumbnails need a phone-verified channel; do not fail the run if rejected.
  if (thumbFile) {
    // A Short: only after YouTube has processed it, or the thumbnail may be accepted and then not applied.
    if (isShort && (await waitForProcessing(youtube, id, note, processWaitMs, processPollMs))) note('YouTube finished processing the Short');
    await setThumbnail(youtube, id, thumbFile, note, thumbRetryMs);
  }
  if (playlist) {
    try {
      await addToPlaylist(youtube, id, playlist);
      log(`Added to playlist: ${playlist}`);
    } catch (e) {
      const scope = /insufficient|forbidden|403/i.test(String(e.message || e.code || e.status));
      log(`Playlist skipped: ${e.message}${scope ? ' (this YouTube sign-in cannot edit playlists: Reconnect YouTube in Integrations)' : ''}`);
    }
  }
  return `https://youtu.be/${id}`;
}

module.exports = { waitForProcessing, uploadVideo, youtubeTitle, ytSafe, languageCode, addToPlaylist };
