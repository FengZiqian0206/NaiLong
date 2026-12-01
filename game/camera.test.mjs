import assert from 'node:assert/strict';
import { createCameraPose, updateCameraPose, frameRouteEnds, frameWholeRing } from './camera.js';
import { PHYSICS } from './physics.js?v=20261127e';
import { SPAWN, GOAL, PANELS } from './scenes.js?v=20261127e';
import { WORLD, samplePath, nearestPath } from './world.js';

const radians = degrees => degrees * Math.PI / 180;
const playerAt = (angle, height = WORLD.radius) => ({
  x: -Math.sin(angle) * (WORLD.ringRadius + height), y: Math.cos(angle) * (WORLD.ringRadius + height),
  nx: -Math.sin(angle), ny: Math.cos(angle), falling: false, respawnId: 0,
});
function screenVector(pose, x, y) {
  return { x: x * Math.cos(pose.angle) + y * Math.sin(pose.angle),
    y: -x * Math.sin(pose.angle) + y * Math.cos(pose.angle) };
}
function checkFollow(pose, player, viewHeight = 28) {
  const ground = nearestPath(player.x, player.y);
  const screen = screenVector(pose, ground.x - pose.x, ground.y - pose.y);
  assert.ok(Math.abs(screen.x) < 1e-10, 'the local road stays horizontally centered');
  assert.ok(Math.abs(screen.y + 3.5 + .2 * viewHeight + WORLD.radius + pose.lift) < 1e-10,
    'road framing is independent of player altitude');
}
const start = samplePath(0);
assert.ok(Math.abs(WORLD.ringRadius * Math.PI * 2 - WORLD.totalLength) < 1e-10);
assert.ok(start.x === 0 && start.y === WORLD.ringRadius && start.tx === 1 && start.ny === 1,
  'the clockwise ring starts at its top, with D pointing right');
assert.deepEqual(samplePath(1), start, 'one complete circuit returns to the exact start pose');
assert.deepEqual(WORLD.points[0], WORLD.points.at(-1), 'the minimap ring closes without a gap');
for (const fraction of [-1, -.2, 0, .25, .5, .75, .999, 1, 1.2, 2.3]) {
  const point = samplePath(fraction), again = samplePath(fraction + 1);
  assert.ok(point.progress >= 0 && point.progress < 1, 'negative and repeated route fractions wrap');
  assert.ok(Math.hypot(point.x - again.x, point.y - again.y) < 1e-10);
  assert.ok(Math.abs(Math.hypot(point.x, point.y) - WORLD.ringRadius) < 1e-10);
  assert.ok(Math.abs(point.tx * point.nx + point.ty * point.ny) < 1e-12, 'tangent and outward normal remain perpendicular');
  const nearest = nearestPath(point.x + point.nx * 3, point.y + point.ny * 3);
  assert.ok(Math.hypot(nearest.x - point.x, nearest.y - point.y) < 1e-10, 'radial nearest-point projection matches the ring');
  assert.ok(Math.abs(nearest.distance - 3) < 1e-10);
  assert.ok(nearest.progress >= 0 && nearest.progress < 1);
}
assert.ok(Number.isFinite(nearestPath(0, 0).x + nearestPath(0, 0).y), 'the center has a deterministic finite nearest point');

const endProgress = (PANELS.at(-1).start + PANELS.at(-1).length) / WORLD.totalLength;
for (const aspect of [390 / 844, 4 / 3, 16 / 9, 21 / 9]) {
  for (const [minHeight, minWidth] of [[28, 40], [56, 78]]) {
    const height = Math.max(minHeight, minWidth / aspect), width = height * aspect;
    for (const [point, side] of [[SPAWN, 1], [GOAL, -1]]) {
      const boundary = side > 0 ? 0 : endProgress;
      const axis = samplePath(boundary);
      const across = pose => pose.x * axis.tx + pose.y * axis.ty;
      const endpoint = frameRouteEnds(createCameraPose(point, height), width, height, endProgress);
      assert.ok(Math.abs(across(endpoint) * side - width / 2) < 1e-8, 'the endpoint meridian is flush with the edge');
      const hero = screenVector(endpoint, point.x - endpoint.x, point.y - endpoint.y);
      assert.ok(Math.abs(hero.x * side + width / 2 - .8) < .02, 'the character stays just inside the viewport');
      for (let distance = .01; distance < WORLD.totalLength / 8; distance += .25) {
        const ground = samplePath(boundary + side * distance / WORLD.totalLength);
        const framed = frameRouteEnds(createCameraPose(ground, height), width, height, endProgress);
        const tilt = framed.angle + 2 * Math.PI * boundary;
        const extent = Math.abs(Math.cos(tilt)) * width / 2 + Math.abs(Math.sin(tilt)) * height / 2;
        assert.ok(across(framed) * side >= extent - 1e-8, 'no rotated corner shows the area outside the playable route');
      }
    }
  }
}
for (const viewHeight of [28, 56, 86]) {
  const player = playerAt(0), pose = createCameraPose(player, viewHeight);
  checkFollow(pose, player, viewHeight);
  const roadY = screenVector(pose, 0 - pose.x, WORLD.ringRadius - pose.y).y;
  const screenFraction = .5 - roadY / viewHeight;
  const previousFraction = .5 + (3.5 + WORLD.radius) / viewHeight;
  assert.ok(Math.abs(screenFraction - previousFraction - .2) < 1e-10,
    'near, far and narrow framing lower the road by exactly 20% of viewport height');
}
for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2, radians(179)]) {
  const player = playerAt(angle), pose = createCameraPose(player);
  const gravity = screenVector(pose, -player.nx, -player.ny);
  assert.ok(Math.abs(gravity.x) < 1e-10 && Math.abs(gravity.y + 1) < 1e-10,
    'initial camera makes local gravity point straight down');
  checkFollow(pose, player);
}

for (const aspect of [390 / 844, .25, 1, 4 / 3, 16 / 9, 21 / 9, 32 / 9]) {
  const height = Math.max(28, 40 / aspect), width = height * aspect;
  const local = frameRouteEnds(createCameraPose(playerAt(-2.8), height), width, height, endProgress);
  const original = { ...local }, upright = Math.round(local.angle / (Math.PI * 2)) * Math.PI * 2;
  const near = frameWholeRing(local, width, height, 0, upright);
  assert.equal(near.x, local.x); assert.equal(near.y, local.y); assert.equal(near.angle, local.angle);
  assert.equal(near.viewWidth, width); assert.equal(near.viewHeight, height);
  const overview = frameWholeRing(local, width, height, 1, upright);
  assert.equal(overview.x, 0); assert.equal(overview.y, 0);
  assert.equal(overview.angle, upright, 'the completed view has one fixed upright orientation');
  assert.ok(Math.abs(overview.viewWidth / overview.viewHeight - aspect) < 1e-12);
  const shortSide = Math.min(overview.viewWidth, overview.viewHeight);
  assert.ok(Math.abs(shortSide / (2 * (WORLD.ringRadius + 34)) - .99) < 1e-12,
    'portrait and ultrawide views fill their short dimension with only a tiny feather crop');
  assert.ok(shortSide / 2 > WORLD.ringRadius, 'the complete playable ring fits even at aspect extremes');
  let previous = near;
  for (let step = 1; step <= 120; step++) {
    const framed = frameWholeRing(local, width, height, step / 120, upright);
    assert.ok(Math.hypot(framed.x, framed.y) <= Math.hypot(previous.x, previous.y) + 1e-10);
    assert.ok(framed.viewHeight >= previous.viewHeight, 'pullback enlarges the visible field continuously');
    assert.ok(Math.abs(framed.angle - previous.angle) < .06, 'the view eases instead of snapping its orientation');
    previous = framed;
  }
  assert.deepEqual(local, original, 'overview framing never changes the local or mounted-camera state');
}
// An unwrapped local angle can cross the bottom while V's animation is in
// progress. Reusing its captured upright target must not introduce a 2pi flip.
for (const duration of [1.3, 3]) for (const fps of [30, 60]) {
  const first = createCameraPose(playerAt(-Math.PI + .03));
  const upright = Math.round(first.angle / (Math.PI * 2)) * Math.PI * 2;
  let previous = frameWholeRing(first, 48, 28, 0, upright);
  const steps = Math.ceil(duration * fps);
  for (let step = 1; step <= steps; step++) {
    const fraction = step / steps;
    const local = { ...first, angle: first.angle - fraction * .15 };
    const framed = frameWholeRing(local, 48, 28, fraction, upright);
    assert.ok(Math.abs(framed.angle - previous.angle) < .2, 'entry and victory stay smooth across the angular seam');
    assert.ok(Number.isFinite(framed.x + framed.y + framed.viewWidth + framed.viewHeight));
    previous = framed;
  }
  const afterLaps = { ...first, angle: first.angle - Math.PI * 4 };
  const exitUpright = Math.round(afterLaps.angle / (Math.PI * 2)) * Math.PI * 2;
  previous = frameWholeRing(afterLaps, 48, 28, 1, exitUpright);
  for (let step = 1; step <= steps; step++) {
    const framed = frameWholeRing(afterLaps, 48, 28, 1 - step / steps, exitUpright);
    assert.ok(Math.abs(framed.angle - previous.angle) < .2, 'returning after multiple laps never spins extra turns');
    previous = framed;
  }
  assert.equal(previous.angle, afterLaps.angle, 'returning to local preserves its exact unwrapped angle');
}

const seamPlayer = playerAt(radians(179)), seamPose = createCameraPose(seamPlayer);
const initial = seamPose.angle;
Object.assign(seamPlayer, playerAt(radians(-179)));
updateCameraPose(seamPose, seamPlayer, 1 / 60);
assert.ok(seamPose.angle > initial && seamPose.angle - initial < radians(2),
  'crossing the angle seam takes the short two-degree turn');
for (let i = 0; i < 120; i++) updateCameraPose(seamPose, seamPlayer, 1 / 60);
assert.ok(Math.abs(seamPose.angle - initial - radians(2)) < 1e-8, 'stationary angle converges');

const target = playerAt(.7), whole = createCameraPose(playerAt(0)), split = { ...whole };
updateCameraPose(whole, target, 1 / 30);
updateCameraPose(split, target, 1 / 60);
updateCameraPose(split, target, 1 / 60);
assert.ok(Math.abs(whole.angle - split.angle) < 1e-12, 'smoothing is independent of frame splitting');

const routes = [];
// Sample two clockwise laps, including the closing seam. Mask holes require
// jumping, so a ground-only bot is not an appropriate camera traversal test.
for (const fps of [30, 60]) {
  const player = samplePath(0), pose = createCameraPose(player), dt = 1 / fps;
  const initialAngle = pose.angle;
  const laps = 2, frames = Math.ceil(laps * WORLD.totalLength / PHYSICS.speed * fps);
  let maxStep = 0, maxLag = 0;
  for (let frame = 1; frame <= frames; frame++) {
    Object.assign(player, samplePath(Math.min(laps, frame * dt * PHYSICS.speed / WORLD.totalLength)));
    player.x += player.nx * WORLD.radius; player.y += player.ny * WORLD.radius;
    const previous = pose.angle;
    updateCameraPose(pose, player, dt);
    checkFollow(pose, player);
    assert.ok(Number.isFinite(pose.x + pose.y + pose.angle), 'camera pose remains finite');
    assert.ok(screenVector(pose, player.tx, player.ty).x > 0, 'D progresses toward screen-right around the ring');
    const targetAngle = Math.atan2(player.ny, player.nx) - Math.PI / 2;
    const lag = Math.abs(Math.atan2(Math.sin(targetAngle - pose.angle), Math.cos(targetAngle - pose.angle)));
    maxStep = Math.max(maxStep, Math.abs(pose.angle - previous));
    maxLag = Math.max(maxLag, lag);
  }
  assert.equal(player.progress, 0, 'two laps close at the start without clamping the route endpoint');
  assert.ok(maxStep < .2, 'turns stay smooth without angle-wrap spins');
  assert.ok(maxLag < Math.PI / 2, 'ground remains in the lower half of the view');
  for (let frame = 0; frame < fps * 2; frame++) updateCameraPose(pose, player, dt);
  assert.ok(Math.abs(pose.angle - initialAngle + laps * Math.PI * 2) < 1e-8,
    'continuous camera rotation completes two clockwise laps without seam resets');
  const turns = Math.abs(pose.angle - initialAngle) / (2 * Math.PI);
  routes.push({ fps, seconds: frames * dt, turns, maximumTurnDegreesPerFrame: maxStep * 180 / Math.PI,
    maximumLagDegrees: maxLag * 180 / Math.PI });

  const grounded = playerAt(0), jumping = createCameraPose(grounded), originalY = jumping.y;
  Object.assign(grounded, playerAt(0, WORLD.radius + 25));
  for (let frame = 0; frame < fps * 2; frame++) {
    updateCameraPose(jumping, grounded, dt);
    assert.ok(jumping.y - originalY >= 0 && jumping.y - originalY <= .7 + 1e-10,
      'even a large jump gives the camera at most a tiny vertical offset');
  }
  const highestLift = jumping.lift;
  Object.assign(grounded, playerAt(0));
  for (let frame = 0; frame < fps * 2; frame++) updateCameraPose(jumping, grounded, dt);
  assert.ok(jumping.lift < .0001 && jumping.lift < highestLift, 'landing eases back to the same road framing');

  const falling = playerAt(0), fixed = createCameraPose(falling), beforeFall = { ...fixed };
  Object.assign(falling, playerAt(0, -1.5));
  updateCameraPose(fixed, falling, dt);
  assert.ok(Math.hypot(fixed.x - beforeFall.x, fixed.y - beforeFall.y) < 1e-10 && fixed.angle === beforeFall.angle,
    'an early fall never pulls the camera below its road baseline');
  Object.assign(falling, playerAt(.2, -3), { falling: true });
  updateCameraPose(fixed, falling, dt);
  assert.ok(fixed.fallLocked);
  const frozen = { ...fixed };
  Object.assign(falling, playerAt(.6, -20), { falling: true });
  for (let frame = 0; frame < fps; frame++) updateCameraPose(fixed, falling, dt, 56);
  assert.deepEqual(fixed, frozen, 'fall lock freezes position, rotation and zoom framing until respawn');
  Object.assign(falling, playerAt(.6));
  updateCameraPose(fixed, falling, dt);
  assert.ok(!fixed.fallLocked && fixed.recovering, 'an air jump can recover the view without triggering a respawn');
  assert.ok(Math.hypot(fixed.x-frozen.x,fixed.y-frozen.y)<WORLD.ringRadius*.6,
    'recovery eases to the player instead of teleporting');
  for (let frame = 0; frame < fps; frame++) updateCameraPose(fixed, falling, dt);
  assert.ok(!fixed.recovering, 'the camera resumes normal following after catching up');
  checkFollow(fixed, falling);
  falling.respawnId++;
  updateCameraPose(fixed, falling, dt, 56);
  assert.ok(!fixed.fallLocked && fixed.respawnId === falling.respawnId, 'respawn snaps and unlocks the camera');
  checkFollow(fixed, falling, 56);

  const radialFall = createCameraPose(playerAt(0));
  updateCameraPose(radialFall, playerAt(0, -3), dt);
  assert.ok(radialFall.fallLocked, 'radial depth also protects samples without a physics fall flag');

  const boarding = playerAt(-1, WORLD.radius + 4), ride = createCameraPose(boarding);
  const boarded = { ...ride };
  for (const height of [26, -9]) updateCameraPose(ride, playerAt(-1, height), 1, 28, true);
  assert.ok(Math.hypot(ride.x - boarded.x, ride.y - boarded.y) < 1e-10);
  assert.equal(ride.lift, boarded.lift, 'going straight up or down leaves the ride camera still');
  const ridden = playerAt(-1.2, -9);
  updateCameraPose(ride, ridden, dt, 28, true);
  assert.equal(ride.progress, nearestPath(ridden.x, ridden.y).progress);
  assert.equal(ride.lift, boarded.lift, 'travel around the ring does not alter the boarding height');
  assert.equal(ride.fallLocked, false, 'a ride below the road can still be followed horizontally');
  checkFollow(ride, ridden);
  const mounted = { ...ride };
  frameWholeRing(ride, 48, 28, .5);
  assert.deepEqual(ride, mounted, 'zooming to the whole ring preserves the mounted vertical lock');
  updateCameraPose(ride, playerAt(-1.2), dt);
  assert.ok(ride.lift < boarded.lift, 'normal vertical framing resumes after leaving the object');
}
console.log(JSON.stringify({ ok: true, routes }, null, 2));
