// Which sound goes with which scene change and camera move. Pure data and two small functions, so the
// composition and the tests share it (imported with the extension so Node can load it too).
// Every sound named here must be in SOUNDS (src/direction.js); test/sfxMap.test.js checks that.

/** Transition name -> the sound that plays as it starts, and how loud (0..1). A hard cut gets a faint tick. */
export const TRANSITION_SOUND = {
  slideRight: { sound: 'whoosh', volume: 0.32 },
  slideLeft: { sound: 'whoosh', volume: 0.32 },
  slideBottom: { sound: 'whoosh', volume: 0.32 },
  pushCut: { sound: 'whip', volume: 0.35 },
  wipe: { sound: 'swish', volume: 0.3 },
  splitWipe: { sound: 'swish', volume: 0.32 },
  iris: { sound: 'swell', volume: 0.3 },
  clockWipe: { sound: 'swell', volume: 0.3 },
  zoomThrough: { sound: 'swell', volume: 0.36 },
  flashCut: { sound: 'impact', volume: 0.32 },
  fade: { sound: 'swish', volume: 0.16 },
  cut: { sound: 'tick', volume: 0.22 },
};

/** Sounds that already say "something moved in": a scene cue of one of these on 'enter' would double the transition sound. */
export const MOVEMENT_SOUNDS = ['whoosh', 'whip', 'swish', 'swell'];

/** The sound for a transition, or null for a name we do not know. A phone-tutorial step change is a screen tap, not a swipe. */
export function transitionSound(name, { phoneStep = false } = {}) {
  if (phoneStep) return { sound: 'mouse-click', volume: 0.3 };
  return TRANSITION_SOUND[name] || TRANSITION_SOUND.slideRight;
}

/** Only the camera moves you can hear: a punch is a hard zoom with a shake. The slow ones stay silent. */
export function cameraSound(cam) {
  return cam === 'punch' ? { sound: 'impact', volume: 0.3 } : null;
}
