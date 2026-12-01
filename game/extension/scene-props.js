import { PANELS } from '../scenes.js?v=20261127e';
import { WORLD } from '../world.js?v=20261123b';

// The authored rectangles live in the same pixel space as their background.
// Save only ordinary prop placements in the shared layout and in local drafts.
export function scenePropAssets(groups) {
  const assets = new Map();
  for (const [index, definitions] of groups) {
    const panel = PANELS[index], scale = panel.pixelScale;
    const point = (x, y) => ({ s: panel.start + x * scale, h: (panel.baseline - y) * scale });
    for (const sprite of definitions) {
      const { id, name, nameZh, x, y, width, height, path, requires = [], interactive = true, behavior = 'scene' } = sprite;
      if (assets.has(id)) throw new Error('Duplicate scene prop: ' + id);
      const definition = { id, asset: id, name, nameZh, ...point(x + width / 2, y + height / 2),
        width: width * scale, height: height * scale, requires, interactive, behavior };
      if (path) definition.motion = { path: path.map(([px, py]) => point(px, py)) };
      assets.set(id, { ...sprite, panel, definition });
    }
  }
  return assets;
}

export function sceneBounds(prop, pose, state = {}) {
  const panel = prop.sceneAsset.panel, scale = panel.pixelScale;
  const width = prop.width / scale, height = prop.height / scale;
  const cx = (pose.s - panel.start) / scale, cy = panel.baseline - pose.h / scale;
  return { x: cx - width / 2, y: cy - height / 2, width, height, cx, cy,
    homeX: (prop.s - panel.start) / scale - width / 2,
    homeY: panel.baseline - prop.h / scale - height / 2,
    turn: pose.turn ?? 0, visible: state.visible !== false && prop.fadeTime === null && !prop.fall?.gone,
    interactive: prop.interactive && state.enabled !== false };
}

export function offsetScenePose(pose, asset, state) {
  if (!asset || !state || !(state.dx || state.dy || state.turn)) return pose;
  const scale = asset.panel.pixelScale;
  return { ...pose, s: pose.s + (state.dx || 0) * scale, h: pose.h - (state.dy || 0) * scale,
    turn: (pose.turn || 0) + (state.turn || 0) };
}

export function sceneReach(prop, pose, point) {
  const asset = prop.sceneAsset, box = asset?.reach;
  if (!box) return null;
  const x = (point.s - pose.s) / prop.width * asset.width + asset.width / 2;
  const y = (pose.h - point.h) / prop.height * asset.height + asset.height / 2;
  if (x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height) return Infinity;
  const scale = asset.panel.pixelScale;
  return Math.hypot(x - box.x - box.width / 2, y - box.y - box.height / 2) * scale * .015;
}

// A path can be authored from either shore. A follows decreasing screen x.
export function trackDirection(prop, direction) {
  const path = prop.motion?.path;
  if (!prop.sceneAsset || !path?.length || prop.travel?.mode !== 'path') return direction;
  for (let i = 1; i < path.length; i++) {
    const ds = path[i].s - path[0].s;
    const clockwise = ds - WORLD.totalLength * Math.round(ds / WORLD.totalLength);
    if (Math.abs(clockwise) > 1e-6) return direction * Math.sign(clockwise);
  }
  return direction;
}
