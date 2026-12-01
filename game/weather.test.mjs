import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from '../vendor/three.module.min.js';
import { createWeather } from './weather.js';

const frame = { x: 0, y: 0, angle: 0, progress: .25, viewWidth: 64, viewHeight: 36 };
const delta = 1 / 60;

test('connectors interpolate rain density and tint, including from garden back to home', () => {
  const scene = new Scene();
  const update = createWeather(scene);
  const rainColor = scene.children[0].material.uniforms.rainColor.value;
  const settle = (sceneIndex, mixToNext = 0) => {
    let state;
    for (let i = 0; i < 180; i++) state = update({ sceneIndex, mixToNext, delta, frame });
    return { rain: state.rain, color: rainColor.clone() };
  };
  for (let i = 0; i < 6; i++) {
    const left = settle(i);
    const middle = settle(i, .5);
    const end = settle(i, 1);
    const right = settle((i + 1) % 6);
    assert(middle.rain > .10, `connector ${i + 1} stays rainy`);
    assert(Math.abs(middle.rain - (left.rain + right.rain) / 2) < 1e-8);
    assert(Math.abs(end.rain - right.rain) < 1e-8);
    assert.notEqual(left.color.getHexString(), right.color.getHexString());
    assert.equal(middle.color.getHexString(), left.color.clone().lerp(right.color, .5).getHexString());
    assert.equal(end.color.getHexString(), right.color.getHexString());
  }
});

test('thunder keeps charging across storm boundaries and clears with the overview', () => {
  const scene = new Scene();
  const update = createWeather(scene);
  const strikes = [];
  const firstTickInConnector = 96;
  const firstTickInStation = 120;
  for (let tick = 0; tick < 435; tick++) {
    const sceneIndex = tick < firstTickInStation ? 3 : 4;
    const mixToNext = tick >= firstTickInConnector && tick < firstTickInStation ? .5 : 0;
    const state = update({ sceneIndex, mixToNext, delta, frame });
    if (state.strike) strikes.push(tick);
  }
  assert.equal(strikes.length, 2);
  assert(strikes[0] >= firstTickInConnector && strikes[0] < firstTickInStation);
  assert((strikes[1] - strikes[0]) * delta >= 3.6 && (strikes[1] - strikes[0]) * delta < 5.4);
  assert.deepEqual(update({ sceneIndex: 4, delta, hidden: true, frame }),
    { rain: 0, wind: 0, flash: 0, storm: false, strike: false });
  assert(scene.children.every(mesh => !mesh.visible));
  assert.equal(update({ sceneIndex: 4, delta, frame }).strike, false);
});
