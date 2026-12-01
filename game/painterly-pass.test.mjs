import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OrthographicCamera, Scene } from '../vendor/three.module.min.js';
import { createPainterlyPass } from './painterly-pass.js';
import { createSpaceWarp } from './space-warp.js';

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

test('the world-anchored ripples overlap and render when the saved paint amount is zero', () => {
  globalThis.window = { localStorage: { getItem: () => '{"paintAmount":0}' } };
  const scene = new Scene();
  const camera = new OrthographicCamera(-24, 24, 14, -14);
  let draws = [], uniforms;
  const renderer = {
    extensions: { has: () => false },
    getDrawingBufferSize: size => size.set(1280, 720),
    setRenderTarget() {},
    render(drawnScene) {
      draws.push(drawnScene);
      uniforms = drawnScene.children[0]?.material.uniforms;
    },
  };
  try {
    const spaceWarp = createSpaceWarp();
    const pass = createPainterlyPass(renderer, { spaceWarp });
    pass.resize();
    assert.equal(pass.paintEnabled, false);
    pass.render(scene, camera);
    assert.deepEqual(draws, [scene]);

    const player = { x: 4, y: 7, nx: 0, ny: 1 };
    spaceWarp.trigger('jump', player, 5);
    player.x = 6;
    spaceWarp.trigger('doubleJump', player, 5.12);
    spaceWarp.update(5.2);
    draws = [];
    pass.render(scene, camera, player, .62);
    assert.equal(draws.length, 2);
    assert.equal(uniforms.paintAmount.value, 0);
    assert.equal(uniforms.spaceWarpCount.value, 2);
    assert.deepEqual(uniforms.spaceWarpStates.value.slice(0, 2).map(state => [state.x, state.y]), [[4, 7], [6, 7]]);
    assert.deepEqual(uniforms.playerFocus.value.toArray(), [6, 7, .62]);
    assert.equal(spaceWarp.diagnostics.lastKind, 'doubleJump');

    spaceWarp.update(5.43);
    assert.equal(spaceWarp.diagnostics.activeCount, 1);
    spaceWarp.reset();
    assert.equal(uniforms.spaceWarpCount.value, 0);
    assert.equal(spaceWarp.diagnostics.lastOrigin, null);
    draws = [];
    pass.render(scene, camera);
    assert.deepEqual(draws, [scene]);
  } finally {
    delete globalThis.window;
  }
});
