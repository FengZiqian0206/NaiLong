import * as THREE from '../vendor/three.module.min.js';
import { PANELS, floorPoint, worldAt } from './scenes.js?v=20261127e';
import { WORLD } from './world.js?v=20261123b';

export const STUDENT_PROP_ID = '00de9d31-5d06-4647-ac89-bd196368bd27';
const school = PANELS[1];
// The sidewalk to the left of the school gate, and the center of the blue double door.
export const STUDENT_START = school.start + 18 * school.pixelScale;
export const CLASSROOM_DOOR = school.start + 496 * school.pixelScale;
const ground = floorPoint(STUDENT_START).h - WORLD.radius;
const spriteHeight = 2;
const followingGap = 2.35;
const doorReach = 2.35;
const classroomFootInset = .16;
const walkSpeed = 17;
const clamp = THREE.MathUtils.clamp;

export function createSchoolEscort() {
  let stage, s, direction;
  function reset() {
    stage = 'waiting';
    s = STUDENT_START;
    direction = 0;
  }
  reset();

  return {
    get stage() { return stage; },
    get s() { return s; },
    get direction() { return direction; },
    reset,
    canTalk(playerS, height) {
      return stage === 'waiting' && Math.abs(playerS - s) <= 2.8 &&
        Math.abs(height - (ground + spriteHeight / 2)) <= 1.9;
    },
    get prompt() { return { s, h: ground + spriteHeight + .26 }; },
    accept() {
      if (stage === 'waiting') stage = 'following';
    },
    step(playerS, height, grounded, dt) {
      if (stage === 'following') {
        const atDoor = grounded && Math.abs(playerS - CLASSROOM_DOOR) <= doorReach &&
          Math.abs(height - ground - WORLD.radius) <= 1;
        if (atDoor && Math.abs(s - playerS) <= 5.5) stage = 'approaching-door';
      }
      if (stage !== 'following' && stage !== 'approaching-door') return false;

      const difference = playerS - s;
      const followTarget = s + Math.sign(difference) * Math.max(0, Math.abs(difference) - followingGap);
      const target = stage === 'approaching-door' ? CLASSROOM_DOOR : clamp(followTarget, school.start + .8, CLASSROOM_DOOR);
      const distance = target - s;
      const speed = stage === 'approaching-door' ? walkSpeed : Math.min(walkSpeed, Math.abs(distance) * 7);
      const movement = clamp(distance, -speed * dt, speed * dt);
      s += movement;
      direction = Math.abs(movement) > .2 * dt ? Math.sign(movement) : 0;

      if (stage !== 'approaching-door' || Math.abs(s - CLASSROOM_DOOR) > .001) return false;
      stage = 'arrived';
      s = CLASSROOM_DOOR;
      direction = 0;
      return true;
    },
  };
}

export function createSchoolStudent(scene, escort) {
  const loader = new THREE.TextureLoader();
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.renderOrder = .65;
  mesh.scale.set(spriteHeight * 282 / 316, spriteHeight, 1);
  mesh.visible = false;
  scene.add(mesh);

  const sandEmitter = { id: 'school:student', width: mesh.scale.x * .84 };
  let sprites, loading = false, retryAt = 0, phase = 0;
  async function loadSprites() {
    loading = true;
    const results = await Promise.allSettled(['left', 'idle', 'right'].map(pose =>
      loader.loadAsync(new URL(`./assets/school/xiaohe-${pose}.png`, import.meta.url).href)));
    const textures = results.map(result => result.value);
    const fallback = textures[1] ?? textures.find(Boolean);
    if (fallback) {
      for (const texture of textures) if (texture) texture.colorSpace = THREE.SRGBColorSpace;
      sprites = textures.map(texture => texture ?? fallback);
      material.map = sprites[1];
      material.needsUpdate = true;
    } else retryAt = performance.now() + 5000;
    loading = false;
  }

  return {
    get ready() { return Boolean(sprites); },
    get sandEmitter() { return mesh.visible ? sandEmitter : null; },
    update(dt, cameraS, viewWidth, viewHeight, editing) {
      const distance = escort.s - cameraS;
      const gap = Math.abs(distance - Math.round(distance / WORLD.totalLength) * WORLD.totalLength);
      const visibleRange = Math.max(viewWidth, viewHeight) * .75 + 5;
      if (!sprites && !loading && gap <= visibleRange + 24 && performance.now() >= retryAt) void loadSprites();
      mesh.visible = Boolean(sprites) && !editing && gap <= visibleRange;
      if (!mesh.visible) return;

      phase = escort.direction ? phase + dt * 17 : 0;
      // Ease down to the painted pavement under the classroom door.
      const doorDistance = Math.abs(escort.s - CLASSROOM_DOOR);
      const footInset = classroomFootInset * (1 - THREE.MathUtils.smoothstep(doorDistance, 0, doorReach));
      const point = worldAt(escort.s, ground - footInset + spriteHeight / 2 + .07 * Math.abs(Math.sin(phase)));
      mesh.position.set(point.x, point.y, -1);
      mesh.rotation.z = -escort.s / WORLD.ringRadius;
      sandEmitter.x = point.x - point.nx * spriteHeight * .48;
      sandEmitter.y = point.y - point.ny * spriteHeight * .48;
      sandEmitter.nx = point.nx;
      sandEmitter.ny = point.ny;
      material.map = sprites[escort.direction + 1];
    },
  };
}
