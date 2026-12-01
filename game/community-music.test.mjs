import test from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_NOTES, createMusicAudio } from './extension/community/music-audio.js';

function audioEnvironment({ suspended = false, delayedResume = false } = {}) {
  const instances = [];
  let resume;
  class AudioContext {
    constructor() {
      instances.push(this); this.state = suspended ? 'suspended' : 'running';
      this.currentTime = 4; this.destination = {}; this.oscillators = [];
    }
    resume() {
      if (delayedResume) return new Promise(resolve => { resume = () => { this.state = 'running'; resolve(); }; });
      this.state = 'running'; return Promise.resolve();
    }
    close() { this.state = 'closed'; return Promise.resolve(); }
    createOscillator() {
      const node = { frequency: { setValueAtTime(value) { node.hz = value; } },
        starts: [], stops: [], connect() {}, disconnect() { node.disconnected = true; },
        start(time) { node.starts.push(time); }, stop(time) { node.stops.push(time); } };
      this.oscillators.push(node); return node;
    }
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {},
        cancelScheduledValues() {}, setTargetAtTime() {} }, connect() {}, disconnect() {} };
    }
  }
  return { AudioContext, instances, finishResume() { resume(); } };
}

test('community music starts no audio before a gesture, then supports all six pitches and overlapping repeats', async () => {
  const env = audioEnvironment(), audio = createMusicAudio(env);
  assert.equal(env.instances.length, 0);
  for (let index = 0; index < 6; index++) assert.equal(await audio.play(index), true);
  assert.equal(await audio.play(0), true);
  assert.equal(env.instances.length, 1);
  const nodes = env.instances[0].oscillators;
  assert.equal(nodes.length, 21);
  assert.deepEqual(nodes.filter((_, i) => i % 3 === 0).map(node => node.hz),
    [...MUSIC_NOTES.map(note => note.frequency), MUSIC_NOTES[0].frequency]);
  assert.ok(nodes.every(node => node.stops.length === 1), 'later notes leave earlier decays intact');
  nodes.forEach(node => node.onended());
  assert.ok(nodes.every(node => node.disconnected));
  audio.dispose();
});

test('closing cancels a pending audio unlock and reopening can play again', async () => {
  const env = audioEnvironment({ suspended: true, delayedResume: true });
  const audio = createMusicAudio(env), pending = audio.play(2);
  audio.stop(); env.finishResume();
  assert.equal(await pending, false);
  assert.equal(env.instances[0].oscillators.length, 0);
  assert.equal(await audio.play(2), true);
  audio.stop();
  assert.ok(env.instances[0].oscillators.every(node => node.stops.at(-1) === 4.06));
  audio.dispose(); audio.dispose();
  assert.equal(env.instances[0].state, 'closed');
  assert.equal(await audio.play(2), false);
});

test('invalid notes and unavailable audio fail without creating a context', async () => {
  const env = audioEnvironment(), audio = createMusicAudio(env);
  for (const value of [-1, 6, null, '1', NaN]) assert.equal(await audio.play(value), false);
  assert.equal(env.instances.length, 0);
  assert.equal(await createMusicAudio({ AudioContext: null }).play(0), false);
});
