const cues = [
  ['secret-garden.mp3', -.8], // Home: warm and unhurried.
  ['island-beat.mp3', 1.8],   // School: brighter and quicker.
  ['mira.mp3', 1.15],        // Fairground: a soft bed under the organ.
  ['island-beat.mp3', -2.7],  // District: lower and heavier.
  ['secret-garden.mp3', 2.25], // Neighborhood: light and open.
  ['mira.mp3', -2.1],        // Garden and finale: spacious and calm.
];
const count = cues.length;
const quiet = .001;
const musicVolume = .30;
let fairgroundOrganLevel = 0;

export function setFairgroundOrganLevel(level) {
  fairgroundOrganLevel = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
}

export function createSceneMusic({
  AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext,
  Audio = globalThis.Audio,
  document = globalThis.document,
} = {}) {
  const voices = new Map();
  const unavailable = new Set();
  const weights = new Float32Array(count);
  weights[0] = 1;
  let context, master, masterLevel = 0, resuming;
  let paused = false, ducked = false, disposed = false, finale = false;

  function findVoice(index) {
    if (voices.has(index)) return voices.get(index);
    const [file, semitones] = cues[index];
    const element = new Audio();
    element.preload = 'none';
    element.loop = true;
    element.src = new URL('./assets/music/' + file, import.meta.url).href;
    element.preservesPitch = false;
    element.webkitPreservesPitch = false;
    element.defaultPlaybackRate = element.playbackRate = 2 ** (semitones / 12);
    const node = context.createMediaElementSource(element);
    const gain = context.createGain();
    gain.gain.value = 0;
    node.connect(gain);
    gain.connect(master);
    const voice = { element, node, gain, level: 0, ready: false,
      pending: false, blocked: false, failed: false, stopTimer: null };
    voices.set(index, voice);
    element.addEventListener('error', () => {
      voice.failed = true;
      voice.ready = false;
      reconcile();
    });
    return voice;
  }

  function playVoice(voice, retry) {
    if (voice.ready || voice.pending || voice.failed || (voice.blocked && !retry)) return;
    try {
      voice.pending = true;
      Promise.resolve(voice.element.play()).then(() => {
        voice.ready = !voice.element.paused;
        voice.blocked = false;
      }, error => {
        voice.ready = false;
        voice.blocked = error?.name !== 'AbortError' && !paused && !document?.hidden;
      }).finally(() => {
        voice.pending = false;
        // Keep retry attempts tied to a new trusted gesture.
        if (!voice.blocked) reconcile();
      });
    } catch {
      voice.pending = false;
      voice.blocked = true;
    }
  }

  function setLevel(voice, level) {
    if (Math.abs(voice.level - level) > .002 || (level === 0 && voice.level !== 0)) {
      voice.level = level;
      voice.gain.gain.setTargetAtTime(level, context.currentTime, .18);
    }
    if (level > quiet) {
      clearTimeout(voice.stopTimer);
      voice.stopTimer = null;
    } else if (voice.ready && voice.stopTimer === null) {
      voice.stopTimer = setTimeout(() => {
        voice.stopTimer = null;
        voice.ready = false;
        voice.element.pause();
      }, 1050);
    }
  }

  function reconcile(retry = false) {
    if (disposed || !context) return;
    const muted = paused || document?.hidden;
    const nextMaster = muted ? 0 : musicVolume;
    if (masterLevel !== nextMaster) {
      masterLevel = nextMaster;
      master.gain.setTargetAtTime(masterLevel, context.currentTime, .09);
    }

    if (muted) {
      for (const voice of voices.values()) {
        clearTimeout(voice.stopTimer);
        voice.stopTimer = null;
        voice.ready = false;
        voice.element.pause();
      }
      return;
    }
    if (context.state === 'closed' || (context.state !== 'running' && !retry)) return;

    let availablePower = 0;
    for (let index = 0; index < count; index++) {
      const weight = weights[index];
      if (weight < quiet || unavailable.has(index)) continue;
      let voice;
      try { voice = findVoice(index); }
      catch { unavailable.add(index); continue; }
      clearTimeout(voice.stopTimer);
      voice.stopTimer = null;
      playVoice(voice, retry);
      if (voice.ready) availablePower += weight * weight;
    }

    // Until a new recording really starts, keep the current music audible.
    if (availablePower < quiet * quiet) return;
    const duck = Math.min(ducked ? .28 : 1, 1 - .80 * fairgroundOrganLevel);
    const gainScale = duck / Math.sqrt(availablePower);
    for (const [index, voice] of voices) setLevel(voice, voice.ready ? weights[index] * gainScale : 0);
  }

  function unlock() {
    if (disposed || !AudioContext || !Audio) return Promise.resolve(false);
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
      }
      if (context.state === 'running') {
        reconcile(true);
        return Promise.resolve(true);
      }
      resuming ??= Promise.resolve(context.resume()).then(() => {
        reconcile(true);
        return context.state === 'running';
      }, () => false).finally(() => { resuming = null; });
      // Start the first element inside this gesture even if resume is pending.
      reconcile(true);
      return resuming;
    } catch {
      return Promise.resolve(false);
    }
  }

  function onVisibility() {
    if (!document?.hidden && context && context.state !== 'running') void unlock();
    else reconcile();
  }
  document?.addEventListener('visibilitychange', onVisibility);
  return {
    unlock,
    update({ sceneIndex, mixToNext = 0, finished = false, paused: hold = false, ducked: lower = false }) {
      finale = finished;
      paused = hold;
      ducked = lower;
      weights.fill(0);
      const index = finished ? count - 1 : Math.max(0, Math.min(count - 1, sceneIndex | 0));
      const mix = finished ? 0 : Math.max(0, Math.min(1, mixToNext));
      // Preserve perceived volume at the midpoint of the crossfade.
      weights[index] = Math.cos(mix * Math.PI / 2);
      weights[(index + 1) % count] = Math.sin(mix * Math.PI / 2);
      reconcile();
    },
    get diagnostics() {
      return {
        unlocked: context?.state === 'running', finale, paused: Boolean(paused || document?.hidden),
        organLevel: +fairgroundOrganLevel.toFixed(3),
        scenes: cues.map(([file, semitones], index) => {
          const voice = voices.get(index);
          return { file, semitones, gain: +(voice?.level ?? 0).toFixed(3),
            playing: Boolean(voice?.ready && !voice.element.paused),
            loading: Boolean(voice?.pending), failed: Boolean(voice?.failed || unavailable.has(index)),
            seconds: +(voice?.element.currentTime ?? 0).toFixed(2) };
        }),
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      document?.removeEventListener('visibilitychange', onVisibility);
      for (const voice of voices.values()) {
        clearTimeout(voice.stopTimer);
        voice.element.pause();
        voice.element.removeAttribute('src');
        voice.element.load();
        voice.node.disconnect();
        voice.gain.disconnect();
      }
      context?.close()?.catch(() => {});
    },
  };
}
