import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from '../vendor/three.module.min.js';
import { addArtwork } from './artwork.js';
import { PANELS, worldAt } from './scenes.js';
import { WORLD } from './world.js';

const viewAt = s => ({ ...worldAt(s, 8), angle: -s / WORLD.ringRadius });
const settle = () => new Promise(resolve => setImmediate(resolve));

test('only nearby artwork is loaded, distant strips are disposed and revisited strips are rebuilt', async t => {
  const requests = [];
  let finishBridge;
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async url => {
    const name = new URL(url).pathname.split('/').at(-1);
    const texture = new THREE.Texture({ width: 2172, height: 886 });
    texture.name = name;
    const entry = { name, disposed: false };
    requests.push(entry);
    texture.addEventListener('dispose', () => { entry.disposed = true; });
    if (name === 'transition-1-2.jpg' && !finishBridge) {
      await new Promise(resolve => { finishBridge = resolve; });
    }
    return texture;
  });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const night = {value: 0};
  const update = await addArtwork(scene, viewAt(50), 20, 24, {night});
  const move = (s, width = 20) => {
    const view = viewAt(s);
    update(view.progress, view, width, 24);
  };
  const visible = () => scene.children.filter(mesh => mesh.visible).map(mesh => mesh.material.uniforms.art?.value.name);
  const home = 'level1-pickups-clean.png';
  assert.deepEqual(requests.map(r => r.name), [home, 'level1_mask.jpg']);
  assert.deepEqual(visible(), [home]);
  const background = scene.background.getHex();
  night.value = 1;
  move(50);
  assert.equal(scene.background.getHexString(), '182845');
  assert.equal(scene.children[0].material.uniforms.nightAmount, night);
  night.value = 0;
  move(50);
  assert.equal(scene.background.getHex(), background);

  move(76);
  assert.equal(requests.filter(r => r.name === 'transition-1-2.jpg').length, 1);
  move(76);
  assert.equal(requests.filter(r => r.name === 'transition-1-2.jpg').length, 1, 'reuse the pending preload');
  assert.deepEqual(visible(), [home]);

  const oldMesh = scene.children.find(mesh => mesh.visible);
  const freed = [];
  oldMesh.geometry.addEventListener('dispose', () => freed.push('geometry'));
  oldMesh.material.addEventListener('dispose', () => freed.push('material'));
  move(PANELS[3].start + 50);
  finishBridge();
  await settle();
  assert.deepEqual(visible(), ['level4.png']);
  assert.deepEqual(freed, ['geometry', 'material']);
  assert.ok(requests.filter(r => r.name !== 'level4.png').every(r => r.disposed), 'including the late bridge texture');
  assert.equal(scene.children.length, 1);

  move(76);
  await settle();
  assert.deepEqual(visible(), [home]);
  move(76, 100);
  assert.ok(visible().includes('transition-1-2.jpg'), 'zooming out reveals the prefetched bridge');
  move(76);
  assert.deepEqual(visible(), [home]);
  assert.equal(requests.filter(r => r.name === 'transition-1-2.jpg').length, 2);
  move(PANELS[1].start);
  await settle();
  assert.ok(visible().includes('transition-1-2.jpg') && visible().includes('level2-badges-clean.png'), 'both sides of the seam render');
  move(0);
  await settle();
  assert.ok(visible().includes(home) && visible().includes(undefined), 'the closing strip wraps to scene 1');
  assert.equal(scene.children.find(mesh=>mesh.renderOrder===-3).material.uniforms.closingAmount.value,0,
    'local framing preserves the starting artwork');
});

test('overview preloads each distant illustration once and holds the ring until local framing resumes', async t => {
  const requests = [];
  let finishGarden;
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async url => {
    const name = new URL(url).pathname.split('/').at(-1);
    requests.push(name);
    if (name === 'level6.png') await new Promise(resolve => { finishGarden = resolve; });
    const texture = new THREE.Texture({ width: 2172, height: 724 });
    texture.name = name;
    return texture;
  });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const view = viewAt(50);
  const update = await addArtwork(scene, view, 20, 24);
  const overview = update(view.progress, view, 20, 24, true);
  assert.equal(update(view.progress, view, 20, 24, true), overview, 'reuse the in-flight overview preload');
  await settle();
  assert.equal(scene.children.length, 11, 'all except the delayed garden are already present');
  finishGarden();
  assert.equal(await overview, true);
  assert.equal(scene.children.length, 12);
  assert.ok(scene.children.every(mesh => mesh.visible));
  assert.equal(requests.length, 13, 'six panels, two masks and five painted connectors');
  assert.equal(new Set(requests).size, requests.length);

  const home = scene.children.find(mesh => mesh.material.uniforms.art?.value.name === 'level1-pickups-clean.png');
  const garden = scene.children.find(mesh => mesh.material.uniforms.art?.value.name === 'level6.png');
  const closing = scene.children.find(mesh => mesh.renderOrder === -3);
  const pointBands = home.material.uniforms.pointBands;
  const localSpacing = pointBands.value.x;
  assert.ok((.103 / localSpacing) ** 2 > 1.7, 'at least 70% more grains per painted area');
  assert.ok(scene.children.every(mesh => mesh.material.uniforms.pointBands === pointBands),
    'neighboring plates share the same point grid while dissolving together');
  assert.ok(scene.children.every(mesh => mesh.material.uniforms.pigmentTime === home.material.uniforms.pigmentTime),
    'the same current continues across every plate and the closing strip');
  assert.ok(scene.children.every(mesh => mesh.material.forceSinglePass), 'flat artwork draws once per strip');
  update(view.progress, view, 56, 40, true, .28);
  const earlySoftness = home.material.uniforms.overviewSoftness.value;
  assert.ok(earlySoftness > 0 && earlySoftness < .35, 'the illustration starts softening during pullback');
  assert.ok(pointBands.value.y > 0 && pointBands.value.y < 1, 'point density begins crossfading during pullback');
  update(view.progress, view, 400, 400, true, 1);
  assert.equal(closing.material.uniforms.closingAmount.value, 1);
  assert.ok(pointBands.value.x > localSpacing * 4, 'the wide shot keeps visible dots');
  assert.ok(scene.children.every(mesh => mesh.material.uniforms.overviewSoftness.value === 1));
  assert.equal(closing.material.uniforms.closingAmount, home.material.uniforms.fadeInAmount);
  assert.equal(closing.material.uniforms.closingAmount, garden.material.uniforms.fadeOutAmount);
  assert.ok(closing.material.uniforms.overlap.value > 0);
  assert.ok(home.material.uniforms.fadeIn.value > 0 && garden.material.uniforms.fadeOut.value > 0);

  update(view.progress, view, 20, 24);
  assert.equal(closing.material.uniforms.closingAmount.value, 0);
  assert.equal(home.material.uniforms.overviewSoftness.value, 0, 'local artwork recovers its original sharpness');
  assert.deepEqual(pointBands.value.toArray(), [localSpacing, 0], 'return to the same local grid');
  assert.deepEqual(scene.children.filter(mesh => mesh.visible), [home]);
  assert.ok(scene.children.length < 12, 'giving control back to the local view releases distant artwork');
});
