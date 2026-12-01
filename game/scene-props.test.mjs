import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPropMotion } from './prop-motion.js?v=20261127e';
import { placements as park } from './extension/park-placements.js';
import { placements as district } from './extension/district/placements.js';
import { sceneBounds, scenePropAssets, sceneReach, trackDirection } from './extension/scene-props.js';

const assets = scenePropAssets([[2, park], [3, district]]);

test('moving a kart gate in the editor also moves its interaction zone', () => {
  const asset = assets.get('kart-gate');
  const prop = { ...asset.definition, sceneAsset: asset, fadeTime: null };
  const { pixelScale, start, baseline } = asset.panel;
  const visitor = { s: start + 1198 * pixelScale, h: (baseline - 519) * pixelScale };
  assert.ok(Number.isFinite(sceneReach(prop, prop, visitor)));

  const shift = 240 * pixelScale;
  prop.s += shift;
  assert.equal(sceneReach(prop, prop, visitor), Infinity);
  assert.ok(Number.isFinite(sceneReach(prop, prop, { ...visitor, s: visitor.s + shift })));
  const bounds = sceneBounds(prop, prop);
  assert.ok(Math.abs(bounds.x - (asset.x + 240)) < 1e-6);
});

test('A initially slides the mirror left and D initially rows the boat right on their authored paths', () => {
  for (const [id, key] of [['park-mirror', -1], ['park-skiff', 1]]) {
    const asset = assets.get(id);
    const prop = { ...asset.definition, sceneAsset: asset };
    prop.travel = createPropMotion(prop);
    const start = prop.travel.pose.s;
    prop.travel.advance(trackDirection(prop, key), 1 / 30);
    const moved = prop.travel.pose.s;
    assert.equal(Math.sign(moved - start), key, id);
    prop.travel.advance(trackDirection(prop, -key), 1 / 60);
    assert.equal(Math.sign(prop.travel.pose.s - moved), -key, id);
  }
});

test('the gear rack links to existing pickup definitions in the same editor list', () => {
  const rack = assets.get('district-gear-rack').definition;
  assert.deepEqual(rack.requires.toSorted(), ['district-badge', 'district-bag', 'district-coat']);
  for (const id of rack.requires) {
    assert.equal(assets.get(id).definition.behavior, 'disappear');
  }
});
