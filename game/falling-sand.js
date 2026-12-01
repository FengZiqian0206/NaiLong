import * as THREE from '../vendor/three.module.min.js';
import { backdropShader } from './particle-backdrop.js?v=20261201-sand';
import { particlePushShader } from './particle-pulse.js?v=20261201-ribbons';
import { COLLIDERS, CUSTOM_COLLIDERS, sceneAt, worldAt } from './scenes.js?v=20261127e';
import { WORLD } from './world.js?v=20261123b';

const palette = ['#efae5e', '#72cfdc', '#d798ef', '#f5946d', '#75d3c4', '#f3a5c0']
  .map(value => new THREE.Color(value));
const grainCount = 256;
const emitterSpacing = 3.8;

function emitterPhase(id) {
  let phase = 0;
  for (let i = 0; i < id.length; i++) phase = Math.imul(phase, 31) + id.charCodeAt(i);
  return ((phase >>> 0) * .618033989) % 1;
}

function surfaceSources() {
  const platforms = Map.groupBy(COLLIDERS, segment => segment.platformId);
  const ends = [];
  for (const segments of platforms.values()) {
    const first = segments[0], last = segments.at(-1);
    if (last.s1 - first.s0 < .9) continue;
    ends.push({ x: first.ax, y: first.ay, side: -1, segment: first });
    ends.push({ x: last.bx, y: last.by, side: 1, segment: last });
  }
  function source(x, y, segment, side, width, reach, id) {
    const radius = Math.hypot(x, y), nx = x / radius, ny = y / radius;
    const offset = side ? segment.radius * .4 : -segment.radius - .04;
    return { x: x + nx * offset, y: y + ny * offset, nx, ny, width, side, reach,
      tint: palette[segment.sceneIndex], phase: emitterPhase(id) };
  }

  const sources = [];
  for (const end of ends) {
    const { x, y, segment, side } = end;
    if (ends.some(other => other.segment.platformId !== segment.platformId &&
        Math.hypot(x - other.x, y - other.y) < .55)) continue;
    sources.push(source(x, y, segment, side, 1.14, 6.3, `${segment.platformId}:lip:${side}`));
  }
  for (const [id, segments] of platforms) {
    const start = segments[0].s0, length = segments.at(-1).s1 - start;
    const count = Math.max(1, Math.ceil(length / emitterSpacing));
    const width = length / count;
    let index = 0;
    for (let i = 0; i < count; i++) {
      const phase = emitterPhase(`${id}:${i}`);
      const s = start + (i + .38 + .24 * phase) * width;
      while (segments[index].s1 < s) index++;
      const segment = segments[index];
      const t = (s - segment.s0) / (segment.s1 - segment.s0);
      sources.push(source(THREE.MathUtils.lerp(segment.ax, segment.bx, t),
        THREE.MathUtils.lerp(segment.ay, segment.by, t), segment, 0,
        Math.max(.15, width * 1.14), 2.9 + 3.1 * phase, `${id}:${i}`));
    }
  }
  return sources;
}

function customSources(blocks) {
  const sources = [];
  for (const { platformId, s, width, minimumRadius } of blocks) {
    const length = width * minimumRadius / WORLD.ringRadius;
    const count = Math.max(1, Math.ceil(length / emitterSpacing));
    for (let i = 0; i < count; i++) {
      const anchor = s + width * ((i + .5) / count - .5);
      const point = worldAt(anchor, minimumRadius - WORLD.ringRadius - .035);
      const phase = emitterPhase(`${platformId}:${i}`);
      sources.push({ x: point.x, y: point.y, nx: point.nx, ny: point.ny,
        width: Math.max(.08, length / count * 1.14), reach: 2.8 + 3.2 * phase,
        tint: palette[sceneAt(anchor)], phase });
    }
  }
  return sources;
}

const vertexShader = `
  ${backdropShader}
  ${particlePushShader}
  uniform float sandTime, sandOverview, viewportHeight;
  attribute vec4 mouth, stream, pigment;
  varying vec2 axis;
  varying vec3 tint;
  varying float opacity, stretch;

  float windNoise(float x) {
    float cell = floor(x);
    float a = fract(sin(cell * 127.1 + 31.7) * 43758.5453);
    float b = fract(sin((cell + 1.) * 127.1 + 31.7) * 43758.5453);
    float t = fract(x);
    return mix(a, b, t * t * (3. - 2. * t));
  }

  void main() {
    float density = clamp(.14 + .20 * stream.x, .18, .89);
    if (position.y > density) {
      gl_Position = vec4(2., 0., 0., 1.);
      gl_PointSize = 1.;
      return;
    }
    float clock = position.x + stream.w + sandTime * mix(.25, .44, position.z);
    float age = fract(clock);
    float cycle = floor(clock);
    float scatter = fract(position.y / density + cycle * .618033989);
    float grain = fract(position.z + cycle * .389784);
    // Short flights cling to the lip. Longer ones accelerate and spread below it.
    float skimming = step(grain, .26);
    float free = age * age;
    vec2 rim = mouth.zw;
    vec2 outward = length(mouth.xy) > .001 ? normalize(mouth.xy) : vec2(-rim.y, rim.x);
    vec2 tangent = vec2(outward.y, -outward.x);
    float across = (scatter - .5) * stream.x * .86 + stream.z * stream.x * .11;
    vec2 source = mouth.xy + rim * across;
    vec2 down = length(source) > .001 ? -normalize(source) : -outward;
    float gust = windNoise(sandTime * .47 + age * 2.9 + stream.w * 17.) - .5;
    float eddy = windNoise(sandTime * .83 + age * 3.7 + scatter * 19. + stream.w * 9.) - .5;
    float fall = stream.y * mix(.56, 1.13, scatter) * mix(1., .34, skimming) *
      (.52 * age + (.48 + .09 * gust) * free);
    float spread = (scatter - .5) * stream.x * mix(.82, .28, skimming) * free;
    float drift = spread + free * (stream.z * stream.x * .27 + 1.64 * gust + .66 * eddy) *
      mix(1., .43, skimming);
    vec2 world = source + down * fall + tangent * drift;
    // A pressure wave frees suspended grains while the lip keeps shedding.
    world += particlePush(world) * smoothstep(.03, .42, fall);
    gl_Position = projectWorld(world, -.41);

    vec2 projectedDown = (viewMatrix * vec4(down, 0., 0.)).xy;
    axis = normalize(projectedDown) * vec2(1., -1.);
    stretch = 1. + mix(.38, 1.15, grain) * smoothstep(.08, .83, age) * (1. - .55 * skimming);
    float size = mix(.046, .119, grain * grain) * viewportHeight * projectionMatrix[1][1] * .5;
    gl_PointSize = clamp(size * stretch, 1.65, 8.);

    vec4 pickup = projectWorld(mouth.xy + rim * across * .71 + outward * .19, -.41);
    vec3 paint = sourcePigment(pickup);
    float luma = dot(paint, vec3(.2126, .7152, .0722));
    paint = max(vec3(0.), mix(vec3(luma), paint, 1.55));
    float paletteWeight = offscreen(pickup, 0.) ? 1. : pigment.a;
    vec3 sand = mix(paint * 1.09 + .041, pigment.rgb, paletteWeight);
    float sparkle = smoothstep(.67, 1., scatter);
    tint = grain < .22 ? sand * .49 : mix(sand, vec3(1., .91, .75), .34 * sparkle);
    float flow = .87 + .13 * sin(sandTime * 1.61 + stream.w * 18. + age * 4.);
    float life = smoothstep(0., .15, age) * (1. - smoothstep(.59, 1., age));
    opacity = mix(.39, .90, scatter) * life * flow * mix(1., .43, sandOverview);
  }
`;

const fragmentShader = `
  varying vec2 axis;
  varying vec3 tint;
  varying float opacity, stretch;
  void main() {
    vec2 point = gl_PointCoord * 2. - 1.;
    vec2 shape = vec2(dot(point, axis), dot(point, vec2(-axis.y, axis.x)) * stretch);
    float coverage = 1. - smoothstep(.15, 1., dot(shape, shape));
    gl_FragColor = vec4(tint, opacity * coverage);
    #include <colorspace_fragment>
  }
`;

export function createFallingSand(scene, shared) {
  const surfaces = surfaceSources();
  let blocks = [], extraSurfaces = [];
  const geometry = new THREE.InstancedBufferGeometry();
  const grains = new Float32Array(grainCount * 3);
  let random = 94427;
  for (let i = 0; i < grains.length; i++) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    grains[i] = random / 4294967296;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(grains, 3));
  geometry.instanceCount = 0;
  let capacity = 0;
  const uniforms = {
    ...shared,
    sandTime: { value: 0 }, sandOverview: { value: 0 }, viewportHeight: { value: 720 },
  };
  const cloud = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false,
  }));
  cloud.name = 'Falling sand';
  cloud.renderOrder = 10.3;
  cloud.frustumCulled = false;
  cloud.visible = false;
  const viewport = new THREE.Vector4();
  cloud.onBeforeRender = renderer => {
    uniforms.viewportHeight.value = renderer.getCurrentViewport(viewport).w;
  };
  scene.add(cloud);
  const propTint = new THREE.Color();

  return (frame, timeSeconds, propEmitters = []) => {
    if (CUSTOM_COLLIDERS.length !== blocks.length ||
        CUSTOM_COLLIDERS.some((block, index) => block !== blocks[index])) {
      blocks = CUSTOM_COLLIDERS.slice();
      extraSurfaces = customSources(blocks);
    }
    const staticCount = surfaces.length, groundCount = staticCount + extraSurfaces.length;
    const required = groundCount + propEmitters.length;
    if (required > capacity) {
      capacity = 2 ** Math.ceil(Math.log2(required));
      geometry.dispose();
      for (const name of ['mouth', 'stream', 'pigment']) {
        geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
          .setUsage(THREE.DynamicDrawUsage));
      }
    }

    const { mouth, stream, pigment } = geometry.attributes;
    const c = Math.cos(frame.angle ?? 0), s = Math.sin(frame.angle ?? 0);
    const pulseMargin = shared.particlePulseCount?.value ? 3.4 : 0;
    let active = 0, terrainSources = 0, customCount = 0;
    for (let i = 0; i < required; i++) {
      const emitter = i < staticCount ? surfaces[i] :
        i < groundCount ? extraSurfaces[i - staticCount] : propEmitters[i - groundCount];
      const { x, y, nx, ny, tx = ny, ty = -nx, width, reach = 5.2, side = 0, color, id = '' } = emitter;
      const dx = x - frame.x, dy = y - frame.y;
      const startX = c * dx + s * dy, startY = -s * dx + c * dy;
      const endX = startX - reach * 1.18 * (c * nx + s * ny);
      const endY = startY - reach * 1.18 * (-s * nx + c * ny);
      const margin = width * 1.22 + pulseMargin + 1.3;
      if (Math.min(startX, endX) > frame.viewWidth / 2 + margin ||
          Math.max(startX, endX) < -frame.viewWidth / 2 - margin ||
          Math.min(startY, endY) > frame.viewHeight / 2 + margin ||
          Math.max(startY, endY) < -frame.viewHeight / 2 - margin) continue;
      let tint = emitter.tint ?? palette[sceneAt(Math.atan2(x, y) * WORLD.ringRadius)];
      if (color) tint = propTint.setRGB(color[0], color[1], color[2], THREE.SRGBColorSpace);
      mouth.setXYZW(active, x, y, tx, ty);
      stream.setXYZW(active, width, reach, side, emitter.phase ?? emitterPhase(id));
      pigment.setXYZW(active, tint.r, tint.g, tint.b, color ? .84 : .58);
      active++;
      if (i < staticCount) terrainSources++;
      else if (i < groundCount) customCount++;
    }

    for (const attribute of [mouth, stream, pigment]) {
      attribute.clearUpdateRanges();
      if (active > 0) {
        attribute.addUpdateRange(0, active * 4);
        attribute.needsUpdate = true;
      }
    }
    geometry.instanceCount = active;
    const grainsPerSource = Math.round(grainCount * THREE.MathUtils.lerp(1, .36, frame.overviewBlend ?? 0));
    geometry.setDrawRange(0, grainsPerSource);
    uniforms.sandTime.value = timeSeconds;
    uniforms.sandOverview.value = frame.overviewBlend ?? 0;
    cloud.visible = active > 0;
    return { terrainSources, customSources: customCount, objectSources: active - terrainSources - customCount,
      submittedGrains: active * grainsPerSource };
  };
}
