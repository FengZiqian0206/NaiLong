import * as THREE from '../../../vendor/three.module.min.js';
import { worldAt } from '../../scenes.js?v=20261127e';
import { createMusicPerformance } from './music-performance.js?v=20261204-level56';

// Reuse the existing published music prop, including its native proximity/E
// prompt and original location. Its saved layout and image popup are unchanged.
export const MUSIC_PROP_ID = '4cf7f478-eb80-4e0c-bc05-59d40a480fbf';

export function createCommunityMusic(root, options) {
  const performance = createMusicPerformance(root, options);
  const canvas = root.querySelector('canvas');
  const hit = root.ownerDocument.createElement('button');
  hit.type = 'button'; hit.className = 'community-music-entry'; hit.hidden = true;
  hit.setAttribute('aria-label', '打开音乐地砖，演奏音符'); root.append(hit);
  const projected = new THREE.Vector3();
  let enabled = false;
  hit.addEventListener('click', () => { if (enabled) { hit.hidden = true; performance.open(); } });
  return {
    get active() { return performance.active; },
    open() { hit.hidden = true; performance.open(); },
    close: performance.close,
    update({ prompt, camera, enabled: allow }) {
      enabled = Boolean(allow && prompt && !performance.active);
      hit.hidden = !enabled;
      if (!enabled) return;
      const box = root.getBoundingClientRect(), surface = canvas.getBoundingClientRect();
      const corners = [];
      // The existing sprite is 12.4 × 5.35 world units. The prompt follows its
      // current position, so moving the prop in the shared editor still works.
      for (const s of [prompt.s - 6.2, prompt.s + 6.2]) for (const h of [prompt.h - .26, prompt.h - .26 - 5.35]) {
        const point = worldAt(s, h); projected.set(point.x, point.y, -1).project(camera);
        corners.push({ x: surface.left - box.left + (projected.x + 1) * surface.width / 2,
          y: surface.top - box.top + (1 - projected.y) * surface.height / 2 });
      }
      const left = Math.min(...corners.map(p => p.x)), right = Math.max(...corners.map(p => p.x));
      const top = Math.min(...corners.map(p => p.y)), bottom = Math.max(...corners.map(p => p.y));
      Object.assign(hit.style, { left: left + 'px', top: top + 'px', width: right - left + 'px', height: bottom - top + 'px' });
      hit.hidden = right <= left || bottom <= top || right < 0 || left > box.width || bottom < 0 || top > box.height;
    },
    dispose() { enabled = false; hit.remove(); performance.dispose(); },
  };
}
