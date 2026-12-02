// Four-bar original pieces. Each melody entry is a MIDI note on an eighth-note
// pulse: "-" sustains the preceding note, "." leaves room for the accompaniment.
const pieces = {
  exploration: {
    bpm: 108, beats: 4, roots: [50, 55, 52, 57], minor: [false, false, true, false], voice: 'flute', backing: 'pluck',
    melody: '74 - . 76 78 - 81 . | 79 - 74 . 71 - 74 . | 76 . 79 83 - 81 79 . | 76 - 73 . 69 - . .',
  },
  narrative: {
    bpm: 79, beats: 3, roots: [57, 53, 48, 55], minor: [true, false, false, false], voice: 'glass', backing: 'harp',
    melody: '. 76 81 - 83 84 | 81 - 77 - . 76 | 79 - 76 74 72 - | 74 - 71 - . .',
  },
  challenge: {
    bpm: 100, beats: 4, roots: [51, 56, 48, 58], minor: [false, false, true, false], voice: 'horn', backing: 'march',
    melody: '63 - . 67 70 - 75 - | 72 - 68 . 70 - . . | 67 67 70 - 72 - 75 79 | 77 - 74 - 70 - . .',
  },
  collection: {
    bpm: 116, beats: 4, roots: [53, 50, 55, 48], minor: [false, true, true, false], voice: 'mallet', backing: 'pluck',
    melody: '69 . 72 . 77 76 72 . | 69 . 65 69 . 72 - . | 70 . 74 . 79 77 74 . | 72 67 . 64 . 67 72 .',
  },
  brotherhood: {
    bpm: 72, beats: 4, roots: [50, 55, 52, 57], minor: [false, false, true, false], voice: 'piano', backing: 'harp',
    melody: '. . 66 - 69 - 73 - | 71 - - . 67 - 66 . | 64 - 67 71 - - 69 . | 64 . 61 - 62 - - .',
  },
  competition: {
    bpm: 138, beats: 4, roots: [42, 42, 45, 47], minor: [true, true, false, true], voice: 'reed', backing: 'drive',
    melody: '. 66 69 . 73 - 69 71 | . 73 76 . 73 71 69 . | . 69 73 . 76 - 73 76 | 78 76 74 . 71 - . .',
  },
  sensation: {
    bpm: 127, beats: 4, roots: [48, 53, 50, 55], minor: [false, false, true, false], voice: 'glass', backing: 'bounce',
    melody: '72 . 79 76 . 84 . 79 | 81 77 . 72 . 77 81 . | 74 . 81 77 . 86 84 . | 83 . 79 74 . 71 74 .',
  },
  leisure: {
    bpm: 67, beats: 3, roots: [53, 58, 55, 48], minor: [false, false, true, false], voice: 'flute', backing: 'harp',
    melody: '69 - - 67 65 . | 65 - 62 - . . | . 67 70 - 69 . | 67 - 64 - . .',
  },
};

// Relative amplitudes of each harmonic, a short attack and a natural release.
const timbres = {
  flute:  [[1, .12, .06],        .075, .16],
  glass:  [[1, .12, .02, .15],   .009, .37],
  horn:   [[1, .54, .32, .15],   .065, .11],
  mallet: [[1, .10, .24, .05],   .006, .14],
  piano:  [[1, .32, .14, .07],   .010, .27],
  reed:   [[1, .12, .42, .10],   .028, .06],
  bass:   [[1, .20],             .018, .09],
  pluck:  [[1, .15, .13],        .008, .16],
};

function note(ctx, bus, voice, pitch, when, length, volume) {
  const [partials, attack, release] = timbres[voice];
  const plucked = ['piano', 'pluck', 'glass', 'mallet'].includes(voice);
  const end = when + length + release;
  const frequency = 440 * 2 ** ((pitch - 69) / 12);
  partials.forEach((strength, index) => {
    const tone = ctx.createOscillator();
    const amp = ctx.createGain();
    const peak = strength * volume;
    tone.frequency.value = frequency * (index + 1);
    amp.gain.setValueAtTime(.00001, when);
    amp.gain.exponentialRampToValueAtTime(peak, when + attack);
    amp.gain.exponentialRampToValueAtTime(peak * (plucked ? .18 : .78), when + Math.max(length, attack + .01));
    amp.gain.exponentialRampToValueAtTime(.00001, end);
    tone.connect(amp).connect(bus);
    tone.start(when);
    tone.stop(end + .005);
  });
}

function drum(ctx, bus, when, kick) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = kick ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(kick ? 115 : 2750, when);
  osc.frequency.exponentialRampToValueAtTime(kick ? 43 : 1450, when + .09);
  env.gain.setValueAtTime(kick ? .15 : .018, when);
  env.gain.exponentialRampToValueAtTime(.00001, when + (kick ? .18 : .055));
  osc.connect(env).connect(bus);
  osc.start(when);
  osc.stop(when + .19);
}

async function renderPiece(piece) {
  const Constructor = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  const beat = 60 / piece.bpm;
  const half = beat / 2;
  const duration = beat * piece.beats * piece.roots.length;
  const sampleRate = 32000;
  const loopSamples = Math.round(duration * sampleRate);
  const ctx = new Constructor(1, loopSamples + sampleRate, sampleRate);
  const bus = ctx.createGain();
  const delay = ctx.createDelay(1);
  const echo = ctx.createGain();
  bus.connect(ctx.destination);
  delay.delayTime.value = half * .75;
  echo.gain.value = .13;
  bus.connect(delay).connect(echo).connect(ctx.destination);

  const steps = piece.melody.split(/[\s|]+/);
  steps.forEach((token, i) => {
    if (token === '.' || token === '-') return;
    let size = 1;
    while (steps[i + size] === '-') size++;
    note(ctx, bus, piece.voice, Number(token), i * half, half * (size - .12), .15);
  });
  piece.roots.forEach((root, bar) => {
    const chord = [root, root + (piece.minor[bar] ? 3 : 4), root + 7, root + 12];
    const start = bar * piece.beats * beat;
    for (let step = 0; step < piece.beats * 2; step++) {
      const when = start + step * half;
      if (step === 0 || (piece.beats === 4 && step === 4)) {
        note(ctx, bus, 'bass', root - (step === 0 ? 12 : 5), when, beat * .82, .12);
      }
      if (piece.backing === 'harp' || step % 2 === 1) {
        const chordIndex = [0, 2, 1, 3, 2, 1, 3, 2][step];
        note(ctx, bus, 'pluck', chord[chordIndex] + (piece.backing === 'harp' ? 12 : 0), when, half * .8, .078);
      }
      if (['drive', 'march', 'bounce'].includes(piece.backing)) {
        if (step % 4 === 0) drum(ctx, bus, when, true);
        else if (step % 2 === 0 || piece.backing === 'drive') drum(ctx, bus, when, false);
      }
    }
  });
  const rendered = await ctx.startRendering();
  // Wrap short releases and echoes around the loop boundary.
  const samples = rendered.getChannelData(0);
  for (let i = 0; i < samples.length - loopSamples; i++) samples[i] += samples[loopSamples + i];
  return { rendered, end: loopSamples / sampleRate };
}

let context, current, youtubeAPI;
const cached = new Map();
const localThemeGain = .24;
const videoThemeVolume = 19;

function updateLocalVolume(session, audible) {
  session.localAudible = audible;
  if (session.gain) session.gain.gain.value = audible ? localThemeGain : 0;
}

async function playLocal(session, key) {
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio) return;
  context ??= new Audio();
  const resumed = context.resume();
  if (!cached.has(key)) {
    // Keep at most two rendered arrangements in memory.
    if (cached.size >= 2) cached.delete(cached.keys().next().value);
    const rendering = renderPiece(pieces[key]);
    cached.set(key, rendering);
    rendering.catch(() => { if (cached.get(key) === rendering) cached.delete(key); });
  }
  const [, { rendered, end }] = await Promise.all([resumed, cached.get(key)]);
  if (current !== session) return;
  const source = context.createBufferSource();
  const gain = context.createGain();
  session.source = source;
  session.gain = gain;
  updateLocalVolume(session, session.localAudible);
  source.buffer = rendered;
  source.loop = true;
  source.loopEnd = end;
  source.connect(gain).connect(context.destination);
  source.start();
}

function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeAPI) return youtubeAPI;
  youtubeAPI = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    const script = document.createElement('script');
    const timeout = window.setTimeout(() => finish(false), 12000);
    function finish(ok) {
      window.clearTimeout(timeout);
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
      if (ok) resolve(window.YT);
      else { script.remove(); reject(new Error('YouTube player unavailable')); }
    }
    function ready() {
      finish(Boolean(window.YT?.Player));
      if (typeof previous === 'function') previous();
    }
    window.onYouTubeIframeAPIReady = ready;
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => finish(false);
    document.head.append(script);
  }).catch(error => { youtubeAPI = null; throw error; });
  return youtubeAPI;
}

const chorus = { videoId: 'RgKAFK5djSk', startSeconds: 173, endSeconds: 201 };

function removePlayer(session) {
  clearTimeout(session.playerTimer);
  session.observer?.disconnect();
  session.player?.destroy();
  session.player = null;
  if (session.mount) {
    session.mount.replaceChildren();
    session.mount.hidden = true;
  }
}

async function playCompanionVideo(session) {
  const { mount } = session;
  if (!mount || !navigator.onLine || !/^https?:$/.test(location.protocol)) return;
  const YT = await loadYouTube();
  if (session !== current || !mount.isConnected) return;
  const host = document.createElement('div');
  mount.hidden = false;
  if (mount.getBoundingClientRect().width < 200) { mount.hidden = true; return; }
  mount.append(host);
  function fallback() {
    if (session !== current) return;
    removePlayer(session);
    updateLocalVolume(session, true);
  }
  function watchdog() {
    clearTimeout(session.playerTimer);
    session.playerTimer = setTimeout(fallback, 7000);
  }
  watchdog();
  session.player = new YT.Player(host, {
    width: '100%', height: 201, videoId: chorus.videoId,
    playerVars: { playsinline: 1, origin: location.origin, start: chorus.startSeconds, end: chorus.endSeconds },
    events: {
      onError: fallback,
      onAutoplayBlocked() {
        if (session !== current || !session.player) return;
        clearTimeout(session.playerTimer);
        // Keep YouTube's own play button available for a fresh user gesture.
        updateLocalVolume(session, true);
      },
      onReady({ target }) {
        if (session !== current || target !== session.player) return;
        clearTimeout(session.playerTimer);
        target.getIframe().title = 'See You Again · Wiz Khalifa ft. Charlie Puth';
        target.setVolume(videoThemeVolume);
        // A below-the-fold player waits until at least half of it is visible.
        session.observer = new IntersectionObserver(entries => {
          if (!entries.some(entry => entry.intersectionRatio >= .5) || session !== current) return;
          session.observer.disconnect();
          updateLocalVolume(session, false);
          watchdog();
          target.playVideo();
        }, { threshold: .5 });
        session.observer.observe(target.getIframe());
      },
      onStateChange({ data, target }) {
        if (session !== current || target !== session.player) return;
        if (data === YT.PlayerState.PLAYING || data === YT.PlayerState.PAUSED) {
          clearTimeout(session.playerTimer);
          session.observer?.disconnect();
          updateLocalVolume(session, false);
        } else if (data === YT.PlayerState.ENDED) {
          target.loadVideoById(chorus);
        }
      },
    },
  });
}

export function stopEndingTheme() {
  const session = current;
  current = null;
  if (!session) return;
  session.source?.stop();
  session.source?.disconnect();
  session.gain?.disconnect();
  removePlayer(session);
  window.removeEventListener('pagehide', stopEndingTheme);
}

export function playEndingTheme(key, playerMount) {
  stopEndingTheme();
  if (!Object.hasOwn(pieces, key)) return;
  const session = { mount: playerMount, localAudible: true };
  current = session;
  window.addEventListener('pagehide', stopEndingTheme, { once: true });
  // Start from the detail click to retain the browser's audio activation.
  void playLocal(session, key).catch(() => {});
  if (key === 'brotherhood') {
    void playCompanionVideo(session).catch(() => {
      if (current === session) { removePlayer(session); updateLocalVolume(session, true); }
    });
  }
}
