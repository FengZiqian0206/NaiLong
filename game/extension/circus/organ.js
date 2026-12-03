import { setFairgroundOrganLevel } from '../../scene-music.js?v=20261203-bgm';

// A small, original waltz played by a simulated fairground organ.
const lead = [69, 74, 77, 76, 72, 69, 70, 74, 77, 81, 79, 76,
  74, 77, 81, 82, 81, 77, 76, 73, 69, 74, 69, 65];
const bass = [50, 48, 46, 45, 50, 43, 45, 50];
const third = [65, 64, 62, 61, 65, 62, 61, 65];
const beat = 0.30;
const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

export function createOrgan(doc) {
  let audio, master, next = 0, step = 0;
  let volume = 0;
  const win = doc.defaultView;

  function unlock() {
    if (!audio) {
      const Audio = win.AudioContext || win.webkitAudioContext;
      if (!Audio) return;
      try {
        audio = new Audio();
        master = audio.createGain();
        master.gain.value = 0;
        master.connect(audio.destination);
      } catch { return; }
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }

  // A browser can require an actual key or touch before it accepts Web Audio.
  doc.addEventListener('pointerdown', unlock, true);
  doc.addEventListener('keydown', unlock, true);

  function note(midi, time, duration, level, shape, detune = 0) {
    const pipe = audio.createOscillator();
    const envelope = audio.createGain();
    pipe.type = shape;
    pipe.frequency.value = frequency(midi);
    pipe.detune.value = detune;
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(level, time + 0.022);
    envelope.gain.exponentialRampToValueAtTime(level * 0.48, time + duration * 0.63);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    pipe.connect(envelope);
    envelope.connect(master);
    pipe.onended = () => { pipe.disconnect(); envelope.disconnect(); };
    pipe.start(time);
    pipe.stop(time + duration + 0.01);
  }

  function update(gain) {
    if (!audio || audio.state !== 'running') {
      setFairgroundOrganLevel(0);
      return;
    }
    const now = audio.currentTime;
    gain = doc.hidden ? 0 : gain;
    if (Math.abs(gain - volume) > 0.002 || gain === 0 && volume !== 0) {
      volume = gain;
      setFairgroundOrganLevel(gain);
      master.gain.setTargetAtTime(gain * 0.24, now, 0.15);
    }
    if (gain < 0.002) {
      next = 0;
      step = 0;
      return;
    }
    if (next < now) next = now + 0.015;
    while (next < now + 0.14) {
      const measure = Math.floor(step / 3) % bass.length;
      const key = lead[step % lead.length];
      note(key, next, beat * 1.08, 0.37, 'triangle');
      note(key + 12, next, beat * 0.76, 0.06, 'sine', 5);
      if (step % 3 === 0) note(bass[measure], next, beat * 1.8, 0.26, 'triangle');
      else {
        note(third[measure], next, beat * 0.65, 0.12, 'sine');
        note(third[measure] + 3, next, beat * 0.65, 0.06, 'sine');
      }
      step++;
      next += beat;
    }
  }

  function suspendHidden() { if (doc.hidden) update(0); }
  doc.addEventListener('visibilitychange', suspendHidden);
  return { update, unlock, dispose() {
    doc.removeEventListener('pointerdown', unlock, true);
    doc.removeEventListener('keydown', unlock, true);
    doc.removeEventListener('visibilitychange', suspendHidden);
    setFairgroundOrganLevel(0);
    if (audio) audio.close().catch(() => {});
  } };
}
