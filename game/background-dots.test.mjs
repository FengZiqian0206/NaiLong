import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../vendor/three.module.min.js';
import { createBackgroundDots } from './background-dots.js';
import { frameWholeRing } from './camera.js';

test('both particle grids cover every rotated viewport corner throughout the overview pullback', () => {
  const canvas = { width: 1280 };
  const scene = new THREE.Scene();
  const update = createBackgroundDots(scene, canvas);
  const field = scene.children[0];
  const uniforms = field.material.uniforms;
  for (const [w, h] of [[2560, 720], [1280, 720], [1080, 1080], [720, 1600]]) {
    canvas.width = w;
    for (const turn of [-2.4, -.78, 0, .81, 1.85]) {
      const pose = { x: 27.9, y: -146.3, angle: turn };
      for (let i = 0; i <= 24; i++) {
        const frame = frameWholeRing(pose, 40 * w / h, 40, i / 24, 0);
        update(frame, 17 + i);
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
          for (const x of [-frame.viewWidth / 2, frame.viewWidth / 2]) {
            for (const y of [-frame.viewHeight / 2, frame.viewHeight / 2]) {
              const wx = (frame.x + c * x - s * y) / spacing;
              const wy = (frame.y + s * x + c * y) / spacing;
              const major = Math.floor(swap ? wy : wx);
              const minor = Math.floor(swap ? wx : wy);
              const rowCenter = Math.floor(camY + (major - camX) * uniforms.slope.value);
              assert.ok(Math.abs(major - Math.floor(camX)) + 16 < layout.x / 2);
              assert.ok(Math.abs(minor - rowCenter) + 16 < layout.y / 2);
            }
          }
          const pixelsPerCell = spacing * w / frame.viewWidth;
          assert.ok(pixelsPerCell > 2.5 && pixelsPerCell < 5.2);
        }
      }
    }
  }
});
