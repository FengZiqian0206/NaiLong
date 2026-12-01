import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OrthographicCamera, Scene } from '../vendor/three.module.min.js';
import { createPainterlyPass } from './painterly-pass.js';

test('the fixed filter restores legacy settings, including disabled, and handles unavailable storage', () => {
  let saved = JSON.stringify({ paintAmount: 32, brushSize: 127, edgeAmount: 0, toneAmount: 54, grainAmount: 149 });
  globalThis.window = {
    localStorage: {
      getItem(key) {
        assert.equal(key, 'nailong-paint-settings');
        if (saved instanceof Error) throw saved;
        return saved;
      },
    },
  };
  let uniforms;
  const renderer = {
    extensions: { has: () => false },
    getDrawingBufferSize: size => size.set(1280, 720),
    setRenderTarget() {},
    render(scene) {
      uniforms = scene.children[0]?.material.uniforms;
    },
  };
  const camera = new OrthographicCamera(-24, 24, 14, -14);
  try {
    const pass = createPainterlyPass(renderer);
    pass.resize();
    pass.render(new Scene(), camera, { x: 4, y: 7 }, .62);
    assert.deepEqual(
      ['paintAmount', 'brushSize', 'edgeAmount', 'toneAmount', 'grainAmount'].map(key => uniforms[key].value),
      [.32, 1.27, 0, .54, 1.49],
    );
    assert.equal(uniforms.strokeVisibility.value, 1);
    assert.deepEqual(uniforms.playerFocus.value.toArray(), [4, 7, .62]);

    camera.top = 190;
    camera.bottom = -190;
    camera.left = -325;
    camera.right = 325;
    pass.render(new Scene(), camera, { x: 4, y: 7 }, .62);
    assert.equal(uniforms.strokeVisibility.value, 0);
    assert.equal(uniforms.playerFocus.value.z, 0);

    saved = '{"paintAmount":0}';
    assert.equal(createPainterlyPass(renderer), null);

    for (saved of [null, '[malformed', new Error('Storage disabled')]) {
      createPainterlyPass(renderer).render(new Scene(), camera);
      assert.equal(uniforms.paintAmount.value, .25);
    }
  } finally {
    delete globalThis.window;
  }
});
