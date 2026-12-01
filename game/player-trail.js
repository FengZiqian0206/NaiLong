import * as THREE from '../vendor/three.module.min.js';
import { createParticlePushUniforms, particlePushShader } from './particle-pulse.js?v=20261201-ribbons';

const capacity = 4096;
const holdSeconds = 5;
const fadeSeconds = 1.3;
const trailLife = holdSeconds + fadeSeconds;
const fullTurn = Math.PI * 2;
const warm = new THREE.Color('#ffe8b9');
const cool = new THREE.Color('#ddb6ff');

export function createPlayerTrail(scene, radius, pulseUniforms = createParticlePushUniforms()) {
  const spacing = radius * .34;
  const geometry = new THREE.BufferGeometry();
  const attributes = {
    position: new THREE.BufferAttribute(new Float32Array(capacity * 3), 3),
    life: new THREE.BufferAttribute(new Float32Array(capacity * 4), 4),
    tint: new THREE.BufferAttribute(new Float32Array(capacity * 3), 3),
    drift: new THREE.BufferAttribute(new Float32Array(capacity * 2), 2),
  };
  for (const [name, attribute] of Object.entries(attributes)) {
    geometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
  }
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...pulseUniforms,
      seconds: { value: 0 },
      viewportHeight: { value: 720 },
      trailHold: { value: holdSeconds },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      ${particlePushShader}
      attribute vec4 life;
      attribute vec3 tint;
      attribute vec2 drift;
      uniform float seconds, viewportHeight, trailHold;
      varying vec3 pigment;
      varying float opacity, facet;
      varying vec2 splatAxis;

      void main() {
        float age = seconds - life.x;
        float duration = life.y;
        if (age >= duration) {
          gl_Position = vec4(2., 2., 2., 1.);
          gl_PointSize = 1.;
          opacity = facet = 0.;
          pigment = vec3(0.);
          splatAxis = vec2(1., 0.);
          return;
        }
        bool anchored = duration > trailHold;
        vec2 point = position.xy;
        vec2 side = vec2(-drift.y, drift.x);
        float spread = 0.;
        if (anchored) {
          // The launch point stays on the path while the splat widens and drifts.
          spread = 1. - exp(-.68 * age);
          float swirl = .13 * spread * sin(age * 1.6 + life.w * 9.);
          point += drift * spread + side * swirl;
        } else {
          float curl = .14 * sin(age * 3.6 + life.w * 8.) * age;
          point += drift * age + side * curl;
        }
        float diameter = life.z * viewportHeight * projectionMatrix[1][1] * .5;
        if (anchored) diameter *= mix(1.14, 1.52, spread);
        float fade = 1. - smoothstep(anchored ? trailHold : duration * .43, duration, age);
        float shimmer = .85 + .15 * sin(age * 4.3 + life.w * 39.);
        opacity = (.53 + .39 * life.w) * smoothstep(0., .095, age) * fade * shimmer
          * smoothstep(.22, 1.30, diameter);
        pigment = tint;
        facet = smoothstep(.88, .97, life.w);
        vec2 screenDrift = (viewMatrix * vec4(drift, 0., 0.)).xy;
        splatAxis = vec2(screenDrift.x, -screenDrift.y) / max(.001, length(screenDrift));
        gl_Position = projectionMatrix * viewMatrix * vec4(point + particlePush(point), position.z, 1.);
        gl_PointSize = clamp(diameter, 1., 14.);
      }
    `,
    fragmentShader: `
      varying vec3 pigment;
      varying float opacity, facet;
      varying vec2 splatAxis;
      void main() {
        vec2 offset = gl_PointCoord * 2. - 1.;
        float radiusSquared = dot(offset, offset);
        float across = dot(offset, vec2(-splatAxis.y, splatAxis.x));
        float gaussianDistance = radiusSquared + .78 * across * across;
        float edge = 1. - smoothstep(.53, 1., radiusSquared);
        float halo = exp(-gaussianDistance * 3.25) * edge;
        float grain = exp(-gaussianDistance * 13.2) * edge;
        float glint = (1. - smoothstep(.14, .245, min(abs(offset.x), abs(offset.y)))) * edge;
        float core = max(grain, glint * facet);
        vec3 fringe = pigment * vec3(.54, .36, .73);
        vec3 center = mix(pigment, vec3(1., .96, .89), core * .35);
        gl_FragColor = vec4(mix(fringe, center, smoothstep(.03, .56, core)),
          opacity * (.47 * halo + .60 * core));
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10.7;
  mesh.visible = false;
  const viewport = new THREE.Vector4();
  mesh.onBeforeRender = renderer => {
    material.uniforms.viewportHeight.value = renderer.getCurrentViewport(viewport).w;
  };
  scene.add(mesh);

  const previous = new THREE.Vector4();
  const pigment = new THREE.Color();
  let clock = 0, next = 0, used = 0, visibleUntil = 0;
  let previousRespawn, hasPrevious = false, travel = 0, auraCredit = 0;
  let seed = 0x7609dc;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function emit(x, y, nx, ny, color, anchored) {
    const detail = random();
    const along = radius * (random() - .5) * (anchored ? .46 : 3.95);
    const above = radius * (anchored ? -.67 + random() ** 1.65 * 1.58 : -.83 + random() * 2.58);
    const duration = anchored ? trailLife : .85 + random() * .56;
    const size = radius * (.093 + .19 * detail);
    pigment.copy(color).lerp(detail > .56 ? warm : cool, .15 + random() * .54);

    attributes.position.setXYZ(next, x + ny * along + nx * above,
      y - nx * along + ny * above, .82);
    attributes.life.setXYZW(next, clock, duration, size, detail);
    attributes.tint.setXYZ(next, pigment.r, pigment.g, pigment.b);
    let tangent = along * .46, normal = radius * (.28 + random() * .88);
    if (anchored) {
      const direction = random() * fullTurn;
      const spread = radius * (.22 + 1.2 * random() ** 1.65);
      const lift = random() < .27 ? radius * (1.05 + random() * 1.82) : 0;
      tangent = Math.cos(direction) * spread;
      normal = Math.sin(direction) * spread * .76 + lift;
    }
    attributes.drift.setXY(next, ny * tangent + nx * normal, -nx * tangent + ny * normal);
    next = (next + 1) % capacity;
    used = Math.min(capacity, used + 1);
    visibleUntil = Math.max(visibleUntil, clock + duration);
  }

  function reset() {
    clock = next = used = visibleUntil = travel = auraCredit = 0;
    hasPrevious = false;
    mesh.visible = false;
    geometry.setDrawRange(0, 0);
  }

  function update(delta, { player, moving, color = warm } = {}) {
    clock += delta;
    material.uniforms.seconds.value = clock;
    const start = next;
    if (player && !player.falling) {
      const { x, y, nx, ny, respawnId } = player;
      const distance = Math.hypot(x - previous.x, y - previous.y);
      const staysOnRoute = hasPrevious && previousRespawn === respawnId && distance < radius * 6;
      if (staysOnRoute && moving) {
        for (let offset = spacing - travel; offset <= distance; offset += spacing) {
          const ratio = offset / distance;
          const sampleX = THREE.MathUtils.lerp(previous.x, x, ratio);
          const sampleY = THREE.MathUtils.lerp(previous.y, y, ratio);
          const sampleNX = THREE.MathUtils.lerp(previous.z, nx, ratio);
          const sampleNY = THREE.MathUtils.lerp(previous.w, ny, ratio);
          for (let i = 0; i < 7; i++) emit(sampleX, sampleY, sampleNX, sampleNY, color, true);
        }
        travel = (travel + distance) % spacing;
      } else {
        travel = 0;
      }
      auraCredit += delta * (moving ? 98 : 82);
      for (; auraCredit >= 1; auraCredit--) emit(x, y, nx, ny, color, false);
      previous.set(x, y, nx, ny);
      previousRespawn = respawnId;
      hasPrevious = true;
    } else {
      travel = auraCredit = 0;
      hasPrevious = false;
    }

    if (next !== start) {
      // Upload only the particles born this frame. Older world positions
      // stay on the GPU while their shader-controlled lifetimes elapse.
      for (const attribute of Object.values(attributes)) {
        const size = attribute.itemSize;
        if (next > start) attribute.addUpdateRange(start * size, (next - start) * size);
        else {
          attribute.addUpdateRange(start * size, (capacity - start) * size);
          if (next) attribute.addUpdateRange(0, next * size);
        }
        attribute.needsUpdate = true;
      }
      geometry.setDrawRange(0, used);
    }
    mesh.visible = clock < visibleUntil;
  }

  return {
    update, reset,
    get diagnostics() {
      let aura = 0, settled = 0, fading = 0;
      for (let i = 0; i < used; i++) {
        const age = clock - attributes.life.getX(i);
        const duration = attributes.life.getY(i);
        if (age >= duration) continue;
        if (duration < holdSeconds) aura++;
        else if (age < holdSeconds) settled++;
        else fading++;
      }
      return { aura, settled, fading };
    },
  };
}
