// A pentatonic music-box voice. No recordings or audio downloads are needed.
export const MUSIC_NOTES = Object.freeze([
  Object.freeze({ name: 'Do', frequency: 261.625565 }),
  Object.freeze({ name: 'Re', frequency: 293.664768 }),
  Object.freeze({ name: 'Mi', frequency: 329.627557 }),
  Object.freeze({ name: 'Sol', frequency: 391.995436 }),
  Object.freeze({ name: 'La', frequency: 440 }),
  Object.freeze({ name: '高音 Do', frequency: 523.251131 }),
]);

export function createMusicAudio({
  AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext,
} = {}) {
  let context = null, disposed = false, generation = 0;
  const voices = new Set();

  async function play(index) {
    if (disposed || !Number.isInteger(index) || !MUSIC_NOTES[index] || !AudioContext) return false;
    const requestGeneration = generation;
    try {
      // Called only from a player's note click/keypress, so audio is unlocked by
      // that gesture rather than by the level loading in the background.
      context ??= new AudioContext();
      if (context.state === 'suspended') await context.resume();
      if (disposed || requestGeneration !== generation || context.state !== 'running') return false;
      const start = context.currentTime;
      const voice = { parts: [], ended: 0 };
      voices.add(voice);
      for (const [ratio, volume, decay] of [[1, .12, 1.65], [2, .023, .85], [3, .007, .48]]) {
        const oscillator = context.createOscillator(), gain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(MUSIC_NOTES[index].frequency * ratio, start);
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + .012);
        gain.gain.exponentialRampToValueAtTime(.0001, start + decay);
        oscillator.connect(gain); gain.connect(context.destination);
        voice.parts.push({ oscillator, gain });
        oscillator.onended = () => {
          oscillator.disconnect(); gain.disconnect();
          if (++voice.ended === voice.parts.length) voices.delete(voice);
        };
        oscillator.start(start); oscillator.stop(start + decay + .025);
      }
      return true;
    } catch {
      // A browser's audio restriction must never prevent closing the activity.
      return false;
    }
  }

  function stop() {
    generation++;
    if (!context || context.state === 'closed') return;
    const now = context.currentTime;
    for (const voice of voices) for (const { oscillator, gain } of voice.parts) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(.0001, now, .012);
        oscillator.stop(now + .06);
      } catch { /* A naturally ended voice is already silent. */ }
    }
    voices.clear();
  }

  function dispose() {
    if (disposed) return;
    stop(); disposed = true;
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  }

  return { play, stop, dispose };
}
