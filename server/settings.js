const fs = require('fs');
const path = require('path');
const THEMES = require('../src/remotion/themes.json');
const { DEFAULT_FOOTER } = require('../src/seo');
const CV = require('../src/characterVoices');
const { STYLES: THUMB_STYLES } = require('../src/thumbnail');

/**
 * Every setting the dashboard can edit. `key` is the .env name (so the one-time import is 1:1),
 * `cfg` the src/config.js field it feeds (none = used only by the server), `group` the dashboard card.
 * `scope: 'brand'` marks what each brand keeps for itself (server/brands.js); every other key is shared.
 */
const SETTINGS_SCHEMA = [
  // AI models
  { key: 'STORAGE', cfg: 'storage', group: 'storage', type: 'enum', options: ['local', 'r2'], default: 'local', label: 'Video storage', hint: 'r2 = upload finished videos to Cloudflare R2 and stream them from there' },
  { key: 'R2_ACCOUNT_ID', cfg: 'r2.accountId', group: 'storage', type: 'string', default: '', label: 'R2 account ID' },
  { key: 'R2_ACCESS_KEY_ID', cfg: 'r2.accessKey', group: 'storage', type: 'string', secret: true, default: '', label: 'R2 access key ID' },
  { key: 'R2_SECRET_ACCESS_KEY', cfg: 'r2.secret', group: 'storage', type: 'string', secret: true, default: '', label: 'R2 secret access key' },
  { key: 'R2_BUCKET', cfg: 'r2.bucket', group: 'storage', type: 'string', default: '', label: 'R2 bucket' },
  { key: 'R2_KEEP_DAYS', cfg: 'r2.keepDays', group: 'storage', type: 'number', default: 3, label: 'Keep local copies (days after publishing)' },
  { key: 'LLM_PROVIDER', cfg: 'llmProvider', group: 'ai', type: 'enum', options: ['claude-code', 'api'], default: 'claude-code', label: 'Script writer' },
  { key: 'CLAUDE_MODEL', cfg: 'model', group: 'ai', type: 'string', default: 'claude-sonnet-5-5', label: 'Claude model' },
  { key: 'CLAUDE_BIN', cfg: 'claudeBin', group: 'ai', type: 'string', default: 'claude', label: 'Claude CLI path' },
  { key: 'CLAUDE_TIMEOUT_SEC', cfg: 'claudeTimeoutSec', group: 'ai', type: 'number', default: 300, label: 'Claude timeout (s)' },
  { key: 'CLAUDE_CODE_OAUTH_TOKEN', cfg: 'claudeOauthToken', group: 'ai', type: 'string', secret: true, default: '', label: 'Claude Code token' },
  { key: 'ANTHROPIC_API_KEY', cfg: 'anthropicKey', group: 'ai', type: 'string', secret: true, default: '', label: 'Anthropic API key' },
  // Voice
  { key: 'TTS_PROVIDER', scope: 'brand', cfg: 'ttsProvider', group: 'voice', type: 'enum', options: ['auto', 'elevenlabs', 'cartesia', 'google', 'edge'], default: 'auto', label: 'Voice provider', hint: 'auto = Google, then ElevenLabs, then Edge, by the keys set. Cartesia is used only when picked here.' },
  { key: 'ELEVENLABS_API_KEY', cfg: 'elevenKey', group: 'voice', type: 'string', secret: true, default: '', label: 'ElevenLabs API key' },
  { key: 'ELEVENLABS_VOICE_ID', scope: 'brand', cfg: 'elevenVoiceId', group: 'voice', type: 'string', default: '', label: 'ElevenLabs voice ID' },
  {
    key: 'ELEVENLABS_MODEL', cfg: 'elevenModel', group: 'voice', type: 'enum', options: ['eleven_v3', 'eleven_v4', 'eleven_v4_turbo'], default: 'eleven_v3', label: 'ElevenLabs model',
    optionLabels: { eleven_v3: 'Eleven v3', eleven_v4: 'Eleven v4', eleven_v4_turbo: 'Eleven v4 Turbo' },
  },
  { key: 'ELEVENLABS_STABILITY', scope: 'brand', cfg: 'elevenStability', group: 'voice', type: 'number', min: 0, max: 1, step: 0.05, default: 0.5, label: 'ElevenLabs stability', hint: 'Lower = more expressive. Higher = steadier pronunciation, but flatter.' },
  { key: 'ELEVENLABS_SIMILARITY', scope: 'brand', cfg: 'elevenSimilarity', group: 'voice', type: 'number', min: 0, max: 1, step: 0.05, default: 0.75, label: 'ElevenLabs similarity', hint: 'How closely the voice sticks to the original recording.' },
  { key: 'ELEVENLABS_STYLE_TAGS', scope: 'brand', cfg: 'elevenStyleTags', group: 'voice', type: 'string', default: '[confident] [authoritative]', label: 'Delivery tags' },
  { key: 'CARTESIA_API_KEY', cfg: 'cartesiaKey', group: 'voice', type: 'string', secret: true, default: '', label: 'Cartesia API key' },
  { key: 'CARTESIA_VOICE_ID', scope: 'brand', cfg: 'cartesiaVoiceId', group: 'voice', type: 'string', default: '', label: 'Cartesia voice ID', hint: 'From play.cartesia.ai' },
  { key: 'CARTESIA_SPEED', scope: 'brand', cfg: 'cartesiaSpeed', group: 'voice', type: 'number', min: 0.6, max: 1.5, step: 0.05, default: 1, label: 'Cartesia speed' },
  { key: 'VOICE', scope: 'brand', cfg: 'voice', group: 'voice', type: 'string', default: 'en-US-AndrewNeural', label: 'Edge voice (free fallback)' },
  // One voice per character, shown among the channel options of a brand that tells stories.
  ...CV.VOICES.map(({ kind, label }) => ({ key: CV.settingKey(kind), scope: 'brand', cfg: `characterVoices.${kind}`, group: 'characters', type: 'string', default: CV.defaultId(kind), label: `${label}: voice ID` })),
  { key: 'TTS_RATE', scope: 'brand', cfg: 'ttsRate', group: 'voice', type: 'string', default: '-4%', label: 'Edge voice speed' },
  { key: 'GOOGLE_TTS_API_KEY', cfg: 'googleTtsKey', group: 'voice', type: 'string', secret: true, default: '', label: 'Google TTS API key' },
  { key: 'GOOGLE_TTS_VOICE', scope: 'brand', cfg: 'googleTtsVoice', group: 'voice', type: 'string', default: 'bn-IN-Chirp3-HD-Kore', label: 'Google voice' },
  { key: 'PRONUNCIATION_FIXES', cfg: 'pronunciationFixes', group: 'voice', type: 'json', default: [], label: 'Pronunciation fixes (word = how the voice should say it)' },
  // Visuals
  { key: 'PIXABAY_API_KEY', cfg: 'pixabayKey', group: 'visuals', type: 'string', secret: true, default: '', label: 'Pixabay API key' },
  { key: 'PEXELS_API_KEY', cfg: 'pexelsKey', group: 'visuals', type: 'string', secret: true, default: '', label: 'Pexels API key' },
  { key: 'USE_REMOTION', cfg: 'useRemotion', group: 'visuals', type: 'boolean', default: true, label: 'Animated (Remotion) video' },
  {
    key: 'THEME', scope: 'brand', cfg: 'theme', group: 'visuals', type: 'enum', options: ['', ...Object.keys(THEMES)], default: '', label: 'Design theme (empty = Claude picks)',
    // Shown in the dashboard: a readable name per option and what the style suits.
    optionLabels: Object.fromEntries(Object.entries(THEMES).map(([id, t]) => [id, t.label])),
    optionHints: Object.fromEntries(Object.entries(THEMES).map(([id, t]) => [id, `Best for: ${t.mood}.`])),
  },
  { key: 'SFX', cfg: 'sfx', group: 'visuals', type: 'boolean', default: true, label: 'Sound effects' },
  // What Claude decides per video: shown together in the dashboard ("subgroup"), each with what "off" means.
  { key: 'MUSIC', scope: 'brand', cfg: 'music', group: 'visuals', type: 'enum', options: ['none', 'synth', 'folder'], default: 'none', label: 'Background music', hint: 'synth = an original track made in code per video (cuts snap to its beat); folder = a file from ./music' },
  { key: 'MUSIC_VOLUME', scope: 'brand', cfg: 'musicVolume', group: 'visuals', type: 'number', default: 0.12, label: 'Music volume (0-1)' },
  { key: 'LOUDNESS', cfg: 'loudness', group: 'visuals', type: 'boolean', default: true, label: 'Normalise loudness to -14 LUFS' },
  {
    key: 'HERO3D', cfg: 'hero3dMode', group: 'visuals', type: 'enum', options: ['auto', 'true', 'false'], default: 'auto', label: '3D objects (hero3d)',
    optionLabels: { auto: 'Auto (on only with a GPU)', true: 'On', false: 'Off (drawn as a 2D icon)' },
    hint: 'A slowly turning 3D object. Without a GPU it renders very slowly and can make Chrome stall, so Auto keeps it off there.',
  },
  { key: 'CRITIQUE', cfg: 'critique', group: 'visuals', type: 'boolean', default: true, label: 'Critique loop (Claude scores a contact sheet; re-renders once if weak)' },
  { key: 'CRITIQUE_MIN', cfg: 'critiqueMin', group: 'visuals', type: 'number', default: 7, label: 'Critique: re-render under this score (1-10)' },
  { key: 'DIRECT_TRANSITIONS', cfg: 'directTransitions', group: 'visuals', subgroup: 'claude', type: 'boolean', default: true, label: 'Transitions', hint: "Off: the theme's own transitions." },
  { key: 'DIRECT_SFX', cfg: 'directSfx', group: 'visuals', subgroup: 'claude', requires: 'SFX', type: 'boolean', default: true, label: 'Sound cues', hint: 'Off: fixed sounds. Needs Sound effects on.' },
  { key: 'DIRECT_CAMERA', cfg: 'directCamera', group: 'visuals', subgroup: 'claude', type: 'boolean', default: true, label: 'Camera moves', hint: "Off: the theme's own camera." },
  { key: 'DIRECT_GRAPHICS', cfg: 'directGraphics', group: 'visuals', subgroup: 'claude', type: 'boolean', default: true, label: 'Graphics', hint: 'Off: only icon, stat, list and compare.' },
  { key: 'DRAMA_ASSETS', cfg: 'dramaAssets', group: 'visuals', subgroup: 'claude', type: 'boolean', default: true, label: 'Drama scenery', hint: 'Drama mode: Claude draws extra scenery and props for each story (a rickshaw, a tea stall, a tree) in a second call, and draws any object the story names that is not built in. Off: the built-in places and objects only. A failed call never stops the video.' },
  { key: 'DRAMA_MATCH', cfg: 'dramaMatch', group: 'visuals', subgroup: 'claude', type: 'boolean', default: true, label: 'Scene check', hint: 'Drama mode: before the voice and the render, Claude reads every line next to its picture and corrects the place, the people, what they do and what they hold. One or two more calls per video; a failed call never stops the video.' },
  { key: 'DIRECTOR_PASS', cfg: 'directorPass', group: 'visuals', subgroup: 'claude', type: 'boolean', default: false, label: 'Director pass', hint: 'A second Claude call re-plans every scene\'s transition, camera and sound cues with the whole video in view. One more call per video; a failed call never stops it. Not used for exam, tutorial, story or drama videos.' },
  {
    key: 'THUMB_STYLE', scope: 'brand', cfg: 'thumbStyle', group: 'visuals', type: 'enum', options: ['', ...THUMB_STYLES], default: '', label: 'Thumbnail style',
    optionLabels: { bigText: 'Big text', versus: 'Versus (two sides)', question: 'Question', number: 'Big number', warning: 'Warning', arrow: 'Before / after', reaction: 'Reaction face', paper: 'Paper note' },
    optionHints: {
      '': 'Claude picks per video and avoids the style of the last videos.',
      bigText: 'Photo, a bold line and its punch words in a coloured box.',
      versus: 'Two photos split on a diagonal with a VS badge. Needs a comparison: other videos use Big text.',
      question: 'A provocative question with a red arrow to a big emoji.',
      number: 'One giant figure. Videos without a number use Big text.',
    },
  },
  { key: 'THUMB_INTRO', scope: 'brand', cfg: 'thumbIntro', group: 'visuals', type: 'boolean', default: true, label: 'Open the video with the thumbnail', hint: 'TikTok uses this first second as the cover. Off: the old title card.' },
  { key: 'VISUALS', scope: 'brand', cfg: 'visuals', group: 'visuals', type: 'enum', options: ['mixed', 'motion', 'footage'], default: 'mixed', label: 'Visuals' },
  {
    key: 'DESIGN_MODE', scope: 'brand', cfg: 'designMode', group: 'visuals', type: 'enum', options: ['library', 'instant'], default: 'library', label: 'Design mode',
    optionLabels: { library: 'Library (built-in graphics)', instant: 'Instant (Claude designs each video)' },
    optionHints: {
      library: 'Claude picks every scene\'s graphic from the built-in library. Fast and predictable.',
      instant: 'After the script, Claude Code designs bespoke animated scenes for this video with the repo\'s skills. Slower (minutes per video); any scene that fails falls back to the library. Works with a Claude Code token or an API key (billed per video).',
    },
  },
  { key: 'DESIGN_MINUTES', scope: 'brand', cfg: 'designMinutes', group: 'visuals', type: 'number', default: 12, label: 'Design time limit (min)', hint: 'Instant mode: how long Claude may spend designing one video.' },
  { key: 'CAPTION_FONT', cfg: 'captionFont', group: 'visuals', type: 'string', default: 'DejaVu Sans', label: 'Caption font (ffmpeg fallback)' },
  // Channel
  { key: 'NICHE', scope: 'brand', cfg: 'niche', group: 'channel', type: 'string', default: 'technology tips', label: 'Channel niche (used to pick topics)' },
  { key: 'LANGUAGE', scope: 'brand', cfg: 'language', group: 'channel', type: 'string', default: 'English', label: 'Language' },
  {
    key: 'TREND_GEO', scope: 'brand', cfg: 'trendGeo', group: 'channel', type: 'enum', default: 'BD', label: 'Trends country',
    options: ['BD', 'IN', 'PK', 'NP', 'LK', 'AE', 'SA', 'MY', 'SG', 'GB', 'US', 'CA', 'AU', ''],
    optionLabels: {
      BD: 'Bangladesh', IN: 'India', PK: 'Pakistan', NP: 'Nepal', LK: 'Sri Lanka', AE: 'United Arab Emirates', SA: 'Saudi Arabia', MY: 'Malaysia',
      SG: 'Singapore', GB: 'United Kingdom', US: 'United States', CA: 'Canada', AU: 'Australia', '': 'None (no trend hints)',
    },
    optionHints: { BD: 'Topic picks use that country\'s Google Trends searches as hints.', '': 'Claude picks topics without trend hints.' },
  },
  {
    key: 'VIDEO_INSTRUCTIONS', scope: 'brand', cfg: 'instructions', group: 'channel', type: 'text', default: '', label: 'Video instructions (optional)',
    hint: 'Free text for the script writer: tone, what to always or never do, who the viewer is, how to open and close, words to avoid. Claude follows it for every video of this brand.',
  },
  { key: 'SCRIPT_MODE', scope: 'brand', cfg: 'scriptMode', group: 'channel', type: 'enum', options: ['idea', 'story', 'drama', 'mathstory', 'whatif', 'essay', 'tutorial', 'dev', 'auto'], optionLabels: { auto: 'Auto (Claude picks)', mathstory: 'Maths through stories (গল্পে গল্পে গণিত)', whatif: 'What if? science (যদি এমন হতো?)' }, default: 'idea', label: 'Script mode', hint: 'whatif = a paper-cut "what if?" science film: Claude finds the topic, writes it, casts the people, draws the scenes and checks the facts (about 0.8 minutes, Shorts); mathstory = an animated story whose hero needs one piece of maths, worked out on screen and checked by a second Claude call, in line-art looks (pick a "Line art" theme to keep one; else they take turns); dev = programming, DevOps, cloud and software videos with code, terminal and flow-diagram scenes (Shorts: one tip; long: build it step by step); auto = Claude picks idea, story, drama, whatif, essay or dev for each video, like it picks the topic (tutorial too while the emulator / a phone is connected); idea = tips/explainers; tutorial = Claude picks an Android how-to, records it on the emulator (needs a connected phone, so on your PC; see docs/ARCHITECTURE.md) and makes a tap-by-tap phone video; story = a cartoon parable with one lesson (vox-story theme); drama = an animated Bangla family/school drama in quick cuts, with phone chats, results and a Bangladeshi cast (drama-bd theme); essay = a chaptered argument for 5-10 minute videos' },
  { key: 'VIDEO_FORMAT', scope: 'brand', cfg: 'format', group: 'channel', type: 'enum', options: ['shorts', 'landscape'], default: 'landscape', label: 'Video format' },
  { key: 'TARGET_MINUTES', scope: 'brand', cfg: 'targetMinutes', group: 'channel', type: 'number', default: 3, label: 'Video length (min)', hint: 'Every video, Shorts included. YouTube counts vertical videos up to 3 minutes as Shorts.' },
  { key: 'PRIVACY_STATUS', scope: 'brand', cfg: 'privacy', group: 'channel', type: 'enum', options: ['private', 'unlisted', 'public'], default: 'private', label: 'YouTube privacy' },
  { key: 'YT_CATEGORY_ID', scope: 'brand', cfg: 'categoryId', group: 'channel', type: 'string', default: '28', label: 'YouTube category ID' },
  { key: 'SYNTHETIC_MEDIA', scope: 'brand', cfg: 'syntheticMedia', group: 'channel', type: 'boolean', default: true, label: 'Mark as AI-made content' },
  { key: 'YT_PLAYLIST', scope: 'brand', cfg: 'playlist', group: 'channel', type: 'string', default: '', label: 'YouTube playlist', hint: 'Every upload is added to the playlist with this title (made public when the channel has none). Empty: no playlist. Sign-ins from before 2026-11-14 need Reconnect YouTube once.' },
  { key: 'YT_NOTIFY_SUBSCRIBERS', scope: 'brand', cfg: 'notifySubscribers', group: 'channel', type: 'boolean', default: true, label: 'Notify subscribers', hint: 'Public uploads go to the subscriptions feed and send the bell notification. Private and unlisted uploads never notify.' },
  { key: 'BRAND_HANDLE', cfg: 'brandHandle', scope: 'brand', requires: 'SHOW_BRAND', group: 'channel', type: 'string', default: '', label: 'Brand handle (shown on the video)' },
  { key: 'SHOW_BRAND', cfg: 'showBrand', scope: 'brand', group: 'channel', type: 'boolean', default: false, label: 'Show brand on video' },
  { key: 'TOPIC_CATEGORIES', scope: 'brand', group: 'channel', type: 'json', default: ['AI', 'নতুন প্রযুক্তি ও আবিষ্কার', 'চাকরি হারানো', 'Privacy', 'AI বনাম মানুষ', 'Cybersecurity', 'Tech updates'], label: 'Topic categories for auto-picked videos' },
  {
    key: 'QUESTION_SOURCE', scope: 'brand', cfg: 'questionSource', group: 'channel', type: 'enum', options: ['', 'mathsuggestion.com', 'recentjobsolution.com', 'both'], default: '', label: 'Questions from your site',
    optionLabels: { '': 'Off', both: 'Both sites' },
    optionHints: {
      '': 'Off: Claude finds topics as before.',
      'mathsuggestion.com': 'Each video solves real questions from one page, with the site’s working. When none is left, Claude finds a topic.',
      'recentjobsolution.com': 'Each video quizzes real questions from one page, with the site’s explanation. When none is left, Claude finds a topic.',
      both: 'Each video takes its questions from one page of either site. When none is left, Claude finds a topic.',
    },
  },
  {
    key: 'QUESTION_MIX', scope: 'brand', cfg: 'questionMix', requires: 'QUESTION_SOURCE', group: 'channel', type: 'enum', options: ['all', 'half', 'third'], default: 'all', label: 'Question videos',
    optionLabels: { all: 'Every video', half: 'Every other video', third: 'One in three' },
    optionHints: {
      all: 'Every auto-picked video is made from questions (a found topic only when none is left).',
      half: 'Question videos and topic videos take turns: after a question video the next one gets a found topic from your categories.',
      third: 'One question video, then two topic videos from your categories.',
    },
  },
  {
    key: 'QUESTION_SUBJECT', scope: 'brand', cfg: 'questionSubject', requires: 'QUESTION_SOURCE', group: 'channel', type: 'enum', options: ['all', 'math'], default: 'all', label: 'Question subject',
    optionLabels: { all: 'All subjects', math: 'Math only' },
    optionHints: { math: 'Only math questions that have a number in them. mathsuggestion.com is all math.' },
  },
  { key: 'EXTRA_LINK', scope: 'brand', cfg: 'extraLink', group: 'channel', type: 'string', default: '', label: 'Also promote your website', hint: 'A site such as ziggasa.com: added to every description and shown at the end of each video. Empty: nothing added.' },
  { key: 'DESCRIPTION_FOOTER', scope: 'brand', cfg: 'descriptionFooter', group: 'channel', type: 'text', default: DEFAULT_FOOTER, label: 'End of every YouTube description', hint: 'Added under the hashtags of every YouTube upload, e.g. a disclaimer or contact line. Empty: nothing added.' },
  { key: 'QUESTIONS_PER_VIDEO', scope: 'brand', cfg: 'questionsPerVideo', requires: 'QUESTION_SOURCE', group: 'channel', type: 'number', default: 2, label: 'Questions per video (1–5)', hint: 'At most: the video length wins, so long questions leave room for fewer.' },
  // Platforms
  { key: 'YOUTUBE_CLIENT_SECRET', cfg: 'youtubeClientSecret', group: 'youtube', type: 'json', secret: true, default: null, label: 'Google OAuth client (client_secret.json)' },
  { key: 'YOUTUBE_TOKEN', scope: 'brand', cfg: 'youtubeToken', group: 'youtube', type: 'json', secret: true, default: null, label: 'YouTube sign-in' },
  { key: 'TIKTOK_CLIENT_KEY', group: 'tiktok', type: 'string', default: '', label: 'TikTok client key' },
  { key: 'TIKTOK_CLIENT_SECRET', group: 'tiktok', type: 'string', secret: true, default: '', label: 'TikTok client secret' },
  { key: 'TIKTOK_ACCESS_TOKEN', scope: 'brand', group: 'tiktok', type: 'string', secret: true, default: '', label: 'TikTok access token' },
  { key: 'TIKTOK_REFRESH_TOKEN', scope: 'brand', group: 'tiktok', type: 'string', secret: true, default: '', label: 'TikTok refresh token' },
  { key: 'TIKTOK_PRIVACY', scope: 'brand', group: 'tiktok', type: 'enum', options: ['SELF_ONLY', 'MUTUAL_FOLLOW_FRIENDS', 'FOLLOWER_OF_CREATOR', 'PUBLIC_TO_EVERYONE'], default: 'SELF_ONLY', label: 'TikTok privacy' },
  { key: 'META_GRAPH_VERSION', group: 'meta', type: 'string', default: 'v27.0', label: 'Meta Graph API version' },
  { key: 'META_APP_ID', group: 'meta', type: 'string', default: '', label: 'Meta app ID' },
  { key: 'META_APP_SECRET', group: 'meta', type: 'string', secret: true, default: '', label: 'Meta app secret' },
  { key: 'FACEBOOK_PAGE_ID', scope: 'brand', group: 'meta', type: 'string', default: '', label: 'Facebook Page ID' },
  { key: 'FACEBOOK_PAGE_TOKEN', scope: 'brand', group: 'meta', type: 'string', secret: true, default: '', label: 'Facebook Page access token' },
  { key: 'INSTAGRAM_USER_ID', scope: 'brand', group: 'meta', type: 'string', default: '', label: 'Instagram user ID' },
  { key: 'INSTAGRAM_ACCESS_TOKEN', scope: 'brand', group: 'meta', type: 'string', secret: true, default: '', label: 'Instagram access token (empty = Page token)' },
  { key: 'FACEBOOK_TAG_FOLLOWERS', scope: 'brand', group: 'meta', type: 'boolean', default: true, label: 'Add @followers to Facebook posts', hint: 'Ends every Facebook description with @followers, which notifies the Page’s followers.' },
];

const BY_KEY = new Map(SETTINGS_SCHEMA.map((s) => [s.key, s]));
/** Keys each brand keeps for itself, in its own hash (server/brands.js). */
const BRAND_KEYS = new Set(SETTINGS_SCHEMA.filter((s) => s.scope === 'brand').map((s) => s.key));
const isBrandKey = (key) => BRAND_KEYS.has(key);

/** Brand settings that one video may override from the "Add a video" form (its own choices, saved on the video). */
const VIDEO_OPTION_KEYS = ['VIDEO_FORMAT', 'SCRIPT_MODE', 'QUESTION_SOURCE', 'DESIGN_MODE', 'THEME', 'THUMB_STYLE', 'VISUALS', 'TARGET_MINUTES', 'LANGUAGE'];

/**
 * The overrides of one video, cleaned: only VIDEO_OPTION_KEYS, each coerced like a setting; '' / null = "brand
 * default" and is dropped. Throws on a value the setting would not accept, or a key that is not an option.
 */
function videoOverrides(input) {
  if (input === undefined || input === null) return {};
  if (typeof input !== 'object' || Array.isArray(input)) throw new Error('overrides must be an object');
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (!VIDEO_OPTION_KEYS.includes(key)) throw new Error(`${key} cannot be set per video`);
    if (value === '' || value === null || value === undefined) continue;
    out[key] = coerce(SETTINGS_SCHEMA.find((s) => s.key === key), value);
  }
  return out;
}

/** The custom prompt of one video: trimmed and capped like the brand's instructions box. */
const videoPrompt = (text) => String(text ?? '').replace(/\r\n/g, '\n').trim().slice(0, 2000);
const HASH = 'settings';
const IMPORTED_FLAG = 'settings:imported';

const defaults = () => Object.fromEntries(SETTINGS_SCHEMA.map((s) => [s.key, s.default]));

/** Convert a raw value (string from .env or a form, or already typed) to the setting's type. Throws on bad input. */
function coerce(spec, value) {
  const bad = () => new Error(`Invalid value for ${spec.key}`);
  switch (spec.type) {
    case 'boolean':
      if (typeof value === 'boolean') return value;
      return String(value).trim().toLowerCase() !== 'false';
    case 'number': {
      const n = Number(value);
      if (value === '' || !Number.isFinite(n) || n < (spec.min ?? -Infinity) || n > (spec.max ?? Infinity)) throw bad();
      return n;
    }
    case 'enum': {
      const v = String(value).trim();
      const hit = [v, v.toLowerCase(), v.toUpperCase()].find((x) => spec.options.includes(x));
      if (hit === undefined) throw bad();
      return hit;
    }
    case 'json':
      if (value && typeof value === 'object') return value;
      try {
        return JSON.parse(value);
      } catch {
        throw bad();
      }
    case 'text':
      // free text for prompts: trimmed, capped so one setting cannot crowd out the script prompt
      return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, 2000);
    default:
      return String(value);
  }
}

function readJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

/** Key/values of rootDir/.env ({} when there is none). Docker mounts the project read-only for the first import. */
function readEnvFile(rootDir) {
  try {
    return require('dotenv').parse(fs.readFileSync(path.join(rootDir, '.env')));
  } catch {
    return {};
  }
}

/** Settings found in a .env-style object, plus client_secret.json / token.json from rootDir. Bad values are skipped. */
function importFromEnv(env, rootDir) {
  const out = {};
  for (const spec of SETTINGS_SCHEMA) {
    if (env[spec.key] === undefined) continue;
    try {
      out[spec.key] = coerce(spec, env[spec.key]);
    } catch {
      /* keep the default rather than fail the whole import */
    }
  }
  const secret = readJsonFile(path.join(rootDir, 'client_secret.json'));
  const token = readJsonFile(path.join(rootDir, 'token.json'));
  if (secret) out.YOUTUBE_CLIENT_SECRET = secret;
  if (token) out.YOUTUBE_TOKEN = token;
  return out;
}

async function writeValues(redis, values) {
  const entries = Object.entries(values);
  if (entries.length) await redis.hset(HASH, Object.fromEntries(entries.map(([k, v]) => [k, JSON.stringify(v)])));
}

// Set the flag (NX) and, only then, write the values, in one step: the worker waits for the flag, then reads them.
const IMPORT_ONCE = "if not redis.call('set', KEYS[1], ARGV[1], 'NX') then return 0 end if #ARGV > 1 then redis.call('hset', KEYS[2], unpack(ARGV, 2)) end return 1";

/** First start only: copy .env and the YouTube files into Redis. Later edits are never overwritten. */
async function ensureImported(redis, env, rootDir) {
  if (await redis.exists(IMPORTED_FLAG)) return false;
  const pairs = Object.entries(importFromEnv(env, rootDir)).flatMap(([k, v]) => [k, JSON.stringify(v)]);
  return (await redis.eval(IMPORT_ONCE, 2, IMPORTED_FLAG, HASH, new Date().toISOString(), ...pairs)) === 1;
}

/** The known settings of a stored hash (key -> JSON string) as values. Unknown keys and corrupt values are left out. */
function parseHash(raw) {
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!BY_KEY.has(k)) continue;
    try {
      out[k] = JSON.parse(v);
    } catch {
      /* ignore a corrupt value, the default stays */
    }
  }
  return out;
}

async function loadSettings(redis) {
  return { ...defaults(), ...parseHash(await redis.hgetall(HASH)) };
}

/**
 * What a partial update from the dashboard changes: { set: { KEY: typed value }, del: [KEY] }.
 * Secrets: '' or undefined = unchanged, null = cleared. Other fields: null = back to default.
 * Unknown keys and bad values throw.
 */
function planPatch(patch) {
  const set = {};
  const del = [];
  for (const [k, v] of Object.entries(patch)) {
    const spec = BY_KEY.get(k);
    if (!spec) throw new Error(`Unknown setting: ${k}`);
    if (v === null) del.push(k);
    else if (spec.secret && (v === '' || v === undefined)) continue;
    else if (v !== undefined) set[k] = coerce(spec, v);
  }
  return { set, del };
}

/** Apply a partial update to the shared settings (see planPatch). Brand keys are refused: they go through saveBrandSettings. Nothing is written when it throws. */
async function saveSettings(redis, patch = {}) {
  const own = Object.keys(patch).find(isBrandKey);
  if (own) throw new Error(`Setting ${own} belongs to a brand`);
  const { set, del } = planPatch(patch);
  if (del.length) await redis.hdel(HASH, ...del);
  await writeValues(redis, set);
  return loadSettings(redis);
}

/** Safe to send to the browser: every secret becomes { set: true|false }. */
function maskSettings(settings) {
  const out = {};
  for (const spec of SETTINGS_SCHEMA) {
    const v = settings[spec.key];
    out[spec.key] = spec.secret ? { set: v !== null && v !== undefined && v !== '' } : v;
  }
  return out;
}

/** True when the settings hold what is needed to post to this platform. */
function connected(s, platform) {
  switch (platform) {
    case 'youtube':
      return Boolean(s.YOUTUBE_TOKEN && s.YOUTUBE_CLIENT_SECRET);
    case 'tiktok': // an access token, or everything needed to get one
      return Boolean(s.TIKTOK_ACCESS_TOKEN || (s.TIKTOK_REFRESH_TOKEN && s.TIKTOK_CLIENT_KEY && s.TIKTOK_CLIENT_SECRET));
    case 'instagram':
      return Boolean(s.INSTAGRAM_USER_ID && (s.INSTAGRAM_ACCESS_TOKEN || s.FACEBOOK_PAGE_TOKEN));
    case 'facebook':
      return Boolean(s.FACEBOOK_PAGE_ID && s.FACEBOOK_PAGE_TOKEN);
    default:
      return false;
  }
}

/** Settings as src/config.js fields, ready for cfg.applySettings(). */
function toConfig(settings, platform = process.platform) {
  const out = {};
  for (const spec of SETTINGS_SCHEMA) if (spec.cfg) out[spec.cfg] = settings[spec.key];
  // Nirmala UI ships with Windows only; the Linux image has Noto Sans Bengali instead.
  if (platform === 'linux' && /nirmala/i.test(out.captionFont || '')) out.captionFont = 'Noto Sans Bengali';
  // A Windows path imported from .env (C:\...\claude.exe) does not exist in the container; use the CLI on PATH.
  if (platform === 'linux' && /^[a-z]:[\\/]|\.exe$/i.test(out.claudeBin || '')) out.claudeBin = 'claude';
  return out;
}

/** Settings that the given platform swaps for another value (e.g. Windows paths in Docker): { KEY: value really used }. */
function effectiveValues(settings, platform = process.platform) {
  const used = toConfig(settings, platform);
  const out = {};
  for (const spec of SETTINGS_SCHEMA) if (spec.cfg && !spec.secret && used[spec.cfg] !== settings[spec.key]) out[spec.key] = used[spec.cfg];
  return out;
}

module.exports = {
  SETTINGS_SCHEMA,
  SETTINGS_HASH: HASH,
  coerce,
  IMPORTED_FLAG,
  BRAND_KEYS,
  isBrandKey,
  VIDEO_OPTION_KEYS,
  videoOverrides,
  videoPrompt,
  parseHash,
  planPatch,
  effectiveValues,
  defaults,
  readEnvFile,
  importFromEnv,
  ensureImported,
  loadSettings,
  saveSettings,
  maskSettings,
  connected,
  toConfig,
};
