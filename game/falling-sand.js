import * as THREE from '../vendor/three.module.min.js';
import { backdropShader } from './particle-backdrop.js?v=20261201-sand';
import { particlePushShader } from './particle-pulse.js?v=20261201-ribbons';
import { COLLIDERS, PANELS, TRANSITIONS, sceneAt } from './scenes.js?v=20261127e';
import { WORLD } from './world.js?v=20261123b';

const palette = ['#efae5e', '#72cfdc', '#d798ef', '#f5946d', '#75d3c4', '#f3a5c0']
  .map(value => new THREE.Color(value));
const grainCount = 720;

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
    sources.push(source(x, y, segment, side, 1.46, 12.6));
  }
  const roads = [
    ...PANELS.map(panel => ({ start: panel.start, end: panel.start + panel.length, tileIndex: panel.index })),
    ...TRANSITIONS.map(transition => ({ start: transition.start, end: transition.end, tileIndex: -1 })),
  ];
  for (const { start, end, tileIndex } of roads) {
    for (let s = start + 4.6; s < end; s += 7.6 + 4.2 * (.5 + .5 * Math.sin(s * 1.71))) {
      let ground, floorHeight = Infinity;
      for (const piece of COLLIDERS) {
        if (piece.tileIndex !== tileIndex || piece.s0 > s || piece.s1 < s) continue;
        const height = Math.abs(Math.hypot(piece.ax, piece.ay) - WORLD.ringRadius);
        if (height >= floorHeight) continue;
        ground = piece;
        floorHeight = height;
      }
      if (!ground) continue;
      const t = (s - ground.s0) / (ground.s1 - ground.s0);
      const width = 1.18 + .69 * Math.sin(s * 1.63) ** 2;
      const reach = 12.1 + 7.6 * Math.sin(s * .86) ** 2;
      sources.push(source(THREE.MathUtils.lerp(ground.ax, ground.bx, t),
        THREE.MathUtils.lerp(ground.ay, ground.by, t), ground, 0, width, reach));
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
    float grain = position.z;
    float age = fract(position.x + stream.w + sandTime * mix(.29, .49, grain));
    float breadth = 2. * position.y - 1.;
    vec2 down = -mouth.zw;
    vec2 tangent = vec2(mouth.w, -mouth.z);
    float fall = stream.y * age * (.35 + .65 * age);
    float phase = stream.w * 6.2831853 + sandTime * .62;
    // All grains share a curved centerline. Their spread follows its folds and taper.
    float lean = mix(.17 * cos(phase), .24 * stream.z, abs(stream.z));
    float bend = .52 + .11 * sin(stream.w * 32.);
    float curl = (.56 + .64 * stream.x) * (sin(fall * bend + phase) - sin(phase));
    float lateral = fall * lean + curl;
    float fold = .70 + .30 * cos(fall * .79 - phase);
    float across = breadth * stream.x * (.58 + .42 * fold) * (1. - .81 * smoothstep(.26, 1., age)) * .5;
    vec2 world = mouth.xy + down * fall + tangent * (lateral + across);
    world += particlePush(world) * smoothstep(.03, .42, fall);
    gl_Position = projectWorld(world, -.41);

    float slope = lean + (.56 + .64 * stream.x) * bend * cos(fall * bend + phase);
    vec2 projectedDown = (viewMatrix * vec4(down + tangent * slope, 0., 0.)).xy;
    axis = normalize(projectedDown) * vec2(1., -1.);
    stretch = 1. + mix(.27, 1.08, grain) * smoothstep(.08, .83, age);
    float size = mix(.048, .123, grain * grain) * viewportHeight * projectionMatrix[1][1] * .5;
    gl_PointSize = clamp(size * stretch, 1.55, 6.1);

    vec4 pickup = projectWorld(mouth.xy + tangent * across * .51 + mouth.zw * .19, -.41);
    vec3 paint = sourcePigment(pickup);
    float luma = dot(paint, vec3(.2126, .7152, .0722));
    paint = max(vec3(0.), mix(vec3(luma), paint, 1.55));
    float paletteWeight = offscreen(pickup, 0.) ? 1. : pigment.a;
    vec3 sand = mix(paint * 1.09 + .041, pigment.rgb, paletteWeight);
    float sparkle = smoothstep(.67, 1., grain);
    tint = grain < .21 ? sand * .47 : mix(sand, vec3(1., .91, .75), .36 * sparkle);
    float edge = 1. - .45 * smoothstep(.61, 1., abs(breadth));
    float life = smoothstep(0., .037, age) * (1. - smoothstep(.66, 1., age));
    opacity = mix(.46, .96, grain) * life * edge * mix(1., .55, sandOverview);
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
    geometry.setDrawRange(0, Math.round(grainCount * THREE.MathUtils.lerp(1, .29, frame.overviewBlend ?? 0)));
    uniforms.sandTime.value = timeSeconds;
    uniforms.sandOverview.value = frame.overviewBlend ?? 0;
    cloud.visible = active > 0;
  };
}
