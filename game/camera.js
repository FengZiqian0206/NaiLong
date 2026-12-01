import { WORLD, nearestPath, samplePath } from './world.js?v=20261123b';

// Anchor the view to the road, leaving jumping and falling motion to the player.
function placeCamera(pose, ground, viewHeight) {
  const offset = 3.5 + .2 * viewHeight + WORLD.radius + pose.lift;
  pose.x = ground.x - Math.sin(pose.angle) * offset;
  pose.y = ground.y + Math.cos(pose.angle) * offset;
  return pose;
}
export function createCameraPose(player, viewHeight = 28) {
  const ground = nearestPath(player.x, player.y);
  const height = Math.hypot(player.x, player.y) - WORLD.ringRadius;
  const pose = { x: 0, y: 0, angle: Math.atan2(ground.ny, ground.nx) - Math.PI / 2,
    lift: Math.min(.7, Math.max(0, height - WORLD.radius) * .08),
    fallLocked: Boolean(player.falling) || height < -2.6, recovering: false,
    progress: ground.progress, respawnId: player.respawnId ?? 0 };
  return placeCamera(pose, ground, viewHeight);
}
export function updateCameraPose(pose, player, dt, viewHeight = 28, riding = false) {
  if ((player.respawnId ?? 0) !== pose.respawnId) {
    return Object.assign(pose, createCameraPose(player, viewHeight));
  }
  const height = Math.hypot(player.x, player.y) - WORLD.ringRadius;
  if (!riding && (player.falling || height < -2.6)) { pose.fallLocked = true; return pose; }
  const playerGround = nearestPath(player.x, player.y);
  if (pose.fallLocked) {
    pose.fallLocked = false;
    pose.recovering = true;
  }
  let ground = playerGround;
  if (pose.recovering) {
    let travel = playerGround.progress - pose.progress;
    travel -= Math.round(travel);
    if (Math.abs(travel) * WORLD.totalLength < .12) pose.recovering = false;
    else ground = samplePath(pose.progress + travel * (1 - Math.exp(-16 * dt)));
  }
  pose.progress = ground.progress;
  const target = Math.atan2(ground.ny, ground.nx) - Math.PI / 2;
  const turn = Math.atan2(Math.sin(target - pose.angle), Math.cos(target - pose.angle));
  pose.angle += turn * (1 - Math.exp(-10 * dt));
  // A ride follows the object's position along the ring and keeps the boarding height.
  if (!riding) {
    const lift = Math.min(.7, Math.max(0, height - WORLD.radius) * .08);
    pose.lift += (lift - pose.lift) * (1 - Math.exp(-5 * dt));
  }
  return placeCamera(pose, ground, viewHeight);
}

export function frameRouteEnds(pose, viewWidth, viewHeight, endProgress = 1) {
  const halfWidth = viewWidth / 2, halfHeight = viewHeight / 2;
  const startDistance = pose.progress * WORLD.totalLength;
  const endDistance = (endProgress - pose.progress) * WORLD.totalLength;
  const atStart = startDistance < endDistance;
  const distance = atStart ? startDistance : endDistance;
  const limit = Math.min(WORLD.totalLength / 8, .9 * viewWidth + halfHeight);
  if (distance >= limit) return pose;

  // Level the view at the corresponding radial edge, then keep the entire
  // rotated viewport on the playable side of that edge.
  const fadeStart = Math.min(limit * .7, halfWidth);
  const t = Math.max(0, (distance - fadeStart) / (limit - fadeStart));
  const blend = t * t * (3 - 2 * t);
  const boundaryAngle = atStart ? 0 : -2 * Math.PI * endProgress;
  const diff = pose.angle - boundaryAngle;
  const tilt = Math.atan2(Math.sin(diff), Math.cos(diff));
  const framed = placeCamera({ ...pose, angle: pose.angle - tilt * (1 - blend) }, samplePath(pose.progress), viewHeight);
  const side = atStart ? 1 : -1;
  const delta = framed.angle - boundaryAngle;
  const angleCos = Math.cos(delta);
  const edge = halfWidth * angleCos + halfHeight * Math.abs(Math.sin(delta));
  const center = framed.x * Math.cos(boundaryAngle) + framed.y * Math.sin(boundaryAngle);
  const shift = Math.max(0, edge - side * center) * side / angleCos;
  framed.x += Math.cos(framed.angle) * shift;
  framed.y += Math.sin(framed.angle) * shift;
  framed.progress = nearestPath(framed.x, framed.y).progress;
  return framed;
}

// Capture overviewAngle once when starting from either endpoint of the blend.
// Holding that equivalent upright angle avoids a wrap jump while the player moves.
export function frameWholeRing(pose, viewWidth, viewHeight, blend,
  overviewAngle = Math.round(pose.angle / (Math.PI * 2)) * Math.PI * 2) {
  const amount = Math.max(0, Math.min(1, blend));
  if (amount === 0) return { ...pose, viewWidth, viewHeight, overviewBlend: 0 };
  const eased = amount * amount * amount * (amount * (amount * 6 - 15) + 10);
  const aspect = viewWidth / viewHeight;
  // The illustrations end at R+34. A one-percent crop falls inside their soft
  // exterior feather while filling the viewport's short dimension at any aspect.
  const overviewHeight = 1.98 * (WORLD.ringRadius + 34) / Math.min(1, aspect);
  const height = viewHeight + (overviewHeight - viewHeight) * eased;
  return { ...pose,
    x: amount === 1 ? 0 : pose.x * (1 - eased),
    y: amount === 1 ? 0 : pose.y * (1 - eased),
    angle: amount === 1 ? overviewAngle : pose.angle + (overviewAngle - pose.angle) * eased,
    viewWidth: height * aspect, viewHeight: height, overviewBlend: eased };
}
