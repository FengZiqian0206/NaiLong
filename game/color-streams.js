import * as THREE from '../vendor/three.module.min.js';
import { backdropShader } from './particle-backdrop.js?v=20261201-sand';
import { particlePushShader } from './particle-pulse.js?v=20261201-ribbons';
import { WORLD } from './world.js?v=20261123b';

const grainCount = 760;
const palette = ['#efae5e', '#72cfdc', '#d798ef', '#f5946d', '#75d3c4', '#f3a5c0']
  .map(color => new THREE.Color(color));

function streamEmitters() {
  const emitters = [];
  let seed = 42077;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function add(angle, altitude, reach, width, pattern, phase, kind, pace) {
    emitters.push({ angle, altitude, reach, width, pattern, phase, kind, pace,
      nx: Math.sin(angle), ny: Math.cos(angle) });
  }

  // Keep the original placements and timing for the descending pigment.
  const pocketCount = 62;
  for (let i = 0; i < pocketCount; i++) {
    const center = (i + .46 + (random() - .5) * .76) / pocketCount * 2 * Math.PI;
    const altitude = 4.2 + 15.8 * random();
    const spread = 1.1 + 4.4 * random();
    const phase = i === 0 ? .37 + .1 * random() : random();
    const pace = .083 + .051 * random();
    const fluidPocket = random() > .29 || i % 3 === 0;
    const count = 7 + Math.floor(random() * 5);
    for (let j = 0; j < count; j++) {
      const offset = (random() - .5) * spread;
      const match = random() < .73;
      const followsPocket = j === 0 || (j > 1 && match);
      const pour = followsPocket ? fluidPocket : !fluidPocket;
      const size = random(), breadth = random();
      const reach = pour ? 8 + 22 * Math.pow(size, .72) : 4.8 + 13 * size;
      const width = pour ? (j === 0 ? .72 + .75 * breadth : .24 + 1.24 * breadth * breadth)
        : .040 + .15 * breadth;
      add(center + offset / WORLD.ringRadius, altitude + (random() - .5) * 4.8, reach, width,
        random(), phase + (random() - .5) * .43, pour ? -1 : 0, pace * (.85 + .30 * random()));
    }
  }

  // Space the upward ribbons along the entire route, including the connectors.
  const risingCount = 144;
  for (let i = 0; i < risingCount; i++) {
    const angle = (i + .50 + (random() - .5) * .95) / risingCount * 2 * Math.PI;
    add(angle, 19.4 + (random() - .32) * 3.4, 5.4 + 6.1 * random(), .47 + .79 * random(),
      random(), random(), 1, .09 + .045 * random());
  }
  return emitters;
}

const vertexShader = `
  ${backdropShader}
  ${particlePushShader}
  uniform float seconds, overview, ringRadius, viewportHeight, skylineWeight;
  uniform vec3 palette[6];
  attribute vec4 emitter, streamVariation;
  varying vec3 tint;
  varying float opacity, stretch;
  varying vec2 axis;

  void main() {
    float pattern = streamVariation.x;
    float rising = step(.5, streamVariation.z);
    float sheet = abs(streamVariation.z);
    float grain = position.z;
    if (sheet < .5 && grain > .34) {
      gl_Position = vec4(2., 0., 0., 1.);
      gl_PointSize = 1.;
      return;
    }

    vec2 normal = vec2(sin(emitter.x), cos(emitter.x));
    vec2 cameraUp = vec2(viewMatrix[0][1], viewMatrix[1][1]);
    vec2 origin = normal * (ringRadius + emitter.y);
    float target = .30 / (.5 * projectionMatrix[1][1]) + emitter.y - 19.4;
    float current = (viewMatrix * vec4(origin, -1.52, 1.)).y;
    origin += cameraUp * ((target - current) * rising * skylineWeight);
    vec2 up = normalize(mix(normal, cameraUp, rising * skylineWeight * .65));
    vec2 tangent = vec2(up.y, -up.x);
    vec2 direction = up * (2. * rising - 1.);
    float age = fract(seconds * streamVariation.w + streamVariation.y);
    float along = fract(position.x + pattern + seconds * mix(.099, .138, grain));
    float breadth = 2. * position.y - 1.;
    float growth = mix(mix(.18, .50, rising), 1., smoothstep(.035, .62, age));
    float detach = .19 * smoothstep(.56, .98, age) * sheet * (1. - rising);
    float distance = emitter.z * (growth * along * (.80 + .20 * along) + detach);
    float phase = pattern * 6.2831853;
    float curl = (sin(along * 8.6 + phase + seconds * .82) * .79
      + sin(along * 4.1 - phase + seconds * .35) * 1.56) * pow(along, 1.45);
    float swing = 2. * step(.5, pattern) - 1.;
    float risingCurl = swing * (2.3 + 2.5 * pattern) * sin(along * 4.3) *
      smoothstep(0., .46, along) + 1.15 * sin(along * 7. + phase + seconds * .68) * along;
    float split = (smoothstep(.42, .47, along) - smoothstep(.70, .75, along)) * (pattern - .5) * .28;
    float fold = (.82 + .18 * sin(along * 3.14159)) * (1. - .88 * smoothstep(.51, 1., along));
    float taper = mix(1. - .39 * along, fold, sheet);
    float width = emitter.w * taper * mix(1., 1.49 - .20 * sheet, overview);
    float lateral = mix(mix(split, curl, sheet), risingCurl, rising) + breadth * width;
    vec2 world = origin + direction * distance + tangent * lateral;
    world += particlePush(world) * (.27 + .64 * along);
    vec4 clip = projectWorld(world, -1.52);
    gl_Position = clip;
    if (offscreen(clip, 1.)) {
      gl_PointSize = 1.;
      return;
    }

    vec4 pickup = projectWorld(origin + tangent * (breadth * emitter.w * .82)
      + up * mix(.14 + along * .85, -.55, rising), -1.52);
    float sector = fract(emitter.x / 6.2831853) * 6.;
    vec3 fallback = palette[int(floor(sector))];
    vec3 pigment = mix(sourcePigment(pickup), fallback, offscreen(pickup, 0.) ? 1. : .14);
    float rib = .5 + .5 * sin(breadth * 14.5 + 1.8 * sin(along * 14. - seconds * 1.65 + phase) + along * 6.);
    vec3 shade = pigment * mix(.71, 1.14, rib) + .026 * rib;
    tint = grain < .24 ? shade * .46 : mix(shade, vec3(1., .95, .91), .34 * grain * grain);

    float end = 1. - smoothstep(.71, 1., along);
    float tip = smoothstep(0., .074, along) * end;
    float edge = 1. - .66 * smoothstep(.48, 1., abs(breadth));
    float life = smoothstep(.015, .23, age) * (1. - smoothstep(.56, .99, age));
    if (rising > .5) life = mix(.42, 1., life);
    opacity = mix(.44, .98, grain) * mix(.42, 1., rib) * life * tip * edge * mix(1., .64, overview);

    vec2 screenDirection = (viewMatrix * vec4(direction + tangent * lateral * .17, 0., 0.)).xy;
    axis = normalize(screenDirection) * vec2(1., -1.);
    stretch = 1. + .42 * grain;
    float size = mix(.050, .157, grain * grain) * viewportHeight * projectionMatrix[1][1] * .5;
    gl_PointSize = clamp(size * stretch, 1.5, 5.8);
  }
`;

const fragmentShader = `
  varying vec3 tint;
  varying float opacity, stretch;
  varying vec2 axis;

  void main() {
    vec2 point = gl_PointCoord * 2. - 1.;
    vec2 shape = vec2(dot(point, axis), dot(point, vec2(-axis.y, axis.x)) * stretch);
    float coverage = 1. - smoothstep(.16, 1., dot(shape, shape));
    gl_FragColor = vec4(tint, opacity * coverage);
    #include <colorspace_fragment>
  }
`;

export function createColorStreams(scene, shared) {
  const emitters = streamEmitters();
  const geometry = new THREE.InstancedBufferGeometry();
  const grains = new Float32Array(grainCount * 3);
  for (let i = 0; i < grainCount; i++) {
    grains[i * 3] = i * .61803398875 % 1;
    grains[i * 3 + 1] = i * .75487766625 % 1;
    grains[i * 3 + 2] = i * .56984029099 % 1;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(grains, 3));
  const attributes = ['emitter', 'streamVariation'].map(name => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(emitters.length * 4), 4)
      .setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  });
  const [emitter, variation] = attributes;
  const uniforms = {
    ...shared,
    seconds: { value: 0 }, overview: { value: 0 }, ringRadius: { value: WORLD.ringRadius },
    palette: { value: palette }, viewportHeight: { value: 720 }, skylineWeight: { value: 1 },
  };
  const streams = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthTest: false, depthWrite: false,
  }));
  streams.name = 'Pigment ribbons';
  streams.renderOrder = 10.2;
  streams.frustumCulled = false;
  streams.visible = false;
  const viewport = new THREE.Vector4();
  streams.onBeforeRender = renderer => {
    uniforms.viewportHeight.value = renderer.getCurrentViewport(viewport).w;
  };
  scene.add(streams);

  return ({ x, y, viewWidth, viewHeight, angle = 0, overviewBlend = 0 }, timeSeconds) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const skyline = 1 - THREE.MathUtils.smoothstep(overviewBlend, .06, .64);
    const pulseMargin = shared.particlePulseCount?.value ? 3.4 : 0;
    let active = 0;
    for (const stream of emitters) {
      const rising = stream.kind === 1;
      const distance = WORLD.ringRadius + stream.altitude;
      const dx = distance * stream.nx - x, dy = distance * stream.ny - y;
      const horizontal = c * dx + s * dy;
      let vertical = -s * dx + c * dy;
      let upX = c * stream.nx + s * stream.ny, upY = -s * stream.nx + c * stream.ny;
      if (rising) {
        vertical = THREE.MathUtils.lerp(vertical, .30 * viewHeight + stream.altitude - 19.4, skyline);
        upX *= 1 - .65 * skyline;
        upY = THREE.MathUtils.lerp(upY, 1, .65 * skyline);
      }
      const advance = stream.reach * (rising ? 1 / Math.hypot(upX, upY) : -1.19);
      const endX = horizontal + advance * upX, endY = vertical + advance * upY;
      const curl = rising ? 6 : stream.kind < 0 ? 2.35 : .15;
      const margin = curl + stream.width * 1.49 + pulseMargin + .3;
      if (Math.min(horizontal, endX) > viewWidth / 2 + margin ||
          Math.max(horizontal, endX) < -viewWidth / 2 - margin ||
          Math.min(vertical, endY) > viewHeight / 2 + margin ||
          Math.max(vertical, endY) < -viewHeight / 2 - margin) continue;
      emitter.setXYZW(active, stream.angle, stream.altitude, stream.reach, stream.width);
      variation.setXYZW(active, stream.pattern, stream.phase, stream.kind, stream.pace);
      active++;
    }
    for (const attribute of attributes) {
      attribute.clearUpdateRanges();
      if (active > 0) {
        attribute.addUpdateRange(0, active * 4);
        attribute.needsUpdate = true;
      }
    }
    geometry.instanceCount = active;
    geometry.setDrawRange(0, Math.round(grainCount * THREE.MathUtils.lerp(1, .24, overviewBlend)));
    uniforms.seconds.value = timeSeconds;
    uniforms.overview.value = overviewBlend;
    uniforms.skylineWeight.value = skyline;
    streams.visible = active > 0;
  };
}
