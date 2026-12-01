import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color, Scene } from '../vendor/three.module.min.js';
import { createParticlePulse } from './particle-pulse.js';

test('world-space pulse sources overlap, expire, and clear across the particle layers', () => {
  const scene = new Scene();
  const pulse = createParticlePulse(scene);
  const { particlePulseCount, particlePulseState } = pulse.uniforms;
  const [waves, sparks] = scene.children;
  assert.equal(waves.visible, false);
  assert.equal(sparks.visible, false);

  const pigment = new Color('#f65de5');
  for (let i = 0; i < 7; i++) {
    pulse.trigger({ x: i * 3, y: -21 }, 2 + i / 8, pigment);
  }
  pigment.set('#ffffff');
  assert.equal(pulse.diagnostics.triggerCount, 7);
  assert.deepEqual(pulse.diagnostics.lastOrigin, { x: 18, y: -21 });
  assert.equal(particlePulseCount.value, 5);
  assert.deepEqual(particlePulseState.value[0].toArray().slice(0, 3), [6, -21, .5]);
  assert.equal(waves.material.uniforms.pulsePigments.value[4].getHexString(), 'f65de5');
  assert.equal(waves.geometry.instanceCount, 5);
  assert.equal(sparks.geometry.instanceCount, 5);

  pulse.update(2.75 + pulse.diagnostics.lifetime - .01);
  assert.equal(particlePulseCount.value, 1);
  assert.deepEqual(particlePulseState.value[0].toArray().slice(0, 2), [18, -21]);
  pulse.update(2.75 + pulse.diagnostics.lifetime + .01);
  assert.equal(particlePulseCount.value, 0);
  assert.equal(sparks.visible, false);
  pulse.reset();
  assert.equal(pulse.diagnostics.lastOrigin, null);
  assert.equal(pulse.diagnostics.triggerCount, 0);
  assert.equal(waves.geometry.instanceCount, 0);
});
