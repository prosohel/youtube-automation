const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const { ensureDir, slugify, log, localDate } = require('./util');
const { findTopic, saveHistory } = require('./topics');
const { writeScript } = require('./script');
const { makeVoice } = require('./voice');
const { renderAny } = require('./renderAny');
const { resolveStyle } = require('./style');
const { resolveDirection, summarizeDirection } = require('./direction');
const { resolveThumbnail } = require('./thumbnail');
const { validateVisuals, summarizeGraphics } = require('./graphics');

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.length ? v.join('=') : true];
  })
);

async function main() {
  if (cfg.llmProvider === 'api' && !cfg.anthropicKey) {
    throw new Error('LLM_PROVIDER=api needs ANTHROPIC_API_KEY (or set LLM_PROVIDER=claude-code to use your Claude plan)');
  }
  log(`Writer: ${cfg.llmProvider === 'api' ? 'Anthropic API' : 'Claude Code (your Claude plan)'} - ${cfg.model}`);
  ensureDir(cfg.OUT_DIR);

  // 1. Topic
  let topic;
  // SCRIPT_MODE=auto: Claude picks the mode first (from the topic when one is given), then the topic is found in that mode.
  if (cfg.scriptMode === 'auto') cfg.scriptMode = await require('./scriptMode').pickScriptMode({ topic: args.topic || '' });
  if (args.topic) {
    topic = { topic: args.topic, angle: 'practical and clear', hook: '', searchQuery: args.topic };
  } else {
    log('Finding a topic...');
    topic = await findTopic();
  }
  log(`Topic: ${topic.topic}`);
  if (args.only === 'topics') return console.log(JSON.stringify(topic, null, 2));

  // 2. Script
  log('Writing script...');
  let script = validateVisuals(await writeScript(topic), cfg);
  if (require('./dramaVisuals').isDramaMode(cfg.scriptMode) && cfg.dramaMatch) script = await require('./dramaMatch').matchScenes(script); // soft-fails
  if (require('./dramaVisuals').isDramaMode(cfg.scriptMode) && cfg.dramaAssets) script = await require('./dramaAssets').withAssets(script); // soft-fails
  if (cfg.directorPass && !['story', 'drama', 'mathstory', 'whatif'].includes(cfg.scriptMode)) script = await require('./director').withDirection(script, cfg); // soft-fails
  const slug = `${localDate()}-${slugify(script.title)}`;
  const workDir = path.join(cfg.OUT_DIR, 'work', slug);
  ensureDir(workDir);
  fs.writeFileSync(path.join(cfg.OUT_DIR, `${slug}.script.json`), JSON.stringify(script, null, 2));

  const { theme, notes } = resolveStyle(script.style, { forceTheme: require('./style').modeTheme(cfg.scriptMode) });
  log(`Design: ${theme.label} (${theme.id}), energy ${theme.energy}${script.style?.reason ? ` - ${script.style.reason}` : ''}${notes.length ? ` [${notes.join('; ')}]` : ''}`);
  const direction = resolveDirection(script, cfg);
  const thumbnail = resolveThumbnail(script, cfg);

  // 3. Voice
  log('Generating voice...');
  const scenes = await makeVoice(script.scenes, workDir);

  // 4. Video
  log('Rendering video...');
  const design = cfg.designMode === 'instant' ? await require('./design').designScenes({ script, scenes, theme, workDir, thumbnail }) : null;
  const { videoFile, thumbFile, credits = [] } = await renderAny({ scenes, workDir, slug, title: script.title, theme, direction, thumbnail, design });
  // Licence attributions (e.g. CC BY emoji) go at the end of the YouTube description.
  if (credits.length) script.description = `${script.description}\n\n${credits.join('\n')}`;
  log(`Video ready: ${videoFile}`);

  // 5. Upload
  if (args['no-upload']) {
    log('--no-upload set, stopping before YouTube.');
  } else {
    const { uploadVideo } = require('./upload');
    const url = await uploadVideo({
      videoFile,
      thumbFile,
      title: script.title,
      description: script.description,
      tags: script.tags,
      hashtags: script.hashtags,
    });
    saveHistory({ topic: topic.topic, title: script.title, url, theme: theme.id, direction: summarizeDirection(direction), graphics: summarizeGraphics(script.scenes), thumb: thumbnail.style });
    return;
  }
  saveHistory({ topic: topic.topic, title: script.title, url: null, theme: theme.id, direction: summarizeDirection(direction), graphics: summarizeGraphics(script.scenes), thumb: thumbnail.style });
}

main().catch((e) => {
  console.error('\nFailed:', e.message);
  process.exit(1);
});
