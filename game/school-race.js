import * as THREE from '../vendor/three.module.min.js';
import { PHYSICS, WORLD } from './physics.js?v=20261127e';
import { PANELS, TRANSITIONS, floorPoint, transitionTop, worldAt } from './scenes.js?v=20261127e';

const school = PANELS[1];
const connector = TRANSITIONS[1];
export const SCHOOL_RACE_START = school.start + 2061 * school.pixelScale;
// The end of the blue railing on transition-2-3.jpg (source x = 1025).
export const SCHOOL_RACE_FINISH = 289.803;
const opponentSpeed = PHYSICS.speed * .88;
const runnerHeight = 2.24;
// Align the runner's feet with the painted walkway just below the collision surface.
const runnerFootInset = .3;
const startGround = floorPoint(SCHOOL_RACE_START).h - WORLD.radius;
const startReach = 1.85;

export function isPlacedRaceRunner({ name, s }) {
  return name === 'exec-f9b26493-7ca1-463f-91b9-41b96b2d39af.png' && Math.abs(s - SCHOOL_RACE_START) < 6;
}

export function createSchoolRace() {
  let stage, s, remaining, result;
  function reset() {
    stage = 'idle';
    s = SCHOOL_RACE_START;
    remaining = 0;
    result = null;
  }
  reset();

  return {
    get stage() { return stage; },
    get s() { return s; },
    get countdown() { return Math.ceil(remaining); },
    get result() { return result; },
    get active() { return stage === 'countdown' || stage === 'running'; },
    reset,
    prompt(playerS, height) {
      if (stage === 'idle' && Math.abs(playerS - s) <= startReach &&
          Math.abs(height - (startGround + WORLD.radius)) <= 1.2) {
        return { s, h: startGround - runnerFootInset + runnerHeight + .35 };
      }
    },
    start() {
      reset();
      stage = 'countdown';
      remaining = 3;
    },
    waitForStart(dt) {
      if (stage !== 'countdown') return false;
      remaining = Math.max(0, remaining - dt);
      if (remaining > 1e-8) return true;
      remaining = 0;
      stage = 'running';
      return false;
    },
    step(beforeS, playerS, dt) {
      if (stage !== 'running') return null;
      const nextS = s + opponentSpeed * dt;
      const playerCrossing = playerS >= SCHOOL_RACE_FINISH && playerS > beforeS
        ? Math.max(0, (SCHOOL_RACE_FINISH - beforeS) / (playerS - beforeS))
        : Infinity;
      const opponentCrossing = nextS >= SCHOOL_RACE_FINISH
        ? (SCHOOL_RACE_FINISH - s) / (nextS - s)
        : Infinity;
      const crossing = Math.min(playerCrossing, opponentCrossing);
      if (crossing === Infinity) {
        s = nextS;
        return null;
      }
      s = Math.min(SCHOOL_RACE_FINISH, s + opponentSpeed * dt * crossing);
      stage = 'result';
      result = Math.abs(playerCrossing - opponentCrossing) < 1e-8
        ? 'raceTie' : playerCrossing < opponentCrossing ? 'raceWon' : 'raceLost';
      return result;
    },
  };
}

export function createSchoolRaceArtwork(scene, race) {
  const loader = new THREE.TextureLoader();
  function sprite(filename, height, aspect, offsetX, order) {
    const geometry = new THREE.PlaneGeometry(1, 1).translate(offsetX, .5, 0);
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(height * aspect, height, 1);
    mesh.renderOrder = order;
    mesh.visible = false;
    scene.add(mesh);
    const sandEmitter = { id: filename, width: mesh.scale.x * .86 };
    let loading = false, retryAt = 0;

    return {
      get ready() { return Boolean(material.map); },
      get sandEmitter() { return mesh.visible ? sandEmitter : null; },
      update(s, ground, gap, range, angle = 0) {
        if (!material.map && !loading && gap <= range + 18 && performance.now() >= retryAt) {
          loading = true;
          loader.loadAsync(new URL(`./assets/school/${filename}`, import.meta.url).href)
            .then(texture => {
              texture.colorSpace = THREE.SRGBColorSpace;
              material.map = texture;
              material.needsUpdate = true;
            })
            .catch(() => { retryAt = performance.now() + 5000; })
            .finally(() => { loading = false; });
        }
        mesh.visible = Boolean(material.map) && gap <= range;
        if (!mesh.visible) return;
        const point = worldAt(s, ground);
        mesh.position.set(point.x, point.y, -1);
        mesh.rotation.z = -s / WORLD.ringRadius + angle;
        sandEmitter.x = point.x;
        sandEmitter.y = point.y;
        sandEmitter.nx = point.nx;
        sandEmitter.ny = point.ny;
      },
    };
  }
  const runner = sprite('race-runner.webp', runnerHeight, 230 / 288, 0, .65);
  const flag = sprite('race-finish-flag.webp', 3.05, 171 / 320, .32, .6);
  const flagGround = transitionTop(connector, SCHOOL_RACE_FINISH);
  let phase = 0;

  return {
    get ready() { return runner.ready; },
    get sandEmitter() { return runner.sandEmitter; },
    update(dt, cameraS, viewWidth, viewHeight, editing) {
      const gap = s => {
        const distance = s - cameraS;
        return Math.abs(distance - Math.round(distance / WORLD.totalLength) * WORLD.totalLength);
      };
      const range = Math.max(viewWidth, viewHeight) * .75 + 5;
      const running = race.stage === 'running';
      phase = running ? phase + dt * 18 : 0;
      const ground = race.s < connector.start ? startGround : transitionTop(connector, race.s);
      runner.update(race.s, ground - runnerFootInset + .12 * Math.abs(Math.sin(phase)),
        editing ? Infinity : gap(race.s), range, running ? -.12 + .05 * Math.sin(phase) : 0);
      flag.update(SCHOOL_RACE_FINISH, flagGround, gap(SCHOOL_RACE_FINISH), range);
    },
  };
}
