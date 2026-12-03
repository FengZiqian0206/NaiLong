import assert from 'node:assert/strict';
import test from 'node:test';
import { createSceneMusic, setFairgroundOrganLevel } from './scene-music.js';

function audioHarness() {
  const elements = [];
  let deferNext = false, pending, failNext = false;
  class Audio extends EventTarget {
    paused = true;
    currentTime = 0;
    plays = 0;
    constructor() { super(); elements.push(this); }
    play() {
      this.plays++;
      if (failNext) {
        failNext = false;
        return Promise.reject(new Error('Needs a gesture'));
      }
      this.paused = false;
      if (!deferNext) return Promise.resolve();
      deferNext = false;
      return new Promise(resolve => { pending = resolve; });
    }
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  }
  class Context {
    state = 'suspended';
    currentTime = 0;
    destination = {};
    async resume() { this.state = 'running'; }
    async close() { this.state = 'closed'; }
    createGain() { return { gain: { value: 0, setTargetAtTime() {} }, connect() {}, disconnect() {} }; }
    createMediaElementSource() { return { connect() {}, disconnect() {} }; }
  }
  const document = new EventTarget();
  document.hidden = false;
  const music = createSceneMusic({ Audio, AudioContext: Context, document });
  return { elements, document, music, delayNext() { deferNext = true; },
    finishLoad() { pending(); }, rejectNext() { failNext = true; } };
}

const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const update = (music, sceneIndex, mixToNext = 0, extras) => music.update({ sceneIndex, mixToNext, ...extras });
const levels = music => music.diagnostics.scenes.map(scene => scene.gain);

test('music loads after a gesture, keeps the outgoing track during buffering and crossfades in both directions', async () => {
  const { music, elements, delayNext, finishLoad } = audioHarness();
  try {
    update(music, 0);
    assert.equal(elements.length, 0);
    const unlocked = music.unlock();
    assert.equal(elements[0].plays, 1, 'the first play call is made inside the gesture');
    assert.ok(await unlocked);
    await settle();
    assert.deepEqual(levels(music), [1, 0, 0, 0, 0, 0]);
    delayNext();
    update(music, 0, .5);
    assert.equal(music.diagnostics.scenes[1].loading, true);
    assert.deepEqual(levels(music), [1, 0, 0, 0, 0, 0]);
    finishLoad();
    await settle();
    assert.deepEqual(levels(music), [.707, .707, 0, 0, 0, 0]);
    update(music, 0, .25);
    assert.deepEqual(levels(music), [.924, .383, 0, 0, 0, 0]);
    assert.deepEqual(elements.map(element => element.plays), [1, 1]);
    assert.equal(elements[0].preservesPitch, false);
    assert.equal(elements[0].loop, true);
  } finally {
    music.dispose();
  }
});

test('six pitched versions share three files, with the garden playhead continuing through the finale', async () => {
  const { music, elements, document } = audioHarness();
  try {
    await music.unlock();
    for (let index = 0; index < 6; index++) {
      update(music, index);
      await settle();
      assert.equal(music.diagnostics.scenes[index].gain, 1);
    }
    assert.equal(new Set(elements.map(element => element.src)).size, 3);
    assert.equal(new Set(elements.map(element => element.defaultPlaybackRate)).size, 6);
    const garden = elements.at(-1);
    garden.currentTime = 13.4;
    update(music, 0, 0, { finished: true });
    assert.equal(music.diagnostics.finale, true);
    assert.equal(music.diagnostics.scenes[5].seconds, 13.4);
    assert.equal(garden.plays, 1);

    document.hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(garden.paused, true);
    assert.equal(music.diagnostics.paused, true);
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    assert.equal(garden.plays, 2);
    assert.equal(garden.currentTime, 13.4);
    assert.equal(garden.paused, false);
  } finally {
    music.dispose();
  }
});

test('fairground organ and musical interaction duck the bed, and a blocked autoplay retries only on unlock', async () => {
  const { music, elements, rejectNext } = audioHarness();
  try {
    update(music, 2);
    rejectNext();
    await music.unlock();
    await settle();
    update(music, 2);
    assert.equal(elements[0].plays, 1);
    await music.unlock();
    await settle();
    assert.equal(elements[0].plays, 2);
    assert.equal(music.diagnostics.scenes[2].gain, 1);
    setFairgroundOrganLevel(1);
    update(music, 2);
    assert.equal(music.diagnostics.scenes[2].gain, .2);
    setFairgroundOrganLevel(.5);
    update(music, 2);
    assert.equal(music.diagnostics.scenes[2].gain, .6);
    setFairgroundOrganLevel(0);
    update(music, 2, 0, { ducked: true });
    assert.equal(music.diagnostics.scenes[2].gain, .28);
    update(music, 2);
    assert.equal(music.diagnostics.scenes[2].gain, 1);
  } finally {
    setFairgroundOrganLevel(0);
    music.dispose();
  }
});
