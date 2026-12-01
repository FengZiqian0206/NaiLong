import * as THREE from '../vendor/three.module.min.js';

const capacity = 3;
const impulses = {
  jump: { duration: .42, reach: 6.6, force: .37, stretch: .89 },
  doubleJump: { duration: .52, reach: 8.4, force: .91, stretch: 1.12 },
  land: { duration: .36, reach: 6.1, force: .32, stretch: .55 },
  interact: { duration: .47, reach: 7.3, force: .66, stretch: .98 },
};

export const spaceWarpFragment = `
  uniform int spaceWarpCount;
  uniform vec4 spaceWarpStates[${capacity}], spaceWarpShapes[${capacity}];

  vec4 spaceWarpOffset(vec2 world) {
    vec2 refraction = vec2(0.), dispersion = vec2(0.);
    for (int i = 0; i < ${capacity}; i++) {
      if (i >= spaceWarpCount) break;
      vec4 state = spaceWarpStates[i], shape = spaceWarpShapes[i];
      vec2 relative = world - state.xy;
      float age = state.z;
      float crest = mix(.75, shape.z, age * (2. - age));
      float rangeSquared = dot(relative, relative);
      float reach = (crest + 1.5) * max(1., shape.w);
      if (rangeSquared < .001 || rangeSquared > reach * reach) continue;

      vec2 direction = relative * inversesqrt(rangeSquared);
      vec2 flattened = relative + shape.xy * dot(relative, shape.xy) * (1. / shape.w - 1.);
      float angle = atan(direction.y, direction.x);
      float edge = length(flattened) - crest - .13 * sin(angle * 5. - age * 4.);
      float width = mix(.55, .93, age);
      float front = 1. - smoothstep(.04, width, abs(edge));
      float echo = 1. - smoothstep(.03, width * .74, abs(edge + .83));
      float life = smoothstep(0., .11, age) * (1. - smoothstep(.29, 1., age));
      float force = state.w * life * (.88 + .12 * sin(angle * 3. + age * 5.));
      vec2 shear = direction + .19 * vec2(-direction.y, direction.x);
      refraction += shear * (front - .48 * echo) * force;
      dispersion += direction * (front + .52 * echo) * force * .20;
    }
    return vec4(refraction * min(1., .95 / max(.001, length(refraction))),
      dispersion * min(1., .22 / max(.001, length(dispersion))));
  }
`;

export function createSpaceWarp() {
  const uniforms = {
    spaceWarpCount: { value: 0 },
    spaceWarpStates: { value: Array.from({ length: capacity }, () => new THREE.Vector4()) },
    spaceWarpShapes: { value: Array.from({ length: capacity }, () => new THREE.Vector4()) },
  };
  const active = [];
  const worldPosition = new THREE.Vector3();
  let triggerCount = 0, lastKind = null, lastOrigin = null;

  function update(timeSeconds) {
    for (let i = active.length - 1; i >= 0; i--) {
      if (timeSeconds - active[i].start >= active[i].duration) active.splice(i, 1);
    }
    uniforms.spaceWarpCount.value = active.length;
    for (let i = 0; i < active.length; i++) {
      const { x, y, nx, ny, start, duration, force, reach, stretch } = active[i];
      const age = Math.max(0, (timeSeconds - start) / duration);
      uniforms.spaceWarpStates.value[i].set(x, y, age, force);
      uniforms.spaceWarpShapes.value[i].set(nx, ny, reach, stretch);
    }
  }

  return {
    uniforms,
    trigger(kind, origin, timeSeconds, strength = 1) {
      if (!Object.hasOwn(impulses, kind) || !(strength > 0)) return;
      const { x, y } = origin.isObject3D ? origin.getWorldPosition(worldPosition) : origin;
      const nx = origin.nx ?? x, ny = origin.ny ?? y;
      const length = Math.hypot(nx, ny);
      const preset = impulses[kind];
      if (active.length === capacity) active.shift();
      active.push({ ...preset, x, y, nx: length ? nx / length : 0, ny: length ? ny / length : 1,
        start: timeSeconds, force: preset.force * Math.min(strength, 1) });
      triggerCount++;
      lastKind = kind;
      lastOrigin = { x, y };
      update(timeSeconds);
    },
    update,
    reset() {
      active.length = 0;
      uniforms.spaceWarpCount.value = 0;
      triggerCount = 0;
      lastKind = lastOrigin = null;
    },
    get diagnostics() {
      return { activeCount: active.length, triggerCount, lastKind, lastOrigin };
    },
  };
}
