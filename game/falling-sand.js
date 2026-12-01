import * as THREE from '../vendor/three.module.min.js';
import { backdropShader } from './particle-backdrop.js?v=20261201-sand';
import { particlePushShader } from './particle-pulse.js?v=20261201-pulse';
import { COLLIDERS, PANELS, sceneAt } from './scenes.js?v=20261127e';
import { WORLD } from './world.js?v=20261123b';

const palette = ['#efae5e', '#72cfdc', '#d798ef', '#f5946d', '#75d3c4', '#f3a5c0']
  .map(value => new THREE.Color(value));
// A few quiet strips on the continuous roads, in addition to the exposed lips.
const roadStrokes = [[.12, .52], [.24, .67], [.34], [.58], [.24, .68], [.43, .78]];
const grainCount = 256;

function surfaceSources() {
  const platforms = new Map();
  for (const segment of COLLIDERS) {
    const span = platforms.get(segment.platformId);
    if (span) span.last = segment;
    else platforms.set(segment.platformId, { first: segment, last: segment });
  }
  const ends = [];
  for (const { first, last } of platforms.values()) {
    ends.push({ x: first.ax, y: first.ay, side: -1, segment: first });
    ends.push({ x: last.bx, y: last.by, side: 1, segment: last });
  }
  function source(x, y, segment, side, width, reach) {
    const radius = Math.hypot(x, y), nx = x / radius, ny = y / radius;
    const offset = side ? segment.radius * .4 : -segment.radius - .06;
    return { x: x + nx * offset, y: y + ny * offset, nx, ny, width, side, reach,
      tint: palette[segment.sceneIndex] };
  }

  const sources = [];
  for (const end of ends) {
    const { x, y, segment, side } = end;
    if (segment.tileIndex < 0 || ends.some(other => other.segment.platformId !== segment.platformId &&
        Math.hypot(x - other.x, y - other.y) < .55)) continue;
    sources.push(source(x, y, segment, side, 1.14, 6.3));
  }
  for (const panel of PANELS) {
    for (const fraction of roadStrokes[panel.index]) {
      const s = panel.start + panel.length * fraction;
      const segment = COLLIDERS.find(piece => piece.tileIndex === panel.index && piece.s0 <= s && s <= piece.s1);
      if (!segment) continue;
      const t = (s - segment.s0) / (segment.s1 - segment.s0);
      sources.push(source(THREE.MathUtils.lerp(segment.ax, segment.bx, t),
        THREE.MathUtils.lerp(segment.ay, segment.by, t), segment, 0, 1.95, 4.9));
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

  void main() {
    float clock = position.x + stream.w + sandTime * mix(.51, .93, position.z);
    float age = fract(clock);
    float cycle = floor(clock);
    float scatter = fract(position.y + cycle * .618033989);
    float grain = fract(position.z + cycle * .389784);
    // Short flights cling to the lip. Longer ones accelerate and spread below it.
    float skimming = step(grain, .26);
    float free = age * age;
    vec2 tangent = vec2(mouth.w, -mouth.z);
    float across = (scatter - .5) * stream.x * (.70 + mix(1.4, .16, skimming) * free);
    across += stream.z * stream.x * (.11 + .33 * age);
    vec2 source = mouth.xy + tangent * across;
    vec2 down = -normalize(source);
    float fall = stream.y * mix(.48, 1.22, scatter) * mix(1., .28, skimming) * (.23 * age + .77 * free);
    float drift = sin(scatter * 29. + 5.8 * age + stream.w * 13.) * free * mix(.52, .10, skimming);
    vec2 world = source + down * fall + tangent * drift;
    // A pressure wave frees suspended grains while the lip keeps shedding.
    world += particlePush(world) * smoothstep(.03, .42, fall);
    gl_Position = projectWorld(world, -.41);

    vec2 projectedDown = (viewMatrix * vec4(down, 0., 0.)).xy;
    axis = normalize(projectedDown) * vec2(1., -1.);
    stretch = 1. + mix(.68, 1.82, grain) * smoothstep(.08, .83, age) * (1. - .55 * skimming);
    float size = mix(.046, .119, grain * grain) * viewportHeight * projectionMatrix[1][1] * .5;
    gl_PointSize = clamp(size * stretch, 1.65, 8.);

    vec4 pickup = projectWorld(mouth.xy + tangent * across * .51 + mouth.zw * .19, -.41);
    vec3 paint = sourcePigment(pickup);
    float luma = dot(paint, vec3(.2126, .7152, .0722));
    paint = max(vec3(0.), mix(vec3(luma), paint, 1.55));
    float paletteWeight = offscreen(pickup, 0.) ? 1. : pigment.a;
    vec3 sand = mix(paint * 1.09 + .041, pigment.rgb, paletteWeight);
    float sparkle = smoothstep(.67, 1., scatter);
    tint = grain < .22 ? sand * .49 : mix(sand, vec3(1., .91, .75), .34 * sparkle);
    float flow = .82 + .18 * sin(sandTime * 4.1 + stream.w * 18. + age * 5.);
    float life = smoothstep(0., .11, age) * (1. - smoothstep(.60, 1., age));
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
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
  }));
  cloud.name = 'Falling sand';
  cloud.renderOrder = .37;
  cloud.frustumCulled = false;
  cloud.visible = false;
  const viewport = new THREE.Vector4();
  cloud.onBeforeRender = renderer => {
    uniforms.viewportHeight.value = renderer.getCurrentViewport(viewport).w;
  };
  scene.add(cloud);
  const propTint = new THREE.Color();

  return (frame, timeSeconds, propEmitters = []) => {
    const required = surfaces.length + propEmitters.length;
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
    let active = 0;
    for (let i = 0; i < required; i++) {
      const emitter = i < surfaces.length ? surfaces[i] : propEmitters[i - surfaces.length];
      const { x, y, nx, ny, width, reach = 5.2, side = 0, color, id } = emitter;
      const dx = x - frame.x, dy = y - frame.y;
      const margin = reach * 1.25 + width * 1.5 + 4;
      if (Math.abs(c * dx + s * dy) > frame.viewWidth / 2 + margin ||
          Math.abs(-s * dx + c * dy) > frame.viewHeight / 2 + margin) continue;
      let tint = emitter.tint ?? palette[sceneAt(Math.atan2(x, y) * WORLD.ringRadius)];
      if (color) tint = propTint.setRGB(color[0], color[1], color[2], THREE.SRGBColorSpace);
      let phase = i;
      if (id) {
        phase = 0;
        for (let j = 0; j < id.length; j++) phase = Math.imul(phase, 31) + id.charCodeAt(j);
      }
      mouth.setXYZW(active, x, y, nx, ny);
      stream.setXYZW(active, width, reach, side, ((phase >>> 0) * .618033989) % 1);
      pigment.setXYZW(active, tint.r, tint.g, tint.b, color ? .84 : .58);
      active++;
    }

    for (const attribute of [mouth, stream, pigment]) {
      attribute.clearUpdateRanges();
      if (active > 0) {
        attribute.addUpdateRange(0, active * 4);
        attribute.needsUpdate = true;
      }
    }
    geometry.instanceCount = active;
    uniforms.sandTime.value = timeSeconds;
    uniforms.sandOverview.value = frame.overviewBlend ?? 0;
    cloud.visible = active > 0;
  };
}
