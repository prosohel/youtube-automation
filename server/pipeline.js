const fs = require('fs');
const path = require('path');
const cfg = require('../src/config');
const storage = require('../src/storage');
const store = require('./store');
const { resolveDirection } = require('../src/direction');
const { validateVisuals } = require('../src/graphics');
const { resolveThumbnail } = require('../src/thumbnail');
const { localDate } = require('../src/util');
const { extraLabel, withExtraLink } = require('../src/extraLink');
const { sourceLabel } = require('../src/examVisuals');
const { fitToClip } = require('../src/wordTiming');
const { throwIfStopped } = require('../src/cancel');

/** The real stage functions. Tests pass their own. Required lazily: Remotion etc. load only when used. */
function realDeps() {
  return {
    findTopic: (category) => require('../src/topics').findTopic(category),
    // SCRIPT_MODE=auto: Claude's pick of idea / story / drama / essay for this video (never throws).
    pickScriptMode: (input) => require('../src/scriptMode').pickScriptMode(input),
    // opts.log receives the reason when no question is usable (the pipeline puts it in the video's log).
    findQuestions: (category, opts) => require('../src/questions').findQuestions(category, opts),
    writeScript: (topic) => require('../src/script').writeScript(topic),
    // DIRECTOR_PASS: Claude re-plans transitions, camera moves and sound cues with the whole script in view (never throws).
    directScript: (script, opts) => require('../src/director').withDirection(script, opts),
    // Phone tutorial: the script of a video made from the owner's screenshots (paths, in order).
    writeTutorialScript: (topicInfo, files, opts) => require('../src/tutorial').writeTutorialScript(topicInfo, files, opts),
    // Phone tutorial recorded by Claude on the emulator (src/emulate.js): the screenshots land in opts.outDir.
    recordEmulator: async (goal, opts) => {
      const emulate = require('../src/emulate');
      return emulate.assertRecorded(await emulate.recordGoal(goal, opts));
    },
    // Question mode: the script of a video made from exam questions (topicInfo.questions). opts.log receives the
    // retry and the fixed texts (the pipeline puts them in the video's log).
    writeQuestionScript: (topicInfo, opts) => require('../src/questions/script').writeQuestionScript(topicInfo, opts),
    // opts: { family } keeps question videos to the exam looks.
    resolveStyle: (style, opts) => require('../src/style').resolveStyle(style, opts),
    pickProvider: () => require('../src/voice').pickProvider(),
    edgeProvider: () => require('../src/voice').edgeProvider(),
    castVoices: (...a) => require('../src/voice').castVoices(...a),
    synthScene: (...a) => require('../src/voice').synthScene(...a),
    audioDuration: (file) => require('../src/voice').audioDuration(file),
    renderAny: (args) => require('../src/renderAny').renderAny(args),
    designScenes: (args) => require('../src/design').designScenes(args),
    // "Redo thumbnail": only the still, for a video that is already rendered.
    renderThumbnail: (args) => require('../src/render').renderThumbnail(args),
  };
}

const sceneFile = (workDir, i) => path.join(workDir, `scene-${String(i).padStart(2, '0')}.mp3`);

/** A phone tutorial: the owner uploaded screenshots of the steps (server/api.js keeps them in output/uploads/<id>). */
const isTutorial = (v) => Boolean(v && Array.isArray(v.screens) && v.screens.length);
const screenFiles = (v, outDir) => (v.screens || []).map((name) => path.join(outDir, 'uploads', v.id, path.basename(String(name))));

const isQuestionVideo = (v) => Boolean(v && v.topicInfo && v.topicInfo.questions && v.topicInfo.questions.length);

/**
 * QUESTION_MIX: whether this auto-picked video is a question video. 'all': always. 'half': not when the brand's
 * latest decided video was one; 'third': not when either of the latest two was. Only videos of the same brand that
 * already have their topic count; this video itself never does. A video that asked for questions but got none (and
 * so became a topic video) counts as a topic video, so the next turn asks again.
 */
async function questionTurn(redis, v, mix) {
  const gap = mix === 'half' ? 1 : mix === 'third' ? 2 : 0;
  if (!gap) return true;
  const recent = (await store.listVideos(redis, { brandId: v.brandId || undefined, limit: 50 }))
    .filter((o) => o.id !== v.id && o.done && o.done.topic && (o.brandId || null) === (v.brandId || null))
    .slice(0, gap);
  return !recent.some(isQuestionVideo);
}

/**
 * Make one video, resuming from whatever earlier runs already finished.
 * Stages: topic -> script -> voice (per scene) -> render -> ready. Each stage records `done.<stage>`.
 */
async function runVideoJob(videoId, { redis, deps = realDeps(), log = () => {}, outDir = cfg.OUT_DIR }) {
  const say = async (line) => {
    log(line);
    await store.appendLog(redis, videoId, line);
  };
  const save = (fn) => store.updateVideo(redis, videoId, fn);
  const markDone = (stage, extra = {}) => save((o) => ({ ...o, ...extra, done: { ...o.done, [stage]: true } }));
  const startStage = async (stage, line) => {
    throwIfStopped(); // "Stop": the worker aborts the signal; nothing more is started
    await save({ stage });
    await say(line);
  };

  let v = await save({ status: 'working', error: null });
  // SCRIPT_MODE=auto: the mode Claude picked for this video on an earlier run stays (a Retry or Redo never re-rolls it).
  if (cfg.scriptMode === 'auto' && v.scriptMode) cfg.scriptMode = v.scriptMode;

  if (!v.done.topic) {
    // Question mode (QUESTION_SOURCE set): real exam questions from the brand's site; the category is only a
    // preference. When none is usable the video gets a found topic as before, and the log says why.
    const wantsQuestions = !v.topic && Boolean(cfg.questionSource);
    const questionMode = wantsQuestions && (await questionTurn(redis, v, cfg.questionMix));
    const site = cfg.questionSource === 'both' ? 'both sites' : cfg.questionSource;
    await startStage(
      'topic',
      v.topic ? `Topic given: ${v.topic}` : questionMode ? `Finding questions on ${site}...` : `Finding a topic${v.category ? ` in "${v.category}"` : ''}${wantsQuestions ? ' (a topic video this turn, by the question mix)' : ''}...`
    );
    const category = v.category || undefined;
    let info = null;
    if (v.topic) info = { topic: v.topic, angle: 'practical and clear', hook: '', searchQuery: v.topic };
    else if (questionMode) {
      let reason = 'none found';
      info = await deps.findQuestions(category, { log: (r) => (reason = r) });
      await say(info ? `Questions: ${info.questions.length} from ${info.sourceUrl}` : `No usable questions (${reason}), finding a topic instead`);
    }
    // SCRIPT_MODE=auto: Claude picks the mode first (from the topic when one was given), then the topic is found in that mode.
    // Question videos have their own scripts and keep 'auto', which every mode check treats as the idea mode.
    if (cfg.scriptMode === 'auto' && !(info && info.questions)) {
      const recent = (await store.listVideos(redis, { brandId: v.brandId || undefined, limit: 50 }))
        .filter((o) => o.id !== v.id && o.scriptMode && (o.brandId || null) === (v.brandId || null))
        .slice(0, 5)
        .map((o) => o.scriptMode);
      const mode = await deps.pickScriptMode({ topic: info ? info.topic : '', recent });
      cfg.scriptMode = mode;
      v = await save({ scriptMode: mode });
      await say(`Script mode: ${mode} (Claude's pick)`);
    }
    info = info || (await deps.findTopic(category));
    // Tutorial mode: the topic is the goal Claude records on the phone (a video with uploaded screenshots needs no recording).
    const record = cfg.scriptMode === 'tutorial' && !info.questions?.length && !isTutorial(v) && !v.emulator ? { goal: info.topic, start: 'settings' } : null;
    v = await markDone('topic', { topicInfo: info, topic: info.topic, ...(record ? { emulator: record } : {}) });
    await say(`Topic: ${info.topic}`);
  }

  if (v.emulator && !v.done.record) {
    // Claude drives the phone to the goal and keeps a screenshot of every step; from here on it is a tutorial made
    // from uploaded screenshots. Its own stage, so a failure later (script, voice) never records again.
    await startStage('record', `Recording on the phone: ${v.emulator.goal}`);
    const dir = path.join(outDir, 'uploads', path.basename(v.id));
    fs.rmSync(dir, { recursive: true, force: true }); // a Retry starts from nothing
    const rec = await deps.recordEmulator(v.emulator.goal, { outDir: dir, start: v.emulator.start, log: say });
    v = await markDone('record', { screens: rec.screens.map((f) => path.basename(f)) });
    await say(`Recorded ${rec.steps.length} step${rec.steps.length === 1 ? '' : 's'} on ${rec.screens.length} screens`);
  }

  if (!v.done.script) {
    await startStage('script', 'Writing script...');
    // Question mode: the scenes are built from the source questions and checked so no answer leaks; only these
    // videos get the exam cards and an exam look. Graphics are checked once here, so the stored script (and any
    // resumed render) holds clean data.
    const questionVideo = Boolean(v.topicInfo.questions?.length);
    // A tutorial is made from its screenshots whatever the brand's script mode: no drama or story theme.
    const tutorial = !questionVideo && isTutorial(v);
    const raw = questionVideo
      ? await deps.writeQuestionScript(v.topicInfo, { log: say })
      : tutorial
        ? await deps.writeTutorialScript(v.topicInfo, screenFiles(v, outDir), { log: say })
        : await deps.writeScript(v.topicInfo);
    let script = validateVisuals(raw, { ...cfg, examGraphics: questionVideo });
    // Drama: Claude checks every shot against the words spoken over it first, so the scenery is drawn for the corrected shots (src/dramaMatch.js).
    if (require('../src/dramaVisuals').isDramaMode(cfg.scriptMode) && cfg.dramaMatch && !questionVideo && !tutorial) script = await require('../src/dramaMatch').matchScenes(script);
    // Drama: a second call draws scenery and props for this story; it never fails the video (src/dramaAssets.js).
    if (require('../src/dramaVisuals').isDramaMode(cfg.scriptMode) && cfg.dramaAssets && !questionVideo && !tutorial) script = await require('../src/dramaAssets').withAssets(script);
    // Director pass: idea and essay videos only (story and drama have their own motion, exam and tutorial cards their own pacing).
    if (cfg.directorPass && deps.directScript && !questionVideo && !tutorial && !['story', 'drama', 'mathstory', 'whatif'].includes(cfg.scriptMode)) script = await deps.directScript(script, cfg);
    if (tutorial && !script.scenes.some((s) => s.visual && s.visual.type === 'phone')) throw new Error('No step could be drawn from the screenshots: check they show the steps, then Retry');
    // Story, drama and maths-story videos always wear their own theme (the CLI does the same in src/index.js); a tutorial never does.
    const modeTheme = require('../src/style').modeTheme(cfg.scriptMode);
    const { theme } = questionVideo
      ? deps.resolveStyle(script.style || {}, { family: 'exam' })
      : modeTheme && !tutorial
        ? deps.resolveStyle(script.style || {}, { forceTheme: modeTheme })
        : deps.resolveStyle(script.style || {});
    v = await markDone('script', {
      script,
      title: script.title,
      description: withExtraLink(script.description, cfg.extraLink),
      theme, // full object incl. seed, so a resumed render looks the same
      direction: resolveDirection(script, cfg), // checked once, so later settings changes never alter a resumed render
      thumbnail: resolveThumbnail(script, cfg),
      slug: `${localDate()}-${v.id}`, // id, not title: Bangla titles slugify to the same name
    });
    await say(`Script: "${script.title}" (${script.scenes.length} scenes, theme ${theme.id})`);
  }

  const workDir = path.join(outDir, 'work', v.id);
  fs.mkdirSync(workDir, { recursive: true });

  if (!v.done.voice) {
    await startStage('voice', 'Generating voice...');
    let cast = null; // the characters' own voices (drama, mathstory, story), null: the narrator reads everything
    const voiceAll = async (provider) => {
      const scenes = v.script.scenes;
      for (let i = 0; i < scenes.length; i++) {
        const file = sceneFile(workDir, i);
        // A scene is finished only when its record was saved, which happens after the whole file was written
        // and measured. A file without that record is a leftover from an interrupted run: it can be cut off
        // or unreadable, so it is deleted and made again.
        const saved = (v.scenes || [])[i];
        if (saved && saved.audioFile === file && saved.duration > 0 && fs.existsSync(file)) {
          await say(`Voice ${i + 1}/${scenes.length}: already done`);
          continue;
        }
        throwIfStopped();
        fs.rmSync(file, { force: true });
        const voiced = await deps.synthScene(provider, scenes[i].narration, file, workDir, i, { cast });
        const duration = await deps.audioDuration(file);
        // Word timings for the captions; null (estimated captions) when the provider gave none.
        const wordTimes = fitToClip(voiced && voiced.wordTimes, scenes[i].narration, duration);
        if (!(duration > 0)) throw new Error(`Voice ${i + 1}/${scenes.length}: the audio file is empty or unreadable`);
        await say(`Voice ${i + 1}/${scenes.length}: ${duration.toFixed(1)}s (${provider.name})`);
        v = await save((o) => {
          const list = [...(o.scenes || [])];
          list[i] = { ...scenes[i], audioFile: file, duration, wordTimes };
          return { ...o, scenes: list };
        });
      }
    };

    const voiceId = (p) => (p.edge ? 'edge' : cast ? `${p.name} + cast ${cast.id}` : p.name);
    const clearScenes = async () => {
      v.script.scenes.forEach((_, i) => fs.rmSync(sceneFile(workDir, i), { force: true }));
      v = await save({ scenes: [] });
    };
    let provider = v.voiceProvider === 'edge' ? deps.edgeProvider() : deps.pickProvider();
    if (!provider.edge && deps.castVoices) cast = await deps.castVoices(provider, v.script.scenes, say);
    if (cast) await say(`Character voices: ${cast.kinds.join(', ')}`);
    // Resumed with a different voice than the finished scenes (key removed, provider/model changed):
    // redo them all rather than mix two voices in one video.
    if (v.voiceProvider && v.voiceProvider !== voiceId(provider)) {
      await say(`Voice changed (${v.voiceProvider} -> ${voiceId(provider)}): redoing every scene`);
      await clearScenes();
    }
    v = await save({ voiceProvider: voiceId(provider) }); // recorded before the first scene, so a resume knows
    try {
      await voiceAll(provider);
    } catch (e) {
      throwIfStopped(); // a stop is not a voice failure: no second voice
      if (provider.edge) throw e;
      // Never mix two voices in one video: redo every scene with the free voice.
      await say(`${provider.name} failed (${e.message}). Redoing all scenes with the free Edge voice.`);
      await clearScenes();
      cast = null;
      v = await save({ voiceProvider: 'edge' });
      provider = deps.edgeProvider();
      await voiceAll(provider);
    }
    v = await markDone('voice', { voiceProvider: voiceId(provider) });
    // "Redo voice only" (server/redo.js): the video file is not rendered again, so it still has the old voice.
    if (v.redo && v.redo.audioOnly) {
      v = await save((o) => ({ ...o, redo: null, ...(o.done.render ? { voiceNewer: true } : {}) }));
      await say(v.voiceNewer ? 'New voice recorded. The video file still has the old voice; Redo > Video uses the new one.' : 'New voice recorded.');
    }
  }

  if (!v.done.render) {
    await startStage('render', 'Rendering video...');
    // A half-written mp4 from an interrupted render cannot be continued.
    fs.rmSync(path.join(outDir, `${v.slug}.mp4`), { force: true });
    // Videos scripted before thumbnails existed get one from their script now.
    const thumbnail = v.thumbnail || resolveThumbnail(v.script, cfg);
    // Instant design: Claude Code designs bespoke scene components once; the record keeps the result so a
    // redo of the render (or the critique's second pass) uses the same design.
    if (cfg.designMode === 'instant' && v.design === undefined) {
      await say('Designing bespoke scenes with Claude Code...');
      const design = await deps.designScenes({ script: v.script, scenes: v.scenes, theme: v.theme, workDir, thumbnail, say });
      v = await save({ design });
    }
    throwIfStopped();
    const res = await deps.renderAny({ scenes: v.scenes, workDir, slug: v.slug, title: v.title, theme: v.theme, direction: v.direction, thumbnail, sourceLabel: sourceLabel(v.topicInfo && v.topicInfo.siteName), extraLabel: extraLabel(cfg.extraLink), design: v.design || null });
    const credits = res.credits || [];
    // Cloudflare R2: the finished files go to the bucket; the dashboard streams from there, local copies expire.
    let r2 = null;
    if (storage.enabled()) {
      try {
        r2 = await storage.uploadVideoFiles(v, { video: res.videoFile, thumb: res.thumbFile || null, script: path.join(outDir, `${v.slug}.script.json`) });
        await say(`Stored in R2: ${r2.video}`);
      } catch (e) {
        await say(`R2 upload failed (${e.message}); keeping the local file`);
      }
    }
    v = await markDone('render', {
      files: { video: res.videoFile, thumb: res.thumbFile || null, ...(r2 ? { r2 } : {}) },
      coverMs: res.coverMs ?? null, // where the thumbnail shows in the video: TikTok's cover frame
      review: res.review || null, // the critic's scores (src/critique.js)
      renderer: res.plain ? 'plain' : 'remotion', // plain = the ffmpeg fallback: captions only, no graphics
      redo: null,
      voiceNewer: false,
      description: credits.length ? `${v.description}\n\n${credits.join('\n')}` : v.description,
    });
    if (res.review) await say(`Critique: min ${res.review.min}/10, avg ${res.review.avg}${res.review.rerendered ? ` - re-rendered with ${res.review.applied.join(', ')}` : ''}: ${res.review.verdict}`);
    for (const m of (res.review && res.review.mismatches) || []) await say(`Picture and words differ: ${m}`);
    if (res.plain) await say('Note: plain render (captions only, no graphics) because the animated render failed; see the lines above. Redo > Video tries again.');
    await say(`Video ready: ${path.basename(res.videoFile)}`);
  }

  // "Redo thumbnail" (server/redo.js): a new design for the still only; the video and its opening stay.
  if (v.redo && v.redo.thumbnail) {
    const style = v.redo.thumbnail.style;
    await startStage('thumbnail', `Making a new thumbnail (${style})...`);
    const thumbnail = resolveThumbnail(v.script, { ...cfg, thumbStyle: style });
    const res = await deps.renderThumbnail({ scenes: v.scenes, workDir, slug: v.slug, title: v.title, theme: v.theme, direction: v.direction, thumbnail, sourceLabel: sourceLabel(v.topicInfo && v.topicInfo.siteName), extraLabel: extraLabel(cfg.extraLink) });
    let r2 = null;
    if (storage.enabled()) {
      try {
        r2 = await storage.uploadVideoFiles(v, { thumb: res.thumbFile });
        await say(`Stored in R2: ${r2.thumb}`);
      } catch (e) {
        await say(`R2 upload failed (${e.message}); keeping the local file`);
      }
    }
    v = await save((o) => {
      const files = { ...(o.files || {}), thumb: res.thumbFile };
      if (r2 && r2.thumb) files.r2 = { ...(files.r2 || {}), thumb: r2.thumb };
      return { ...o, thumbnail, files, redo: null };
    });
    await say(`Thumbnail ready: ${path.basename(res.thumbFile)} (${thumbnail.style})`);
  }

  return save({ status: 'ready', stage: 'ready', error: null });
}

module.exports = { runVideoJob, realDeps };
