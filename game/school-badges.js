import * as THREE from '../vendor/three.module.min.js';
import { PANELS, worldAt } from './scenes.js?v=20261127e';
import { WORLD } from './world.js?v=20261123b';

const school = PANELS[1];
const badgeNames = new Map([
  ['01_badge_gate.png', 'gate'],
  ['02_badge_classroom.png', 'classroom'],
  ['03_badge_club.png', 'club'],
]);
const badgeKinds = [...badgeNames.values()];
const slotPixels = [1940, 2002, 2064];
const boardS = school.start + slotPixels[1] * school.pixelScale;
const boardH = (school.baseline - 290) * school.pixelScale;

export function schoolBadgeFor({ name, s }) {
  if (s >= school.start && s < school.start + school.length) return badgeNames.get(name);
}

export function createSchoolBadgeCollection() {
  const held = new Map();
  const placed = [];
  return {
    get held() { return held.size; },
    get lit() { return placed.length; },
    badgeAt(index) { return placed[index]; },
    collect({ id, schoolBadge }) {
      if (!id || !badgeKinds.includes(schoolBadge) || held.has(schoolBadge) || placed.includes(schoolBadge)) return false;
      held.set(schoolBadge, id);
      return true;
    },
    place() {
      const ids = [];
      for (const [badge, id] of held) {
        placed.push(badge);
        ids.push(id);
      }
      held.clear();
      return ids;
    },
    reset() {
      held.clear();
      placed.length = 0;
    },
  };
}

export function createSchoolBadgeBoard(scene) {
  const collection = createSchoolBadgeCollection();
  const loader = new THREE.TextureLoader();
  const textures = new Map();
  const geometry = new THREE.PlaneGeometry(1, 1);
  const width = 57 * school.pixelScale * (1 + boardH / WORLD.ringRadius);
  const height = 64 * school.pixelScale;
  const boardWidth = width * (1 + (slotPixels.at(-1) - slotPixels[0]) / 57);
  const sandEmitter = {
    ...worldAt(boardS, boardH - height / 2),
    id: 'school:badge-board', width: boardWidth,
  };
  const slots = slotPixels.map(x => {
    const s = school.start + x * school.pixelScale;
    const point = worldAt(s, boardH);
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, alphaTest: .05 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.renderOrder = .4;
    mesh.position.set(point.x, point.y, -1.8);
    mesh.rotation.z = -s / WORLD.ringRadius;
    mesh.scale.set(width, height, 1);
    scene.add(mesh);
    return { mesh, material, pulse: 0 };
  });
  let loading = false, retryAt = 0, visible = false;

  async function loadTextures() {
    loading = true;
    const missing = badgeKinds.filter(badge => !textures.has(badge));
    await Promise.allSettled(missing.map(async badge => {
      const url = new URL(`./assets/school/badge-${badge}.webp`, import.meta.url);
      const texture = await loader.loadAsync(url.href);
      texture.colorSpace = THREE.SRGBColorSpace;
      textures.set(badge, texture);
    }));
    retryAt = performance.now() + 5000;
    loading = false;
  }

  return {
    get held() { return collection.held; },
    get lit() { return collection.lit; },
    get sandEmitter() { return visible ? sandEmitter : null; },
    collect: collection.collect,
    reset: collection.reset,
    prompt(s, h) {
      if (collection.lit === slots.length || Math.abs(s - boardS) > 5.2 || h < -.8 || h > boardH + 2) return null;
      return { s: boardS, h: boardH + height / 2 + .4, blocked: collection.held === 0 };
    },
    place() {
      const firstSlot = collection.lit;
      const placedIds = collection.place();
      for (const slot of slots.slice(firstSlot, collection.lit)) slot.pulse = .45;
      return placedIds;
    },
    update(dt, progress, viewWidth, viewHeight) {
      const distance = boardS - progress * WORLD.totalLength;
      const gap = Math.abs(distance - Math.round(distance / WORLD.totalLength) * WORLD.totalLength);
      visible = gap < Math.max(viewWidth, viewHeight) * .75 + 10;
      if (visible && textures.size < badgeNames.size && !loading && performance.now() >= retryAt) void loadTextures();
      for (const [index, slot] of slots.entries()) {
        const texture = textures.get(collection.badgeAt(index));
        slot.mesh.visible = visible && Boolean(texture);
        if (!slot.mesh.visible) continue;
        if (slot.material.map !== texture) {
          slot.material.map = texture;
          slot.material.needsUpdate = true;
        }
        slot.pulse = Math.max(0, slot.pulse - dt);
        const pulse = 1 + .08 * Math.sin(Math.PI * slot.pulse / .45);
        slot.mesh.scale.set(width * pulse, height * pulse, 1);
      }
    },
  };
}
