import * as THREE from '../vendor/three.module.min.js';

const capacity = 5;
const lifetime = 1.22;
const waveStart = .42;
const waveTravel = 9.35;
const waveRate = 3.45;
const tau = 2 * Math.PI;
const defaultColor = '#b8bbff';

const pulseUniforms = `
  uniform int particlePulseCount;
  uniform vec4 particlePulseState[${capacity}];
`;

export const particlePushShader = `
  ${pulseUniforms}

  vec2 particlePush(vec2 world) {
    if (particlePulseCount == 0) return vec2(0.);
    vec2 push = vec2(0.);
    for (int i = 0; i < ${capacity}; i++) {
      if (i >= particlePulseCount) break;
      vec4 pulse = particlePulseState[i];
      vec2 delta = world - pulse.xy;
      float rangeSquared = dot(delta, delta);
      if (rangeSquared >= 9.2 * 9.2) continue;

      float range = sqrt(rangeSquared);
      // Each grain reacts when the expanding crest reaches its original position.
      float arrival = -log(1. - max(0., range - ${waveStart}) / ${waveTravel}) / ${waveRate};
      float sinceArrival = pulse.z - arrival;
      float pressure = smoothstep(-.035, .105, sinceArrival)
        * (1. - smoothstep(.16, .54, sinceArrival));
      float falloff = 1. - smoothstep(3.6, 9.2, range);
      push += delta / max(.11, range) * pressure * falloff * 2.85;
    }
    return push * min(1., 3.4 / max(.001, length(push)));
  }
`;

export function createParticlePushUniforms() {
  return {
    particlePulseCount: { value: 0 },
    particlePulseState: { value: Array.from({ length: capacity }, () => new THREE.Vector4()) },
  };
}

const pulseVertex = `
  ${pulseUniforms}
  uniform vec3 pulsePigments[${capacity}];
  attribute float pulseSlot;

  float crestRadius(float age) {
    return ${waveStart} + ${waveTravel} * (1. - exp(-${waveRate} * age));
  }

  vec3 prism(float angle) {
    return vec3(.51) + .47 * cos(angle + vec3(0., 4.19, 2.09));
  }
`;

function addEffect(scene, name, objectType, geometry, uniforms, renderOrder, vertexShader, fragmentShader) {
  geometry.setAttribute('pulseSlot',
    new THREE.InstancedBufferAttribute(Float32Array.from({ length: capacity }, (_, i) => i), 1));
  geometry.instanceCount = 0;
  const effect = new objectType(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false,
  }));
  effect.name = name;
  effect.renderOrder = renderOrder;
  effect.frustumCulled = false;
  effect.visible = false;
  scene.add(effect);
  return effect;
}

export function createParticlePulse(scene) {
  const uniforms = createParticlePushUniforms();
  const effectUniforms = {
    ...uniforms,
    pulsePigments: { value: Array.from({ length: capacity }, () => new THREE.Color(defaultColor)) },
    viewportHeight: { value: 720 },
  };
  const waves = addEffect(scene, 'Particle pulse waves', THREE.Mesh,
    new THREE.InstancedBufferGeometry().copy(new THREE.RingGeometry(.3, 1, 120)),
    effectUniforms, 1.66, `
      ${pulseVertex}
      varying vec2 relative;
      varying vec3 sceneTint;
      varying float age, radius, twist;

      void main() {
        int slot = int(pulseSlot);
        vec4 pulse = particlePulseState[slot];
        age = pulse.z;
        twist = pulse.w;
        sceneTint = pulsePigments[slot];
        radius = crestRadius(age);
        float ring = length(position.xy);
        float distance = mix(max(.006, radius - 2.45), radius + .95, (ring - .3) / .7);
        relative = position.xy * distance / ring;
        gl_Position = projectionMatrix * viewMatrix * vec4(pulse.xy + relative, .76, 1.);
      }
    `, `
      varying vec2 relative;
      varying vec3 sceneTint;
      varying float age, radius, twist;

      float band(float distance, float halfWidth, float feather) {
        return 1. - smoothstep(halfWidth, halfWidth + feather, abs(distance));
      }

      void main() {
        float angle = atan(relative.y, relative.x);
        float radial = length(relative);
        float ripple = (sin(angle * 7. + twist + age * 9.) * .080
          + sin(angle * 13. - twist - age * 6.) * .037) * smoothstep(.5, 3., radius);
        float offset = radial - radius - ripple;
        float antiAlias = clamp(fwidth(radial), .014, .16);
        float broken = .36 + .64 * smoothstep(-.42, .54, sin(angle * 9. - twist + age * 8.));
        float wisp = .3 + .7 * smoothstep(-.65, .54, sin(angle * 15. + twist + age * 10.));
        float edge = band(offset, .082, .075 + antiAlias) * .75;
        float core = band(offset - .038, .017, .013 + antiAlias) * broken;
        float veil = band(offset + .04, .23, .49) * .32;
        float echo = band(offset + .32 + age * .58, .041, .070 + antiAlias) * wisp * .65;
        float thread = band(offset + .72 + age * 1.28, .016, .045 + antiAlias) * broken * .49;
        float split = angle * 2. + twist + age * 4.2;
        vec3 rainbow = vec3(.52) + .46 * cos(split + vec3(0., 4.19, 2.09));
        vec3 contrast = vec3(.52) + .46 * cos(split + vec3(2.09, 0., 4.19));
        vec3 wash = mix(rainbow, sceneTint, .16);
        float total = edge + core + veil + echo + thread;
        vec3 color = (wash * (.55 * edge + veil) + mix(wash, vec3(1., .97, .92), .67) * core
          + mix(contrast, sceneTint, .16) * (echo + thread)) / max(.001, total);
        float life = smoothstep(-.008, .043, age) * (1. - smoothstep(.26, .86, age));
        gl_FragColor = vec4(color, min(.94, total) * life);
        #include <colorspace_fragment>
      }
    `);

  const grains = new THREE.InstancedBufferGeometry();
  const count = 176;
  const seeds = new Float32Array(count * 3);
  // A fixed low-discrepancy fan gives every direction both tiny grains and larger glints.
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = (i * .61803398875 % 1) * tau;
    seeds[i * 3 + 1] = i * .75487766625 % 1;
    seeds[i * 3 + 2] = i * .56984029099 % 1;
  }
  grains.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const sparks = addEffect(scene, 'Particle pulse sparks', THREE.Points, grains,
    effectUniforms, 2.4, `
      ${pulseVertex}
      uniform float viewportHeight;
      varying vec3 tint;
      varying vec2 axis;
      varying float opacity, faceted, stretch;

      void main() {
        int slot = int(pulseSlot);
        vec4 pulse = particlePulseState[slot];
        float energy = position.y;
        float variation = position.z;
        float delay = .095 * variation * variation;
        float age = max(0., pulse.z - delay);
        float angle = position.x + pulse.w + (.4 - energy) * age;
        float life = mix(.44, 1.13, variation);
        float size = mix(.085, .49, pow(energy, 3.6));
        float reach = mix(.74, 1.35, variation) * crestRadius(age * mix(.78, 1.67, energy));
        float spray = reach + mix(.16, 1.48, energy * energy);
        vec2 direction = vec2(cos(angle), sin(angle));
        vec2 point = pulse.xy + direction * spray;
        vec2 screenDirection = (viewMatrix * vec4(direction, 0., 0.)).xy;
        axis = normalize(vec2(screenDirection.x, -screenDirection.y));

        faceted = smoothstep(.74, .98, energy);
        stretch = mix(5.7, 1.7, smoothstep(.1, .64, age));
        float glint = .74 + .26 * cos(pulse.z * 24. + position.x * 8.);
        tint = mix(prism(angle * 2. + variation * 3. + pulse.w), pulsePigments[slot], .21);
        opacity = smoothstep(0., .045, age) * (1. - smoothstep(life * .27, life, age)) * glint;
        float pixels = size * viewportHeight * projectionMatrix[1][1] * .5;
        gl_PointSize = clamp(pixels * mix(1.1, 1.9, 1. - smoothstep(.05, .5, age)), 1., 33.);
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1., 1.);
      }
    `, `
      varying vec3 tint;
      varying vec2 axis;
      varying float opacity, faceted, stretch;

      void main() {
        vec2 point = gl_PointCoord * 2. - 1.;
        float radial = dot(point, axis);
        float lateral = dot(point, vec2(-axis.y, axis.x));
        float edge = 1. - smoothstep(.55, 1., dot(point, point));
        float stroke = exp(-3.1 * radial * radial - stretch * 3.7 * lateral * lateral) * edge;
        float tip = exp(-17. * dot(point - axis * .23, point - axis * .23)) * edge;
        float diamond = 1. - smoothstep(.15, .6, abs(radial) * 1.35 + abs(lateral) * 2.1);
        float core = max(tip * .82, diamond * faceted);
        vec3 color = mix(tint * .7, vec3(1., .96, .88), .86 * core);
        gl_FragColor = vec4(color, opacity * min(1., .86 * stroke + .79 * core));
        #include <colorspace_fragment>
      }
    `);
  const viewport = new THREE.Vector4();
  sparks.onBeforeRender = renderer => {
    effectUniforms.viewportHeight.value = renderer.getCurrentViewport(viewport).w;
  };

  const active = [];
  let triggerCount = 0, lastOrigin = null;

  function update(timeSeconds) {
    while (active.length && timeSeconds - active[0].start >= lifetime) active.shift();
    const count = active.length;
    uniforms.particlePulseCount.value = count;
    for (let i = 0; i < count; i++) {
      const { x, y, start, twist, color } = active[i];
      uniforms.particlePulseState.value[i].set(x, y, Math.max(0, timeSeconds - start), twist);
      effectUniforms.pulsePigments.value[i].copy(color);
    }
    waves.geometry.instanceCount = sparks.geometry.instanceCount = count;
    waves.visible = sparks.visible = count > 0;
  }

  return {
    uniforms,
    trigger({ x, y }, timeSeconds, sceneColor = defaultColor) {
      if (active.length === capacity) active.shift();
      triggerCount++;
      lastOrigin = { x, y };
      active.push({ x, y, start: timeSeconds, twist: triggerCount * 2.39996 % tau,
        color: new THREE.Color(sceneColor) });
      update(timeSeconds);
    },
    update,
    reset() {
      active.length = 0;
      triggerCount = 0;
      lastOrigin = null;
      update(0);
    },
    get diagnostics() {
      return { activeCount: active.length, triggerCount, lastOrigin, lifetime };
    },
  };
}
