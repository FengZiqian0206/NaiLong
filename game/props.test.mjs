import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from '../vendor/three.module.min.js';
import { createProps } from './props.js?v=20261130-badges';
import { PANELS } from './scenes.js';
import { WORLD, samplePath } from './world.js';
import { scenePropAssets } from './extension/scene-props.js';

test('editor scene objects keep their actions, dependencies and reversible leftward tracks', async t => {
  mockPropImages(t);
  const panel = PANELS[2], paint = () => {};
  const sceneAssets = scenePropAssets([[2, [
    { id:'mirror', x:280, y:400, width:60, height:85, paint, path:[[310,442.5],[140,442.5]] },
    { id:'door', x:600, y:440, width:30, height:40, paint, requires:['key'] },
    { id:'key', x:810, y:452, width:25, height:25, paint, behavior:'disappear' },
  ]]]);
  const props = await createProps(new THREE.Scene(), { sceneAssets });
  function view(id) {
    const { cx,cy } = props.object(id);
    const s = panel.start + cx*panel.pixelScale, h=(panel.baseline-cy)*panel.pixelScale;
    const path = samplePath(s/WORLD.totalLength);
    const player = { x:path.x+path.nx*h, y:path.y+path.ny*h };
    props.update(.1, player, path.progress, 32, 20, false);
    return player;
  }
  let opens = 0, pickups = 0;
  props.bind('door', { interact() { opens++; } });
  props.bind('key', { interact() { pickups++; } });
  assert.equal(props.interact(view('door')).type, 'blocked');
  assert.equal(props.prompt.blocked, true);
  assert.equal(props.interact(view('key')).type, 'pickup');
  assert.equal(pickups, 1);
  assert.equal(props.interact(view('door')).type, 'scene');
  assert.equal(opens, 1);
  const oldDoor = props.object('door').cx;
  const door = props.scenePresets.find(prop=>prop.id==='door');
  props.edit('door', { s: door.s + 2, behavior:'bounce' });
  assert.ok(Math.abs(props.object('door').cx-oldDoor-2/panel.pixelScale)<1e-7);
  props.interact(view('door'));
  assert.equal(opens, 1, 'an editor reaction replaces the scene action');
  props.remove('door');
  assert.equal(props.object('door'), null);
  await props.add(door);
  props.interact(view('door'));
  assert.equal(opens, 2, 'restoring the preset reconnects its original action');
  const start=props.object('mirror').cx;
  assert.equal(props.interact(view('mirror')).type, 'ride');
  assert.equal(props.prompt.rideMode, 'ad');
  props.stepRide(-1, 4);
  assert.ok(Math.abs(props.object('mirror').cx-140)<1e-7);
  assert.equal(props.ridingId,'mirror','the left endpoint allows immediate reversal');
  props.stepRide(1, 4);
  assert.ok(Math.abs(props.object('mirror').cx-start)<1e-7);
  props.exitRide();
  assert.equal(props.ridingId,null);
});

function mockPropImages(t) {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => [] }));
  const previousImageBitmap = globalThis.createImageBitmap;
  const previousDocument = globalThis.document;
  globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
  globalThis.document = { createElement: () => ({ getContext: () => ({
    drawImage() {}, getImageData: () => ({ data: new Uint8Array(64).fill(255) }),
  }) }) };
  t.after(() => {
    globalThis.createImageBitmap = previousImageBitmap;
    globalThis.document = previousDocument;
  });

  const header = new Uint8Array(24);
  header.set([137, 80, 78, 71, 13, 10, 26, 10]);
  new DataView(header.buffer).setUint32(16, 4);
  new DataView(header.buffer).setUint32(20, 4);
  return new Blob([header], { type: 'image/png' });
}

test('mirror and boat AD hints wait for the first direction press of each ride', async t => {
  mockPropImages(t);
  const ids = ['park-mirror', 'park-skiff', 'other-moving-object'];
  const assets = scenePropAssets([[2, ids.map((id, i) => {
    const x = 200 + 300*i;
    return { id, x, y: 440, width: 40, height: 30, paint() {}, path: [[x+20,455],[x+120,455]] };
  })]]);
  const props = await createProps(new THREE.Scene(), {sceneAssets:assets});
  for (const id of ids) {
    const {s,h} = assets.get(id).definition, path = samplePath(s/WORLD.totalLength);
    const player = {x:path.x+path.nx*h, y:path.y+path.ny*h};
    for (let ride=0; ride<2; ride++) {
      props.update(.01, player, path.progress, 35, 20, false);
      assert.equal(props.prompt.blocked, false);
      assert.equal(props.prompt.riding, false);
      assert.equal(props.interact(player).type, 'ride');
      props.stepRide(0, 3600);
      assert.equal(props.prompt.rideMode, 'ad', 'no timeout before a directional press');
      props.acknowledgeRideInput();
      // A counts even when the track cannot move farther in that direction.
      props.stepRide(-1, .1);
      if (id === 'other-moving-object') assert.equal(props.prompt.rideMode, 'ad');
      else assert.equal(props.prompt, undefined);
      props.stepRide(0, 10);
      assert.equal(props.awaitingRideInput, false);
      props.exitRide();
    }
  }
});

test('scene props support disappearing, picture reveals and legacy bounce', async (t) => {
  const blob = mockPropImages(t);
  const scene = new THREE.Scene();
  const props = await createProps(scene);
  const add = (id, s, options) => props.add({ id, s, h: 1, width: 2, blob, ...options });
  await add('pickup', 4, { behavior: 'disappear' });
  await add('picture', 14, { behavior: 'image', popupImage: blob, popupName: 'Keepsake.png', requires: ['pickup', 'other-pickup'] });
  await add('legacy', 24);
  await add('other-pickup', 34, { behavior: 'disappear' });
  const view = (s, editing = false) => {
    const path = samplePath(s / WORLD.totalLength);
    const player = { x: path.x + path.nx, y: path.y + path.ny };
    props.update(.3, player, path.progress, 50, 28, editing);
    return player;
  };

  const pickupPlayer = view(4);
  assert.equal(props.activeId, 'pickup');
  assert.deepEqual(props.interact(pickupPlayer), { type: 'pickup', id: 'pickup', name: undefined, blob, url: undefined });
  view(4);
  assert.deepEqual(props.collectedIds, ['pickup']);
  assert.equal(props.activeId, null);
  assert.equal(scene.children[0].visible, false);
  view(4, true);
  assert.equal(scene.children[0].visible, true, 'editing reveals a collected prop without resetting it');
  view(4);
  assert.equal(scene.children[0].visible, false);
  props.reset();
  view(4);
  assert.equal(props.activeId, 'pickup', 'a new run restores pickups');
  props.interact(pickupPlayer);

  const picturePlayer = view(14);
  assert.equal(props.activeId, 'picture');
  assert.equal(props.prompt.blocked, true);
  assert.deepEqual(props.interact(picturePlayer), { type: 'blocked' }, 'one of two dependencies cannot open the image');
  props.interact(view(34));
  view(14);
  assert.equal(props.prompt.blocked, false);
  assert.deepEqual(props.interact(picturePlayer), { type: 'image', id: 'picture', image: blob });
  assert.equal(props.pick({ s: 14, h: 1 }).popupName, 'Keepsake.png');
  props.edit('picture', { interactive: false });
  view(14);
  assert.equal(props.interact(picturePlayer), null, 'a decorative prop cannot open a popup');
  const legacyPlayer = view(24);
  assert.equal(props.activeId, 'legacy');
  props.interact(legacyPlayer);
  assert.equal(props.animatingId, 'legacy');

  await add('ride-key', 90, { behavior: 'disappear' });
  const path = [{ s: 44, h: 1 }, { s: 52, h: 4 }, { s: 65, h: 2 }];
  await add('ride-path', 44, { behavior: 'disappear', requires: ['ride-key'], motion: { path, pivot: { s: 42, h: 3 } },
    fallZone: { s: 44, h: 1, width: 10, height: 10 } });
  const entry = view(44);
  assert.deepEqual(props.interact(entry), { type: 'blocked' }, 'dependencies block entry to a moving prop');
  props.interact(view(90));
  assert.equal(props.interact(entry).type, 'ride');
  assert.equal(props.ridingId, 'ride-path');
  assert.equal(props.stepHazards(entry, entry, 1), false, 'configured movement takes priority over falling');
  assert.equal(props.prompt.riding, true);
  assert.equal(props.prompt.rideMode, 'path');
  assert.equal(props.stepRide(-1, 1).s, 44, 'the path does not wrap backwards at its first endpoint');
  const midway = props.stepRide(1, .6);
  assert.ok(midway.s > 44 && midway.s < 52, 'the path wins over the pivot');
  assert.ok(midway.h > 1, 'the rider moves vertically on the path');
  assert.equal(props.prompt.s, midway.s);
  assert.equal(props.stepRide(0, 2).s, midway.s, 'the stopped rider holds position');
  const exit = props.exitRide();
  assert.equal(exit.s, midway.s);
  assert.equal(props.ridingId, null);
  assert.equal(props.interact(exit).type, 'ride', 'the object can be boarded again at its last pose');
  const finish = props.stepRide(1, 10);
  assert.equal(finish.finished, true);
  assert.equal(finish.s, 65);
  assert.equal(finish.h, 2);
  assert.equal(props.ridingId, null);
  assert.ok(!props.collectedIds.includes('ride-path'), 'travelling never picks up the moving prop');
  assert.equal(props.interact(finish).type, 'ride');
  assert.equal(props.stepRide(1, 2).finished, false, 'parked endpoint allows boarding and reverse travel');
  assert.ok(props.stepRide(-1, .65).s < finish.s);
  props.exitRide();

  assert.deepEqual(props.edit('ride-path', { s: 45, h: 3 }).motion,
    { path: [{ s: 45, h: 3 }, { s: 53, h: 6 }, { s: 66, h: 4 }], pivot: { s: 43, h: 5 } },
    'moving the authored placement keeps its pivot and path aligned');
  assert.equal(props.edit('ride-path', { motion: null }).motion, undefined);
  assert.equal(props.interact(view(45)).type, 'pickup', 'clearing motion restores the prior pickup action');

  await add('empty-motion', 115, { motion: {}, behavior: 'image', popupImage: blob });
  assert.equal(props.interact(view(115)), null, 'an unfinished motion can still give simple elastic feedback');
  assert.equal(props.animatingId, 'empty-motion');

  const tick = .01;
  const firstZone = { s: 129, h: 1, width: 2, height: 2 };
  const secondZone = { s: 136, h: 1, width: 2, height: 2 };
  await add('first-trap', 129, { h: 8, height: 1, fallZone: firstZone });
  const firstTrap = scene.children.at(-1);
  await add('second-trap', 145, { h: 12, height: 1, fallZone: secondZone });
  const secondTrap = scene.children.at(-1);
  const insideSecond = view(136), insideFirst = view(129), outside = view(126);
  let hit = false;
  for (let i = 0; i < 160 && !hit; i++) hit = props.stepHazards(insideFirst, insideFirst, tick);
  assert.equal(hit, true, 'the first trap really hit the player');
  for (let i = 0; i < 120; i++) props.stepHazards(outside, outside, tick);
  props.stepHazards(insideSecond, insideSecond, tick);
  assert.equal(props.hazardStates['first-trap'], 'resting');
  assert.equal(props.hazardStates['second-trap'], 'falling');
  view(129);
  assert.ok(firstTrap.material.uniforms.bounds.value.y < 8 && secondTrap.material.uniforms.bounds.value.y < 12);

  await add('orbit', 155, { motion: { pivot: { s: 152, h: 4 } } });
  assert.equal(props.interact(view(155)).type, 'ride');
  assert.equal(props.prompt.rideMode, 'orbit');
  const orbitPose = props.stepRide(1, .3);
  const collectedProps = props.collectedIds;
  props.resetHazards(insideFirst);
  assert.deepEqual(props.hazardStates, { 'ride-path': 'collected', 'first-trap': 'waiting-for-exit', 'second-trap': 'ready' });
  assert.deepEqual(props.collectedIds, collectedProps);
  assert.equal(scene.children[0].visible, false, 'a replaced hazard does not reveal collected items');
  assert.deepEqual(props.stepRide(0, .3), orbitPose, 'motion progress is kept when hazards reset');
  props.exitRide();
  view(129);
  assert.equal(firstTrap.material.uniforms.bounds.value.y, 8);
  assert.equal(secondTrap.material.uniforms.bounds.value.y, 12);
  assert.equal(props.stepHazards(insideFirst, insideFirst, .1), false);
  view(129);
  assert.equal(firstTrap.material.uniforms.bounds.value.y, 8, 'a hazard cannot briefly fall onto its respawn point');
  props.stepHazards(insideFirst, outside, .1);
  props.stepHazards(outside, insideFirst, .1);
  props.stepHazards(insideSecond, insideSecond, .1);
  view(129);
  assert.ok(firstTrap.material.uniforms.bounds.value.y < 8 && secondTrap.material.uniforms.bounds.value.y < 12,
    'all hazards can trigger again after a death');
});

test('Home uses proximity-scoped night and replaces completed props at their original positions', async t => {
  const blob = mockPropImages(t);
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async url => {
    const texture = new THREE.Texture({ width: 4, height: 4 });
    texture.name = new URL(url).pathname.split('/').at(-1);
    return texture;
  });
  const scene = new THREE.Scene();
  const awards = [];
  const props = await createProps(scene, { onMilestone: id => awards.push(id) });
  const door = 'storage-door';
  const photo = 'daf33741-9ff7-4332-ae74-e45156307a28';
  const dog = '41f0f81c-7a1c-4026-bb70-ada5c4132d3b';
  const fragments = ['6f9cea0d-b8dc-4e81-bc42-dd78459e3829', '6a004b9a-51c9-4ad1-b1ee-74f640b0b2fd',
    '58a1a880-9350-4aa1-99df-2a8b28293f33'];
  const bell = 'f78a27e7-dd69-4cf1-a9fe-da900632d0ec';
  const spots = new Map([[door, 20], [photo, 45], [dog, 56], ['key', 5], [bell, 67],
    ...fragments.map((id, index) => [id, 80 + 9 * index])]);
  const meshes = new Map();
  for (const [id, s] of spots) {
    const behavior = id === door || id === dog ? 'image' : 'disappear';
    await props.add({ id, s, h: 1, width: 2, behavior, blob, popupImage: blob });
    meshes.set(id, scene.children.at(-1));
  }
  const visit = s => {
    const path = samplePath(s / WORLD.totalLength);
    const player = { x: path.x + path.nx, y: path.y + path.ny };
    props.update(.3, player, path.progress, 40, 28, false);
    return player;
  };
  const use = id => props.interact(visit(spots.get(id)));
  const art = id => meshes.get(id).material.uniforms.art.value.name;

  assert.equal(use(door).type, 'blocked');
  assert.equal(props.nightActive, false);
  assert.equal(use('key').type, 'pickup');
  assert.equal(use(door), null, 'the door starts night without returning the old popup');
  assert.equal(props.nightActive, true);
  visit(24.5);
  assert.equal(props.nightActive, true, 'keep night in the wider exit area');
  visit(26);
  assert.equal(props.nightActive, false);
  visit(20);
  assert.equal(props.nightActive, false, 'returning requires interacting again');

  assert.equal(use(photo).type, 'blocked');
  assert.equal(use(dog).type, 'blocked');
  for (const id of fragments.slice(0, 2)) assert.equal(use(id).type, 'pickup');
  assert.equal(use(photo).type, 'blocked', 'the frame needs all three fragments');
  assert.equal(use(fragments[2]).type, 'pickup');
  assert.deepEqual(use(photo), { type: 'family-photo' });
  visit(45);
  assert.ok(meshes.get(photo).visible);
  assert.equal(art(photo), 'family-photo-complete.webp');
  assert.equal(props.activeId, photo);
  assert.deepEqual(use(photo), { type: 'family-photo' }, 'the completed family photo can be viewed again');
  assert.equal(use(bell).type, 'pickup');
  assert.deepEqual(use(dog), { type: 'image', id: dog, image: blob });
  assert.deepEqual(awards, ['door1', 'photo', 'bell']);
  visit(56);
  assert.equal(art(dog), 'dog-with-bell.webp');
  props.resetHazards();
  assert.deepEqual(props.completedIds, [photo, dog], 'respawning keeps the finished objects');
  props.reset();
  visit(50);
  assert.deepEqual(props.completedIds, []);
  assert.equal(art(photo), '');
  assert.equal(art(dog), '');
});

test('existing school badge props are pickups even with an older disabled or image setting', async t => {
  const blob = mockPropImages(t);
  const scene = new THREE.Scene();
  const props = await createProps(scene);
  const s = PANELS[1].start + 32;
  const definition = await props.add({ id: 'saved-classroom-item', name: '02_badge_classroom.png',
    s, h: 1, width: 2, interactive: false, behavior: 'image', popupImage: blob, blob });
  assert.equal(definition.interactive, true);
  assert.equal(definition.behavior, 'disappear');
  const point = samplePath(s / WORLD.totalLength);
  const player = { x: point.x + point.nx, y: point.y + point.ny };
  assert.equal(props.interact(player).schoolBadge, 'classroom');
  props.update(.3, player, point.progress, 40, 28, false);
  assert.equal(scene.children[0].visible, false);
  assert.equal(props.interact(player), null);
});
