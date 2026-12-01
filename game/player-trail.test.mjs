import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color, Scene } from '../vendor/three.module.min.js';
import { createPlayerTrail } from './player-trail.js';

const playerAt = (x, respawnId = 0) => ({ x, y: 12, nx: 0, ny: 1, respawnId });
const color = new Color('#ffad95');

test('moving deposits a world-space trail with outward drift, lift, and a five-second hold', () => {
  const scene = new Scene();
  const trail = createPlayerTrail(scene, .62);
  const [mesh] = scene.children;
  const { life, position, drift } = mesh.geometry.attributes;

  trail.update(.5, { player: playerAt(0), color });
  assert.ok(trail.diagnostics.aura >= 40, 'an idle avatar emits a dense cloud');
  assert.equal(trail.diagnostics.settled, 0);
  trail.update(.05, { player: playerAt(.95), moving: true, color });
  const indices = Array.from({ length: mesh.geometry.drawRange.count }, (_, i) => i)
    .filter(i => life.getY(i) > 5);
  const [sample] = indices;
  assert.ok(Number.isInteger(sample));
  const anchor = [position.getX(sample), position.getY(sample)];
  const destinationOffset = [drift.getX(sample), drift.getY(sample)];
  assert.ok(indices.some(i => drift.getX(i) < -.15));
  assert.ok(indices.some(i => drift.getX(i) > .15));
  assert.ok(indices.some(i => drift.getY(i) < -.15));
  assert.ok(indices.some(i => drift.getY(i) > .7), 'some points travel further upward');
  const count = trail.diagnostics.settled;
  assert.ok(count >= 14, 'several points fill the world-space segment');

  trail.update(4.99);
  assert.equal(trail.diagnostics.settled, count);
  assert.equal(trail.diagnostics.fading, 0);
  assert.equal(trail.diagnostics.aura, 0);
  trail.update(.02, { player: playerAt(30, 1), moving: true, color });
  assert.equal(trail.diagnostics.settled, 0, 'a respawn does not bridge across the map');
  assert.equal(trail.diagnostics.fading, count);
  assert.deepEqual([position.getX(sample), position.getY(sample)], anchor);
  assert.deepEqual([drift.getX(sample), drift.getY(sample)], destinationOffset);
  trail.update(1.31);
  assert.equal(trail.diagnostics.fading, 0);
  assert.equal(mesh.visible, false);
});

test('the pool remains bounded on a sustained run and clears when restarting', () => {
  const scene = new Scene(), trail = createPlayerTrail(scene, .62);
  const [mesh] = scene.children;
  for (let i = 0; i < 740; i++) {
    trail.update(1 / 60, { player: playerAt(i * .2), moving: true, color });
  }
  assert.equal(mesh.geometry.drawRange.count, mesh.geometry.attributes.position.count);
  assert.ok(trail.diagnostics.settled > 1500);
  assert.ok(trail.diagnostics.fading > 300);
  trail.reset();
  assert.deepEqual(trail.diagnostics, { aura: 0, settled: 0, fading: 0 });
  assert.equal(mesh.geometry.drawRange.count, 0);
  assert.equal(mesh.visible, false);
});
