import * as THREE from '../vendor/three.module.min.js';
import { particlePushShader } from './particle-pulse.js?v=20261201-ribbons';
import { COLLIDERS, CUSTOM_COLLIDERS, sceneAt } from './scenes.js?v=20261127e';
import { WORLD } from './world.js?v=20261123b';

const palette = ['#efae5e', '#72cfdc', '#d798ef', '#f5946d', '#75d3c4', '#f3a5c0']
  .map(color => new THREE.Color(color));
const profiles = new Map();
for (const segment of COLLIDERS) {
  if (!profiles.has(segment.platformId)) profiles.set(segment.platformId, []);
  profiles.get(segment.platformId).push(segment);
}

function topRadius(segments, s) {
  const angle = s / WORLD.ringRadius;
  const nx = Math.sin(angle), ny = Math.cos(angle);
  let top = -Infinity;
  for (const { ax, ay, bx, by, radius, s0, s1 } of segments) {
    if (s < s0 - 2 * radius || s > s1 + 2 * radius) continue;
    const acrossA = ax * ny - ay * nx, acrossB = bx * ny - by * nx;
    const radialA = ax * nx + ay * ny, radialB = bx * nx + by * ny;
    // Intersect the radial ray with the capsule caps and straight sides.
    if (Math.abs(acrossA) <= radius) top = Math.max(top, radialA + Math.sqrt(radius ** 2 - acrossA ** 2));
    if (Math.abs(acrossB) <= radius) top = Math.max(top, radialB + Math.sqrt(radius ** 2 - acrossB ** 2));
    const da = acrossB - acrossA, dr = radialB - radialA;
    const magnitude = Math.hypot(da, dr);
    if (Math.abs(da) < 1e-6) continue;
    for (const side of [-radius, radius]) {
      const along = -(acrossA - side * dr / magnitude) / da;
      if (along >= 0 && along <= 1) top = Math.max(top, radialA + along * dr + side * da / magnitude);
    }
  }
  return top;
}

function addSurface(emitters, id, start, end, surfaceRadius) {
  let seed = 42077;
  for (const character of id) seed = Math.imul(seed, 31) + character.charCodeAt(0);
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const length = end - start;
  const first = length < 9 ? length * (.42 + .16 * random()) : 2.4 + 1.8 * random();
  for (let s = start + first; s < end - .03; s += 10.5 + 6.4 * random()) {
    function add(center, width, reach, liquid) {
      const halfWidth = Math.min(width, center - start, end - center);
      if (halfWidth < .025) return;
      const left = surfaceRadius(center - halfWidth), radius = surfaceRadius(center);
      const right = surfaceRadius(center + halfWidth);
      if (![left, radius, right].every(Number.isFinite)) return;
      const angle = center / WORLD.ringRadius;
      emitters.push({ angle, halfAngle: halfWidth / WORLD.ringRadius, reach,
        left, radius, right, liquid, sector: sceneAt(center), pattern: random(), phase: random(),
        x: radius * Math.sin(angle), y: radius * Math.cos(angle) });
    }
    const size = random(), width = .53 + .99 * random();
    add(s, width, 1.85 + 13.4 * size ** 1.54, 1);
    if (length > 7 && random() > .62) add(s + width * .72, width * .38, 1.35 + 7 * random(), 1);
    if (length > 6 && random() > .63) add(s - width * .88, .046 + .094 * random(), 2.2 + 9.2 * random(), 0);
  }
}

const vertexShader = `
  ${particlePushShader}
  uniform float seconds, overview;
  attribute vec4 emitter, surface, variation;
  varying vec2 sourceUV, brush;
  varying float strength, liquid, pattern, sector, phase, localHeight;

  vec4 project(vec2 world) {
    return projectionMatrix * viewMatrix * vec4(world, -.41, 1.);
  }

  void main() {
    float breadth = position.x;
    float along = .5 - position.y;
    float rootAngle = emitter.x + emitter.y * breadth;
    vec2 normal = vec2(sin(rootAngle), cos(rootAngle));
    vec2 tangent = vec2(normal.y, -normal.x);
    float radius = surface.y + breadth * (.5 * (surface.z - surface.x)
      + breadth * (.5 * (surface.z + surface.x) - surface.y));
    vec2 origin = normal * radius;
    pattern = variation.x;
    phase = variation.y * 6.2831853;
    sector = variation.z;
    liquid = surface.w;

    float sway = seconds * mix(.51, .80, pattern);
    float lengthPulse = .90 + .15 * sin(sway + phase) + .05 * sin(sway * 1.4 - phase);
    float distance = emitter.z * lengthPulse * along * (.78 + .22 * along);
    float loose = smoothstep(.06, .52, distance);
    float curl = (sin(along * 8.6 + phase + seconds * .82) * .82
      + sin(along * 4.1 - phase + seconds * .35) * 1.27) * pow(along, 1.16);
    float lean = (pattern - .5) * distance * .50;
    float block = (smoothstep(.42, .425, along) - smoothstep(.70, .705, along)) * (pattern - .5) * .34;
    float taper = .76 * smoothstep(.17, .98, along);
    float lateral = mix(block, curl + lean - breadth * emitter.y * radius * taper, liquid);
    vec2 world = origin - normal * distance + tangent * lateral * loose;
    world += particlePush(world) * (.35 + .43 * along) * loose;
    gl_Position = project(world);
    localHeight = gl_Position.y / gl_Position.w;

    // Pull color from the actual surface immediately above this strip.
    vec4 source = project(origin + normal * (.10 + along * .27));
    sourceUV = source.xy / source.w * .5 + .5;
    brush = vec2(.5 + .5 * breadth, along);
    strength = mix(.42, .67, pattern) * (.90 + .10 * sin(sway + phase)) * mix(1., .75, overview);
  }
`;

const fragmentShader = `
  uniform sampler2D backdrop;
  uniform float backdropSRGB, seconds;
  uniform vec3 palette[6];
  varying vec2 sourceUV, brush;
  varying float strength, liquid, pattern, sector, phase, localHeight;

  float hash(vec2 cell) {
    vec3 bits = fract(vec3(cell.xyx) * .1031);
    bits += dot(bits, bits.yzx + 33.33);
    return fract((bits.x + bits.y) * bits.z);
  }

  void main() {
    vec2 inside = min(sourceUV, 1. - sourceUV);
    float availability = smoothstep(-.026, .016, min(inside.x, inside.y));
    vec4 sampleColor = texture2D(backdrop, sourceUV);
    vec3 source = backdropSRGB > .5 ? sRGBTransferEOTF(sampleColor).rgb : sampleColor.rgb;
    vec3 pigment = mix(palette[int(sector + .5)], source, availability * .78);
    float across = brush.x, along = brush.y;
    float edgeDistance = min(across, 1. - across);
    float feather = clamp(fwidth(across), .045, .22);
    float edge = smoothstep(0., feather + liquid * .076, edgeDistance);
    float roots = smoothstep(0., .028, along);
    float tip = 1. - smoothstep(.69, 1., along);
    float wave = sin(along * 13. - seconds * 1.37 + phase);
    float rib = .5 + .5 * sin(across * 17. + 1.6 * wave + along * 5.);
    float shine = sin(along * 19. - seconds * 1.7 + phase);
    float glint = pow(rib, 4.) * (.46 + .54 * shine * shine);
    vec3 fluid = pigment * mix(.53, 1.28, rib) + vec3(.053, .055, .062) * glint;
    float fold = .57 + .32 * rib + .11 * glint;

    float section = along * mix(7., 16., pattern) - seconds * .92 + phase;
    float block = hash(vec2(floor(section), floor(pattern * 791.)));
    float breakEdge = min(fract(section), 1. - fract(section));
    float breaks = mix(.15, 1., smoothstep(.14, .36, block)) *
      mix(.30, 1., smoothstep(.018, .13, breakEdge));
    float flash = smoothstep(-.36, .54, sin(seconds * (1.04 + pattern) + phase));
    vec3 split = mix(vec3(1.32, .69, .77), vec3(.66, 1.12, 1.34), smoothstep(.31, .69, across));
    vec3 glitch = pigment * split * mix(.61, 1.32, block) + .035;

    float sky = 1. - smoothstep(.51, .60, localHeight);
    vec3 paint = mix(pigment, mix(glitch, fluid, liquid), smoothstep(0., .18, along));
    float liquidFade = mix(.94, .72, smoothstep(.12, .94, along));
    float alpha = strength * edge * roots * tip * mix(breaks * flash, fold * liquidFade, liquid) * sky;
    gl_FragColor = vec4(paint, alpha);
    #include <colorspace_fragment>
  }
`;

export function createColorStreams(scene, shared) {
  const fixed = [];
  for (const [id, segments] of profiles) {
    const start = segments[0].s0, end = segments.at(-1).s1;
    if (end - start >= .7) addSurface(fixed, id, start, end, s => topRadius(segments, s));
  }
  let custom = [], previousCustom = [], capacity = 0;
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 1, 4, 24));
  geometry.instanceCount = 0;
  const attributeNames = ['emitter', 'surface', 'variation'];
  const uniforms = { ...shared, seconds: { value: 0 }, overview: { value: 0 }, palette: { value: palette } };
  const streams = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthTest: false, depthWrite: false,
  }));
  streams.name = 'Surface pigment runoff';
  streams.renderOrder = 10.2;
  streams.frustumCulled = false;
  streams.visible = false;
  scene.add(streams);

  return ({ x, y, viewWidth, viewHeight, angle = 0, overviewBlend = 0 }, timeSeconds) => {
    if (CUSTOM_COLLIDERS.length !== previousCustom.length ||
        CUSTOM_COLLIDERS.some((item, index) => item !== previousCustom[index])) {
      previousCustom = CUSTOM_COLLIDERS.slice();
      custom = [];
      for (const { platformId, s, width, maximumRadius } of previousCustom) {
        addSurface(custom, platformId, s - width / 2, s + width / 2, () => maximumRadius);
      }
    }
    const required = fixed.length + custom.length;
    if (required > capacity) {
      capacity = 2 ** Math.ceil(Math.log2(required));
      geometry.dispose();
      for (const name of attributeNames) {
        geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
          .setUsage(THREE.DynamicDrawUsage));
      }
    }
    const { emitter, surface, variation } = geometry.attributes;
    const c = Math.cos(angle), s = Math.sin(angle);
    let active = 0;
    for (let i = 0; i < required; i++) {
      const stream = i < fixed.length ? fixed[i] : custom[i - fixed.length];
      const dx = stream.x - x, dy = stream.y - y;
      const margin = stream.reach * 1.26 + stream.halfAngle * stream.radius + 6;
      if (Math.abs(c * dx + s * dy) > viewWidth / 2 + margin ||
          Math.abs(-s * dx + c * dy) > viewHeight / 2 + margin) continue;
      emitter.setXYZW(active, stream.angle, stream.halfAngle, stream.reach, 0);
      surface.setXYZW(active, stream.left, stream.radius, stream.right, stream.liquid);
      variation.setXYZW(active, stream.pattern, stream.phase, stream.sector, 0);
      active++;
    }
    for (const attribute of [emitter, surface, variation]) {
      attribute.clearUpdateRanges();
      if (active > 0) {
        attribute.addUpdateRange(0, active * 4);
        attribute.needsUpdate = true;
      }
    }
    geometry.instanceCount = active;
    streams.visible = active > 0;
    uniforms.seconds.value = timeSeconds;
    uniforms.overview.value = overviewBlend;
  };
}
