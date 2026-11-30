import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../vendor/three.module.min.js';
import { createSchoolBadgeBoard, createSchoolBadgeCollection } from './school-badges.js';
import { PANELS } from './scenes.js';
import { WORLD } from './world.js';

const badges = [
  { id: 'first', schoolBadge: 'gate' },
  { id: 'second', schoolBadge: 'classroom' },
  { id: 'third', schoolBadge: 'club' },
];

test('the school board accepts all held badges, incrementally or together', () => {
  const collection = createSchoolBadgeCollection();
  assert.deepEqual(collection.place(), []);
  assert.equal(collection.collect({ id: 'spare', schoolBadge: 'other' }), false);
  collection.collect(badges[1]);
  assert.equal(collection.held, 1);
  assert.deepEqual(collection.place(), ['second']);
  assert.equal(collection.badgeAt(0), 'classroom');
  assert.equal(collection.collect({ id: 'duplicate', schoolBadge: 'classroom' }), false);
  collection.collect(badges[0]);
  collection.collect(badges[2]);
  assert.deepEqual(collection.place(), ['first', 'third']);
  assert.deepEqual([0, 1, 2].map(collection.badgeAt), ['classroom', 'gate', 'club']);
  assert.deepEqual(collection.place(), []);
  assert.equal(collection.held, 0);
  assert.equal(collection.lit, 3);
  collection.reset();
  badges.forEach(collection.collect);
  assert.deepEqual(collection.place(), ['first', 'second', 'third']);
  assert.equal(collection.lit, 3);
});

test('the board can be used from the track and shows only lit slots', async t => {
  const textures = [];
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async url => {
    textures.push(url);
    return new THREE.Texture({ width: 12, height: 12 });
  });
  const scene = new THREE.Scene();
  const board = createSchoolBadgeBoard(scene);
  const school = PANELS[1];
  const center = school.start + 2002 * school.pixelScale;
  board.update(.2, 0, 45, 28);
  assert.equal(textures.length, 0, 'art stays unloaded outside school');
  assert.equal(board.prompt(center - 12, 1), null);
  assert.equal(board.prompt(center, 1).blocked, true);
  const update = () => board.update(.5, center / WORLD.totalLength, 45, 28);
  update();
  await new Promise(resolve => setImmediate(resolve));
  board.collect(badges[0]);
  assert.equal(board.prompt(center, 1).blocked, false);
  assert.deepEqual(board.place(), ['first']);
  update();
  assert.deepEqual(scene.children.map(slot => slot.visible), [true, false, false]);
  badges.slice(1).forEach(board.collect);
  assert.deepEqual(board.place(), ['second', 'third']);
  update();
  assert.deepEqual(scene.children.map(slot => slot.visible), [true, true, true]);
  assert.equal(board.prompt(center, 1), null);
  board.reset();
  update();
  assert.deepEqual(scene.children.map(slot => slot.visible), [false, false, false]);
});
