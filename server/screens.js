// Screenshots for a phone tutorial (src/tutorial.js). The dashboard shrinks each one to a JPEG in the browser and
// sends them one per request (the JSON limit and nginx's body limit stay small), so they wait in a staging folder
// until the video is created; then they move to output/uploads/<videoId>/01.jpg, 02.jpg, ... (in the order given),
// where the worker reads them. Both containers mount ./output. Deleting the video deletes them.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_SCREENS = 12;
const STAGE_HOURS = 24; // staged files nobody used are removed after this long
const ID = /^[a-f0-9]{24}$/;
const TYPES = { 'image/jpeg': { ext: '.jpg', magic: [0xff, 0xd8, 0xff] }, 'image/png': { ext: '.png', magic: [0x89, 0x50, 0x4e, 0x47] } };

const stageDir = (outDir) => path.join(outDir, 'uploads', '_staging');
const videoDir = (outDir, videoId) => path.join(outDir, 'uploads', path.basename(String(videoId)));

const fail = (msg) => Object.assign(new Error(msg), { status: 400 });

/** Remove staged files older than STAGE_HOURS (best effort). */
function sweepStage(outDir, now = Date.now()) {
  const dir = stageDir(outDir);
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    try {
      const file = path.join(dir, f);
      if (now - fs.statSync(file).mtimeMs > STAGE_HOURS * 3600e3) fs.rmSync(file, { force: true });
    } catch {
      // gone already
    }
  }
}

/** Save one screenshot sent as a data URL (JPEG or PNG). Returns its staging id. */
function stageScreen(outDir, dataUrl) {
  const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl || ''));
  if (!m) throw fail('Send the screenshot as a JPEG or PNG data URL');
  const type = TYPES[m[1]];
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length) throw fail('The screenshot is empty');
  if (buf.length > MAX_BYTES) throw fail('The screenshot is too large (3 MB at most)');
  if (!type.magic.every((b, i) => buf[i] === b)) throw fail('The file is not a JPEG or PNG image');
  fs.mkdirSync(stageDir(outDir), { recursive: true });
  sweepStage(outDir);
  const id = crypto.randomBytes(12).toString('hex');
  fs.writeFileSync(path.join(stageDir(outDir), id + type.ext), buf);
  return id;
}

const stagedFile = (outDir, id) => {
  for (const ext of ['.jpg', '.png']) {
    const f = path.join(stageDir(outDir), id + ext);
    if (fs.existsSync(f)) return f;
  }
  return null;
};

/** Check a list of staging ids before the video is created; throws a 400 error when one is unusable. */
function checkScreenIds(outDir, ids) {
  if (!Array.isArray(ids) || !ids.length) throw fail('screens must be a list of uploaded screenshots');
  if (ids.length > MAX_SCREENS) throw fail(`At most ${MAX_SCREENS} screenshots`);
  for (const id of ids) if (typeof id !== 'string' || !ID.test(id) || !stagedFile(outDir, id)) throw fail('A screenshot was not found: upload it again');
  return ids;
}

/** Move staged screenshots to the video's folder in order; returns their file names (01.jpg, 02.png, ...). */
function adoptScreens(outDir, videoId, ids) {
  const dir = videoDir(outDir, videoId);
  fs.mkdirSync(dir, { recursive: true });
  return ids.map((id, i) => {
    const from = stagedFile(outDir, id);
    if (!from) throw fail('A screenshot was not found: upload it again');
    const name = `${String(i + 1).padStart(2, '0')}${path.extname(from)}`;
    fs.renameSync(from, path.join(dir, name));
    return name;
  });
}

/** The file of screenshot `n` (0-based) of a video, or null. */
function screenFile(outDir, video, n) {
  const name = video && Array.isArray(video.screens) ? video.screens[n] : null;
  if (!name) return null;
  const f = path.join(videoDir(outDir, video.id), path.basename(name));
  return fs.existsSync(f) ? f : null;
}

function removeScreens(outDir, videoId) {
  fs.rmSync(videoDir(outDir, videoId), { recursive: true, force: true });
}

module.exports = { stageScreen, checkScreenIds, adoptScreens, screenFile, removeScreens, sweepStage, MAX_SCREENS, MAX_BYTES };
