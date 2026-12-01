import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../vendor/three.module.min.js';
import { createBackgroundDots } from './background-dots.js';
import { frameWholeRing } from './camera.js';
import { createParticlePushUniforms } from './particle-pulse.js';

test('rising and foreground grids cover rotated viewports throughout the overview pullback', () => {
  const canvas = { width: 1280 };
  const scene = new THREE.Scene();
  const push = createParticlePushUniforms();
  const update = createBackgroundDots(scene, canvas, push);
  const fields = scene.children.filter(field => field.material.uniforms?.fineCount);
  assert.deepEqual(fields.map(field => field.name), ['Rising particles', 'Foreground pigment particles']);
  for (const [w, h] of [[2560, 720], [1280, 720], [1080, 1080], [720, 1600]]) {
    canvas.width = w;
    canvas.height = h;
    for (const turn of [-2.4, -.78, 0, .81, 1.85]) {
      const pose = { x: 27.9, y: -146.3, angle: turn };
      for (let i = 0; i <= 24; i++) {
        const frame = frameWholeRing(pose, 40 * w / h, 40, i / 24, 0);
        push.particlePulseCount.value = i % 2;
        update(frame, 17 + i);
        assertRotatedCoverage(fields[0], frame, w, 2.55);
        assertRotatedCoverage(fields[1], frame, w, 12.5);
      }
    }
  }
});

function assertRotatedCoverage(field, frame, width, targetPixels) {
  const { uniforms } = field.material;
  const swap = uniforms.majorAxis.value.y === 1;
  const count = field.geometry.drawRange.count;
  assert.ok(count <= field.geometry.attributes.position.count);
  const fine = uniforms.fineCount.value;
  for (const [layout, spacing, active] of [
    [uniforms.fineLayout.value, uniforms.spacing.value, fine],
    [uniforms.coarseLayout.value, uniforms.spacing.value * Math.SQRT2, count - fine],
  ]) {
    if (!active) continue;
    assert.equal(layout.x * layout.y, active);
    const c = Math.cos(frame.angle), s = Math.sin(frame.angle);
    const camX = uniforms.center.value.x / spacing, camY = uniforms.center.value.y / spacing;
    const padding = uniforms.padding.value + uniforms.pushPadding.value / spacing - 2;
    for (const x of [-frame.viewWidth / 2, frame.viewWidth / 2]) {
      for (const y of [-frame.viewHeight / 2, frame.viewHeight / 2]) {
        const wx = (frame.x + c * x - s * y) / spacing;
        const wy = (frame.y + s * x + c * y) / spacing;
        const major = Math.floor(swap ? wy : wx);
        const minor = Math.floor(swap ? wx : wy);
        const rowCenter = Math.floor(camY + (major - camX) * uniforms.slope.value);
        assert.ok(Math.abs(major - Math.floor(camX)) + padding < layout.x / 2);
        assert.ok(Math.abs(minor - rowCenter) + padding < layout.y / 2);
      }
    }
    const pixelsPerCell = spacing * width / frame.viewWidth;
    assert.ok(pixelsPerCell > targetPixels / Math.SQRT2 && pixelsPerCell < targetPixels * 1.165 * Math.SQRT2);
  }
}

test('all four background particle layers share backdrop, clock, and pulse uniforms', () => {
  const scene = new THREE.Scene();
  const push = createParticlePushUniforms();
  const update = createBackgroundDots(scene, { width: 1280 }, push);
  update({ x: 20, y: 150, viewWidth: 44, viewHeight: 28, overviewBlend: .3 }, 23);
  const [capture, rising, plumes, vortices, foreground] = scene.children;
  assert.equal(scene.children.length, 5);
  assert.equal(capture.geometry.instanceCount, 0);
  assert.ok(capture.renderOrder < .5, 'capture runs before foreground props');
  assert.ok(rising.renderOrder < plumes.renderOrder && plumes.renderOrder < vortices.renderOrder);
  assert.ok(vortices.renderOrder < foreground.renderOrder);
  for (const { material, renderOrder } of [rising, plumes, vortices, foreground]) {
    assert.ok(renderOrder > 3, 'particle draws run after foreground props and actors');
    assert.equal(material.depthTest, false);
    assert.equal(material.uniforms.backdrop, rising.material.uniforms.backdrop);
    assert.equal(material.uniforms.seconds.value, 23);
    assert.equal(material.uniforms.overview.value, .3);
    for (const [name, uniform] of Object.entries(push)) assert.equal(material.uniforms[name], uniform);
    assert.match(material.vertexShader, /world \+= particlePush\(world\);/);
  }
});
