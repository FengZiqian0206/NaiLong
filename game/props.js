import { outlineColor, outlineDamping, outlineGLSL } from './prop-highlight.js';
import * as THREE from '../vendor/three.module.min.js';
import { WORLD, nearestPath } from './world.js?v=20261123b';
import { PANELS, worldAt } from './scenes.js?v=20261127e';
import { createFallingProp, stepFallingProp } from './prop-gravity.js?v=20261130-books';
import { createPropMotion, normalizeMotion } from './prop-motion.js?v=20261127e';
import { schoolBadgeFor } from './school-badges.js?v=20261130-badges';
import { createEndingPropTracker } from './ending-props.js';

import { offsetScenePose, sceneBounds, sceneReach, trackDirection } from './extension/scene-props.js';

const { ringRadius, totalLength } = WORLD;
const reach = 3.25;
const nightExitDistance = reach + 1.15;
const bounceDuration = .43;
const fadeDuration = .26;
const padding = .36;
const behaviors = new Set(['bounce', 'disappear', 'image', 'scene']);
const firstInputHints = new Set(['park-mirror', 'park-skiff']);
const wrap = s => s >= 0 && s < totalLength ? s : THREE.MathUtils.euclideanModulo(s, totalLength);
const routeDelta = (a, b) => {
  const delta = a - b;
  return delta - totalLength * Math.round(delta / totalLength);
};
const defaultSceneState = Object.freeze({});
const sceneState = prop => prop.sceneHooks?.state?.() ?? defaultSceneState;
const runtimePose = (prop, state = sceneState(prop)) => offsetScenePose(
  prop.travel?.pose ?? (prop.fall ? { s: prop.s, h: prop.fall.height } : prop), prop.sceneAsset, state);
const homeNames = {
  backpack: ['Backpack', '背包'], 'family-photo': ['Family photo', '全家福'], key: ['Key', '钥匙'],
  'storage-door': ['Storage door', '柜门'], dog: ['Dog', '小狗'], bell: ['Bell', '铃铛'],
  'pink-flowers': ['Pink flowers', '粉花'],
};
function sandTint(image, canvas) {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return;
  context.clearRect?.(0, 0, 8, 8);
  context.drawImage(image, 0, 0, 8, 8);
  const { data } = context.getImageData(0, 0, 8, 8);
  const color = [0, 0, 0];
  let weightSum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const weight = data[i + 3] / 255 * (i < 96 ? .24 : 1);
    color[0] += data[i] * weight;
    color[1] += data[i + 1] * weight;
    color[2] += data[i + 2] * weight;
    weightSum += weight;
  }
  if (weightSum > 0) return color.map(channel => channel / (255 * weightSum));
}

function placeSandEmitter(prop, pose, pulse) {
  const halfHeight = prop.height * pulse / 2;
  const halfWidth = prop.width * pulse / 2;
  if (!pose.turn) {
    const lowerEdge = pose.h - halfHeight;
    const { x, y, nx, ny, tx, ty } = worldAt(pose.s, lowerEdge);
    Object.assign(prop.sand, { x, y, nx, ny, tx, ty, width: Math.max(.085,
      Math.min(4.7, halfWidth * 1.45 * Math.abs(1 + lowerEdge / ringRadius))) });
    return;
  }

  // Intersect the inward radial ray with the same rotated sprite edges used by the shader.
  const rest = worldAt(prop.s, prop.h), center = worldAt(pose.s, pose.h);
  const scale = Math.max(.006, 1 + prop.h / ringRadius);
  const halfWorldWidth = halfWidth * scale;
  const heading = (prop.s - pose.s) / ringRadius + pose.turn;
  const inwardX = Math.sin(heading), inwardY = -Math.cos(heading);
  const crossSide = Math.abs(inwardX) * halfHeight > Math.abs(inwardY) * halfWorldWidth;
  const distance = crossSide ? halfWorldWidth / Math.abs(inwardX) : halfHeight / Math.abs(inwardY);
  const dx = inwardX * distance, dy = inwardY * distance;
  const edge = worldAt(prop.s + dx / scale, prop.h + dy);
  const c = Math.cos(pose.turn), s = Math.sin(pose.turn);
  const x = center.x + c * (edge.x - rest.x) + s * (edge.y - rest.y);
  const y = center.y - s * (edge.x - rest.x) + c * (edge.y - rest.y);
  const tx = crossSide ? edge.nx : edge.tx, ty = crossSide ? edge.ny : edge.ty;
  const availableWidth = crossSide ? halfHeight - Math.abs(dy) : halfWorldWidth - Math.abs(dx);
  const radius = Math.hypot(x, y);
  Object.assign(prop.sand, { x, y, nx: radius ? x / radius : center.nx, ny: radius ? y / radius : center.ny,
    tx: c * tx + s * ty, ty: -s * tx + c * ty, width: Math.max(.085, Math.min(4.7, availableWidth * 1.45)) });
}

// The two imported objects keep the IDs of the published Home layout.
const homeInteractions = new Map([
  ['storage-door', { requires: ['key'], milestone: 'door1' }],
  ['daf33741-9ff7-4332-ae74-e45156307a28', {
    replacement: 'family-photo-complete.webp',
    viewer: 'family-photo',
    milestone: 'photo',
    requires: ['6f9cea0d-b8dc-4e81-bc42-dd78459e3829', '6a004b9a-51c9-4ad1-b1ee-74f640b0b2fd', '58a1a880-9350-4aa1-99df-2a8b28293f33'],
  }],
  ['41f0f81c-7a1c-4026-bb70-ada5c4132d3b', {
    replacement: 'dog-with-bell.webp',
    milestone: 'bell',
    requires: ['f78a27e7-dd69-4cf1-a9fe-da900632d0ec'],
  }],
]);

export function propPoint(x, y) {
  return { s: nearestPath(x, y).progress * totalLength, h: Math.hypot(x, y) - ringRadius };
}

function propDistance(point, prop, pose = runtimePose(prop)) {
  // Tangential distance is measured at the prop's height above the ring.
  const scale = Math.max(.05, 1 + pose.h / ringRadius);
  let dx = routeDelta(point.s, pose.s) * scale, dy = point.h - pose.h;
  if (pose.turn) {
    const angle = (prop.s - pose.s) / ringRadius + pose.turn;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    [dx, dy] = [cos * dx - sin * dy, sin * dx + cos * dy];
  }
  return Math.hypot(Math.max(0, Math.abs(dx) - prop.width * scale / 2),
    Math.max(0, Math.abs(dy) - prop.height / 2));
}

function nearbyProp(props, point) {
  let nearest = null, best = Infinity;
  for (const prop of props) {
    if (prop.scripted || (prop.completed && !prop.homeInteraction?.viewer) ||
        !prop.interactive || prop.fadeTime !== null || prop.fall?.gone) continue;
    const state = sceneState(prop);
    if (state.visible === false || state.enabled === false) continue;
    if (state.control && prop.behavior === 'scene') return prop;
    const pose = runtimePose(prop, state);
    const distance = sceneReach(prop, pose, point) ?? propDistance(point, prop, pose);
    if (distance > reach) continue;
    const centerDistance = Math.hypot(routeDelta(point.s, pose.s), point.h - pose.h);
    const score = distance + .02 * centerDistance;
    if (score < best) { best = score; nearest = prop; }
  }
  return nearest;
}

function pulseScale(time) {
  if (time < .13) return 1 + .13 * (1 - (1 - time / .13) ** 3);
  if (time < .29) return 1.13 - .158 * THREE.MathUtils.smoothstep(time, .13, .29);
  return .972 + .028 * THREE.MathUtils.smoothstep(time, .29, bounceDuration);
}

const vertexShader = `
  uniform vec4 bounds;
  uniform vec2 orbitOrigin;
  uniform float pulse, orbitTurn;
  varying vec2 spriteUV;
  varying vec2 worldSize;
  vec2 ringPoint(vec2 p) {
    float angle = p.x / ${ringRadius};
    return vec2(sin(angle), cos(angle)) * (${ringRadius} + p.y);
  }
  void main() {
    worldSize = bounds.zw * pulse;
    vec2 offset = position.xy * (worldSize + ${2 * padding});
    spriteUV = offset / worldSize + .5;
    vec2 world = ringPoint(bounds.xy + offset);
    if (orbitTurn != 0.) {
      vec2 body = ringPoint(orbitOrigin + offset) - ringPoint(orbitOrigin);
      float c = cos(orbitTurn), s = sin(orbitTurn);
      world = ringPoint(bounds.xy) + mat2(c, -s, s, c) * body;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, -1., 1.);
  }`;

const fragmentShader = `
  uniform sampler2D art;
  uniform float highlight, dissolve, night;
  uniform vec3 outlineColor;
  varying vec2 spriteUV;
  varying vec2 worldSize;
  ${outlineGLSL}
  void main() {
    float coverage = 1.;
    if (dissolve > 0.) {
      vec2 uv = clamp(spriteUV, 0., 1.);
      vec2 cells = clamp(floor(worldSize * 8.), 9., 48.);
      vec2 cell = floor(uv * cells);
      float grain = fract(sin(dot(cell, vec2(141.71, 37.23))) * 43758.5453);
      float release = .69 * grain + .31 * (1. - uv.x);
      coverage = smoothstep(dissolve - .07, dissolve + .04, release);
      if (coverage < .005) discard;
    }
    vec4 color = readArt(spriteUV);
    vec3 paint = sRGBTransferEOTF(vec4(clamp(color.rgb / max(color.a, .002), 0., 1.), 1.)).rgb;
    paint = mix(paint, paint * vec3(.46, .54, .79) + vec3(.009, .016, .040), night);
    float rim = outlineRim(color.a);
    float alpha = color.a + rim;
    if (alpha < .005) discard;
    gl_FragColor = vec4((paint * color.a + outlineColor * rim) / alpha, alpha * coverage);
    #include <colorspace_fragment>
  }`;

async function uploadTexture(blob) {
  const header = new Uint8Array(await blob.slice(0, 24).arrayBuffer());
  if (header.length < 24 || ![137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => header[i] === byte)) {
    throw new Error('Choose a valid PNG image.');
  }
  const dimensions = new DataView(header.buffer);
  const width = dimensions.getUint32(16), height = dimensions.getUint32(20);
  if (!width || !height || width * height > 24_000_000) throw new Error('Use a PNG under 24 megapixels.');
  const ratio = Math.min(1, 1200 / Math.max(width, height));
  const image = await createImageBitmap(blob, {
    resizeWidth: Math.max(1, Math.round(width * ratio)), resizeHeight: Math.max(1, Math.round(height * ratio)),
    resizeQuality: 'high',
  });
  const canvas = document.createElement('canvas');
  canvas.width = image.width; canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  image.close();
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (pixels.data[(y * canvas.width + x) * 4 + 3] < 12) continue;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right === -1) throw new Error('This PNG is transparent throughout.');
  const cropped = document.createElement('canvas');
  cropped.width = right - left + 3; cropped.height = bottom - top + 3;
  cropped.getContext('2d').drawImage(canvas, left, top, right - left + 1, bottom - top + 1,
    1, 1, right - left + 1, bottom - top + 1);
  const texture = new THREE.CanvasTexture(cropped);
  return texture;
}

export async function createProps(scene, { isScripted = () => false, night = { value: 0 }, sceneAssets = new Map(), onMilestone = () => {} } = {}) {
  const props = new Map();
  const sandEmitters = [];
  let sandTintCanvas;
  const collected = new Set();
  const endingProps = createEndingPropTracker(onMilestone);
  const sceneHooks = new Map();
  const sceneTextures = new Map();
  let riderOffset = null, awaitingRideInput = false;
  const homeAssets = new Map();
  const geometry = new THREE.PlaneGeometry(1, 1, 16, 1);
  const warm = new THREE.Color(outlineColor);
  const editColor = new THREE.Color('#b5ffee');
  let active = null, selected = null, riding = null, nightDoor = null, zoneLine;

  const uncollected = id => !collected.has(id);
  const blocked = prop => Boolean(sceneState(prop).blocked) || prop.requires.some(uncollected) || Boolean(prop.homeInteraction?.requires.some(uncollected));

  function placement(prop) {
    const { id, name, nameZh, asset, blob, s, h, width, height, interactive, behavior,
      popupImage, popupName, requires, fallZone, motion } = prop;
    return { id, name, nameZh, asset, blob, s, h, width, height, interactive, behavior,
      popupImage, popupName, requires, fallZone, motion };
  }

  function change(prop, { s, h, width, height, interactive, behavior, popupImage, popupName, requires, fallZone, motion }) {
    if (prop.schoolBadge) {
      interactive = true;
      behavior = 'disappear';
      motion = null;
      fallZone = null;
    }
    const rebuildFall = fallZone !== undefined || typeof interactive === 'boolean' || [s, h, width, height].some(Number.isFinite);
    const previousS = prop.s, previousH = prop.h;
    if (Number.isFinite(s)) prop.s = wrap(s);
    if (Number.isFinite(h)) prop.h = Math.max(-ringRadius + 1, h);
    const ds = routeDelta(prop.s, previousS), dh = prop.h - previousH;
    const moved = Math.abs(ds) > 1e-9 || dh !== 0;
    if (Number.isFinite(width) && width >= .35 && width <= (prop.sceneAsset ? 48 : 18)) prop.width = width;
    if (Number.isFinite(height) && height >= .35 && height <= (prop.sceneAsset ? 48 : 18)) prop.height = height;
    if (typeof interactive === 'boolean' && prop.interactive !== interactive) {
      prop.interactive = interactive;
      prop.fadeTime = null;
    }
    if (behaviors.has(behavior) && prop.behavior !== behavior) {
      prop.behavior = behavior;
      prop.fadeTime = null;
    }
    if (popupImage instanceof Blob || popupImage === null) prop.popupImage = popupImage;
    if (typeof popupName === 'string') prop.popupName = popupName;
    if (Array.isArray(requires)) prop.requires = [...new Set(requires.filter(id => typeof id === 'string' && id !== prop.id))];
    if (fallZone !== undefined) prop.fallZone = fallZone;
    if (motion !== undefined) {
      prop.motion = normalizeMotion(motion);
      prop.fadeTime = null;
    } else if (moved && prop.motion) {
      const shift = point => ({ s: point.s + ds, h: point.h + dh });
      prop.motion = normalizeMotion({ pivot: prop.motion.pivot && shift(prop.motion.pivot), path: prop.motion.path?.map(shift) });
    }
    if (motion !== undefined || moved || typeof interactive === 'boolean') {
      prop.travel = createPropMotion(prop);
      if (riding === prop) stopRide();
    }
    if (rebuildFall || motion !== undefined) prop.fall = prop.travel ? null : createFallingProp(prop);
    const uniforms = prop.mesh.material.uniforms;
    uniforms.bounds.value.set(prop.s, prop.h, prop.width, prop.height);
    uniforms.orbitOrigin.value.set(prop.s, prop.h);
    return placement(prop);
  }

  function mount(definition, texture, replacement) {
    texture.premultiplyAlpha = true;
    if (replacement) replacement.premultiplyAlpha = true;
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { art: { value: texture }, bounds: { value: new THREE.Vector4() }, pulse: { value: 1 },
        orbitOrigin: { value: new THREE.Vector2() }, orbitTurn: { value: 0 }, night,
        highlight: { value: 0 }, dissolve: { value: 0 }, outlineColor: { value: warm } }, vertexShader, fragmentShader });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    const sceneAsset = sceneAssets.get(definition.asset);
    mesh.renderOrder = sceneAsset ? 1.25 : definition.asset ? .5 : .6;
    const prop = { ...definition, sceneAsset, sceneHooks: sceneHooks.get(definition.id), schoolBadge: schoolBadgeFor(definition),
      scripted: isScripted(definition), interactive: definition.interactive !== false,
      behavior: behaviors.has(definition.behavior) ? definition.behavior : 'bounce', requires: [], fallZone: null,
      homeInteraction: homeInteractions.get(definition.id), texture, replacement, completed: false,
      mesh, elapsed: bounceDuration, fadeTime: null };
    if (!prop.scripted) {
      prop.sand = { id: prop.id };
      if (sceneAsset?.sandFeet) {
        prop.sandFeet = sceneAsset.sandFeet.map(([x,y,width],i)=>({ x,y,width,source:{id:prop.id+'-foot-'+i} }));
      }
      try {
        if (!sandTintCanvas) {
          sandTintCanvas = document.createElement('canvas');
          sandTintCanvas.width = sandTintCanvas.height = 8;
        }
        prop.sand.color = sandTint(texture.image, sandTintCanvas);
        if (replacement) prop.replacementSandTint = sandTint(replacement.image, sandTintCanvas);
      } catch {
        // Some image sources do not expose pixels. The effect samples the scene in that case.
      }
      prop.originalSandTint = prop.sand.color;
    }
    const placed = change(prop, definition);
    props.set(prop.id, prop);
    scene.add(mesh);
    return placed;
  }

  const home = PANELS[0];
  const manifestURL = new URL('./assets/home/props.json?v=20261125', import.meta.url);
  const response = await fetch(manifestURL);
  if (!response.ok) throw new Error('Could not load home props.');
  const definitions = await response.json();
  const loader = new THREE.TextureLoader();
  const defaults = await Promise.all(definitions.map(async ({ id, image, x, y, width, height }) => {
    const url = new URL(image, manifestURL);
    url.search = manifestURL.search;
    const texture = await loader.loadAsync(url.href);
    homeAssets.set(id, { texture, url: url.href, height: height * home.pixelScale });
    const [name, nameZh] = homeNames[id] ?? [id, id];
    return mount({ id, asset: id, name, nameZh, s: home.start + (x + width / 2) * home.pixelScale,
      h: (home.baseline - y - height / 2) * home.pixelScale, width: width * home.pixelScale,
      height: height * home.pixelScale, behavior: id === 'key' ? 'disappear' : 'bounce' }, texture);
  }));

  // Only load artwork when its room is visible. A source is shared by all frames and variants.
  const blank = new THREE.Texture();
  function sceneTexture(asset, variant) {
    const source = asset.variants?.[variant] ?? asset.image ?? asset.paint;
    if (!source) return blank;
    if (sceneTextures.has(source)) return sceneTextures.get(source);
    let texture;
    if (typeof source === 'function') {
      const image = document.createElement('canvas');
      image.width = Math.ceil(asset.width); image.height = Math.ceil(asset.height);
      source(image.getContext('2d'), image.width, image.height);
      texture = new THREE.CanvasTexture(image);
    } else texture = loader.load(source);
    texture.premultiplyAlpha = true;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    sceneTextures.set(source, texture);
    return texture;
  }
  for (const asset of sceneAssets.values()) defaults.push(mount(asset.definition, blank));

  function stopRide() {
    const prop = riding;
    riding = null;
    riderOffset = null;
    awaitingRideInput = false;
    prop?.sceneHooks?.ride?.(false);
  }
  function ridingPose() {
    const { s, h, x, y } = riding.travel.pose;
    if (riderOffset) {
      const pose = worldAt(s + riderOffset.s, h + riderOffset.h);
      return { id: riding.id, s: pose.s, h: h + riderOffset.h, x: pose.x, y: pose.y, nativeRide: true };
    }
    return { id: riding.id, s, h, x, y };
  }

  function resetHazards(player) {
    nightDoor = null;
    for (const prop of props.values()) prop.fall = prop.travel ? null : createFallingProp(prop, player);
  }

  return {
    defaults,
    scenePresets: [...sceneAssets.values()].map(asset => ({ ...asset.definition, group: asset.panel.index === 2 ? '03 · Playground' : '04 · Work district' })),
    bind(id, hooks) {
      sceneHooks.set(id, hooks);
      const prop = props.get(id);
      if (prop) prop.sceneHooks = hooks;
    },
    image(id) { return props.get(id)?.texture?.image ?? null; },
    object(id, panelIndex) {
      const prop = props.get(id);
      if (!prop) return null;
      const panel = prop.sceneAsset?.panel ?? PANELS[panelIndex];
      if (!panel) return null;
      const state = sceneState(prop);
      return sceneBounds(prop.sceneAsset ? prop : { ...prop, sceneAsset: { panel } }, runtimePose(prop, state), state);
    },
    moveTrack(id, direction, dt) {
      const prop = props.get(id);
      if (!prop?.travel || prop === riding || !Number.isFinite(dt) || dt <= 0) return false;
      return prop.travel.advance(trackDirection(prop, Math.sign(direction)), dt);
    },
    get nativeRide() { return Boolean(riding?.sceneAsset); },
    get awaitingRideInput() { return awaitingRideInput; },
    acknowledgeRideInput() { awaitingRideInput = false; },
    sandEmitters,
    get activeId() { return active?.id ?? null; },
    get ridingId() { return riding?.id ?? null; },
    get nightActive() { return Boolean(nightDoor); },
    get completedIds() { return [...props.values()].filter(prop => prop.completed).map(prop => prop.id); },
    get animatingId() { return [...props.values()].find(prop => prop.elapsed < bounceDuration)?.id ?? null; },
    get collectedIds() { return [...collected]; },
    imageShown(id) { endingProps.view(id, collected); },
    get hazardStates() {
      const states = [];
      for (const { id, interactive, fadeTime, fall } of props.values()) {
        if (!interactive || !fall) continue;
        let state = 'ready';
        if (fadeTime !== null) state = 'collected';
        else if (fall.gone) state = 'gone';
        else if (fall.settled) state = 'resting';
        else if (fall.dropped) state = 'falling';
        else if (fall.waitingForExit) state = 'waiting-for-exit';
        states.push([id, state]);
      }
      return Object.fromEntries(states);
    },
    get prompt() {
      const target = riding ?? active;
      if (!target) return;
      if (riding && firstInputHints.has(riding.id) && !awaitingRideInput) return;
      const pose = runtimePose(target);
      const turn = pose.turn ? (target.s - pose.s) / ringRadius + pose.turn : 0;
      const extent = Math.abs(Math.cos(turn)) * target.height / 2 + Math.abs(Math.sin(turn)) * target.width / 2;
      const controlling = target.sceneAsset && (riding || (target.behavior === 'scene' && sceneState(target).control));
      return { s: pose.s, h: pose.h + extent + .26, blocked: !riding && blocked(target), riding: Boolean(riding),
        rideMode: controlling ? 'ad' : riding?.travel.mode };
    },
    reset(player) {
      stopRide();
      active = null;
      collected.clear();
      endingProps.reset();
      for (const prop of props.values()) {
        prop.fadeTime = null;
        prop.completed = false;
        prop.elapsed = bounceDuration;
        prop.travel = createPropMotion(prop);
      }
      resetHazards(player);
    },
    resetHazards,
    stepHazards(before, player, dt) {
      let hit = false;
      for (const prop of props.values()) {
        if (!prop.fall || prop.scripted || prop.completed || !prop.interactive || prop.fadeTime !== null) continue;
        const state = sceneState(prop);
        if (state.visible !== false && state.enabled !== false && stepFallingProp(prop.fall, before, player, dt)) hit = true;
      }
      return hit;
    },
    interact(player) {
      if (riding) return null;
      const target = nearbyProp(props.values(), propPoint(player.x, player.y));
      if (!target) return null;
      if (blocked(target)) return { type: 'blocked' };
      if (target.id === 'storage-door') {
        nightDoor = target;
        onMilestone(target.homeInteraction.milestone);
        return null;
      }
      if (target.replacement) {
        if (!target.completed) onMilestone(target.homeInteraction.milestone);
        target.completed = true;
        if (target.homeInteraction.viewer) return { type: target.homeInteraction.viewer };
        if (target.behavior === 'image' && target.popupImage instanceof Blob) {
          return { type: 'image', id: target.id, image: target.popupImage };
        }
        return null;
      }
      if (target.travel) {
        riding = target;
        awaitingRideInput = firstInputHints.has(target.id);
        if (target.sceneAsset) {
          target.sceneHooks?.ride?.(true);
          const point = propPoint(player.x, player.y), pose = target.travel.pose;
          riderOffset = { s: routeDelta(point.s, pose.s), h: point.h - pose.h };
          target.elapsed = 0;
        }
        active = null;
        return { type: 'ride', ...ridingPose() };
      }
      if (!target.motion && target.behavior === 'disappear') {
        target.fadeTime = 0;
        collected.add(target.id);
        endingProps.pickup(target.id, collected);
        if (target.sceneAsset?.definition.behavior === 'disappear') target.sceneHooks?.interact?.();
        const { id, name, blob, asset, schoolBadge } = target;
        if (schoolBadge) return { type: 'pickup', id, name, blob, schoolBadge };
        const image = target.sceneAsset && sceneTexture(target.sceneAsset).image;
        const url = target.sceneAsset?.image ?? image?.toDataURL?.() ?? homeAssets.get(asset)?.url;
        return { type: 'pickup', id, name, blob, url };
      }
      if (!target.motion && target.behavior === 'image' && target.popupImage instanceof Blob) {
        return { type: 'image', id: target.id, image: target.popupImage };
      }
      if (!target.motion && target.behavior === 'scene') {
        target.elapsed = 0;
        target.sceneHooks?.interact?.();
        return { type: 'scene', id: target.id };
      }
      if ((target.motion || target.behavior === 'bounce') && target.elapsed >= bounceDuration) target.elapsed = 0;
      return null;
    },
    pickupVisual(id) {
      const prop = props.get(id);
      if (!prop?.mesh.visible) return;
      const { art, bounds, pulse } = prop.mesh.material.uniforms;
      return { image: art.value.image, s: bounds.value.x, h: bounds.value.y,
        width: bounds.value.z * pulse.value, height: bounds.value.w * pulse.value };
    },
    stepRide(move, dt) {
      if (!riding) return null;
      const reachedEnd = Number.isFinite(dt) && dt > 0 && riding.travel.advance(trackDirection(riding, Math.sign(move || 0)), dt);
      const finished = reachedEnd && !riding.sceneAsset;
      const pose = ridingPose();
      if (finished) stopRide();
      return { ...pose, finished };
    },
    exitRide() {
      if (!riding) return null;
      const pose = ridingPose();
      stopRide();
      return pose;
    },
    update(dt, player, cameraProgress, viewWidth, viewHeight, editing, interactionEnabled = true) {
      const canInteract = interactionEnabled && !editing && !riding && !player.falling;
      const point = canInteract || nightDoor ? propPoint(player.x, player.y) : null;
      if (nightDoor && (editing || player.falling || propDistance(point, nightDoor) > nightExitDistance)) nightDoor = null;
      active = canInteract ? nearbyProp(props.values(), point) : null;
      const cameraS = cameraProgress * totalLength;
      sandEmitters.length = 0;
      for (const prop of props.values()) {
        prop.elapsed = Math.min(bounceDuration, prop.elapsed + dt);
        if (prop.fadeTime !== null) prop.fadeTime = Math.min(fadeDuration, prop.fadeTime + dt);
        const fading = !editing && prop.fadeTime !== null;
        const fade = fading ? THREE.MathUtils.smoothstep(prop.fadeTime, 0, fadeDuration) : 0;
        const state = !editing && (prop.sceneAsset || prop.sceneHooks) ? sceneState(prop) : defaultSceneState;
        const pose = editing ? prop : runtimePose(prop, state);
        prop.mesh.visible = (editing || (!prop.scripted && !prop.fall?.gone && (fading || state.visible !== false))) && fade < 1 &&
          Math.abs(routeDelta(pose.s, cameraS)) < Math.max(viewWidth, viewHeight) * .75 + 10 + prop.width;
        const uniforms = prop.mesh.material.uniforms;
        uniforms.art.value = prop.sceneAsset && prop.mesh.visible ? sceneTexture(prop.sceneAsset, state.variant)
          : !editing && prop.completed ? prop.replacement : prop.texture;
        // The handle trembles on engagement. The track, passenger and deck stay aligned.
        const shaking = !editing && prop.sceneAsset && prop.travel && prop.elapsed < .28;
        const shake = shaking ? 2 * prop.sceneAsset.panel.pixelScale * Math.sin(72 * prop.elapsed) * (1 - prop.elapsed / .28) : 0;
        uniforms.bounds.value.x = pose.s + shake;
        uniforms.bounds.value.y = pose.h;
        uniforms.orbitTurn.value = pose.turn ?? 0;
        uniforms.pulse.value = prop.sceneAsset && prop.travel ? 1 : pulseScale(prop.elapsed);
        uniforms.dissolve.value = fade;
        uniforms.highlight.value = THREE.MathUtils.damp(uniforms.highlight.value,
          prop === active || (editing && selected === prop.id) ? 1 : 0, outlineDamping, dt);
        uniforms.outlineColor.value = editing ? editColor : warm;
        if (prop.sand && prop.interactive && !fading && prop.mesh.visible &&
            (editing || !prop.completed || prop.homeInteraction?.viewer)) {
          placeSandEmitter(prop, pose, uniforms.pulse.value);
          prop.sand.color = !editing && prop.completed ? prop.replacementSandTint : prop.originalSandTint;
          if (prop.sandFeet) {
            for (const foot of prop.sandFeet) {
              const scale = prop.sceneAsset.panel.pixelScale;
              const point = worldAt(pose.s + (foot.x / prop.sceneAsset.width - .5) * prop.width,
                pose.h - (foot.y / prop.sceneAsset.height - .5) * prop.height);
              Object.assign(foot.source, point, { width: foot.width * scale * prop.width / prop.sceneAsset.definition.width,
                color: prop.sand.color });
              sandEmitters.push(foot.source);
            }
          } else sandEmitters.push(prop.sand);
        }
      }
    },
    async add(definition) {
      if (!definition.id || ![definition.s, definition.h, definition.width].every(Number.isFinite) ||
        definition.width < .35 || definition.width > (sceneAssets.has(definition.asset) ? 48 : 18)) throw new Error('The prop placement is invalid.');
      const existing = props.get(definition.id);
      if (definition.asset) {
        const builtin = definition.id === definition.asset && sceneAssets.get(definition.asset);
        if (builtin) {
            if (builtin.migrate) definition = builtin.migrate(definition, builtin);
          if (existing) return change(existing, { ...definition, motion: definition.motion ?? null });
          return mount(definition, blank);
        }
        const asset = definition.asset === definition.id && homeAssets.get(definition.asset);
        if (!asset) throw new Error('This original prop could not load.');
        if (existing) return change(existing, { ...definition, motion: definition.motion ?? null });
        return mount({ ...definition, height: definition.height ?? asset.height }, asset.texture);
      }
      if (existing) throw new Error('An object already has this identifier.');
      const texture = await uploadTexture(definition.blob);
      const image = homeInteractions.get(definition.id)?.replacement;
      let replacement;
      try {
        if (image) replacement = await loader.loadAsync(new URL(image, manifestURL).href);
      } catch (error) {
        texture.dispose();
        throw error;
      }
      const height = Number.isFinite(definition.height) && definition.height > 0
        ? definition.height : definition.width * texture.image.height / texture.image.width;
      return mount({ ...definition, height }, texture, replacement);
    },
    pick(point) {
      const list = Array.from(props.values());
      const prop = list.findLast(item => propDistance(point, item, item) <= .18);
      if (prop) return placement(prop);
    },
    edit(id, values) {
      const prop = props.get(id);
      if (prop) return change(prop, values);
    },
    remove(id) {
      const prop = props.get(id);
      if (!prop) return;
      scene.remove(prop.mesh);
      if (!prop.asset) prop.texture.dispose();
      prop.replacement?.dispose();
      prop.mesh.material.dispose();
      props.delete(id);
      if (selected === id) selected = null;
      if (riding === prop) stopRide();
      if (nightDoor === prop) nightDoor = null;
    },
    select(id) { selected = id; },
    previewZone(zone) {
      if (!zone) {
        if (zoneLine) zoneLine.visible = false;
        return;
      }
      if (!zoneLine) {
        zoneLine = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({
          color: '#85fff1', depthTest: false, transparent: true, opacity: .9,
        }));
        zoneLine.frustumCulled = false;
        zoneLine.renderOrder = 4;
        scene.add(zoneLine);
      }
      const points = [], segments = Math.max(2, Math.ceil(zone.width / 2));
      for (const side of [-1, 1]) {
        for (let i = 0; i <= segments; i++) {
          const point = worldAt(zone.s + side * (i / segments - .5) * zone.width, zone.h + side * zone.height / 2);
          points.push(new THREE.Vector3(point.x, point.y, 0));
        }
      }
      zoneLine.geometry.dispose();
      zoneLine.geometry = new THREE.BufferGeometry().setFromPoints(points);
      zoneLine.visible = true;
    },
  };
}
