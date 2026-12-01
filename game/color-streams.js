import * as THREE from '../vendor/three.module.min.js';
import { particlePushShader } from './particle-pulse.js?v=20261201-pulse';
import { WORLD } from './world.js?v=20261123b';

function streamGeometry() {
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 1, 1, 10));
  const emitters = [], variation = [];
  let seed = 42077;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Cluster the streams around patches of paint and leave open stretches between them.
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
        : .033 + .098 * breadth;
      emitters.push(center + offset / WORLD.ringRadius, altitude + (random() - .5) * 4.8, reach, width);
      variation.push(random(), phase + (random() - .5) * .43, Number(pour), pace * (.85 + .30 * random()));
    }
  }
  geometry.instanceCount = emitters.length / 4;
  geometry.setAttribute('emitter', new THREE.InstancedBufferAttribute(new Float32Array(emitters), 4));
  geometry.setAttribute('streamVariation', new THREE.InstancedBufferAttribute(new Float32Array(variation), 4));
  return geometry;
}

const vertexShader = `
  ${particlePushShader}
  uniform float seconds, overview, ringRadius;
  attribute vec4 emitter, streamVariation;
  varying vec2 sourceUV, brush;
  varying float opacity, liquid, pattern;

  vec4 project(vec2 world) {
    return projectionMatrix * viewMatrix * vec4(world, -1.52, 1.);
  }

  void main() {
    vec2 normal = vec2(sin(emitter.x), cos(emitter.x));
    vec2 tangent = vec2(normal.y, -normal.x);
    vec2 origin = normal * (ringRadius + emitter.y);
    vec4 root = project(origin);
    vec2 padding = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * 2.;
    if (any(greaterThan(abs(root.xy), vec2(root.w) + padding))) {
      gl_Position = vec4(2., 0., 0., 1.);
      return;
    }

    pattern = streamVariation.x;
    liquid = streamVariation.z;
    float age = fract(seconds * streamVariation.w + streamVariation.y);
    float along = .5 - position.y;
    float breadth = position.x;
    float growth = mix(.18, 1., smoothstep(.035, .62, age));
    float detach = .19 * smoothstep(.56, .98, age) * liquid;
    float distance = emitter.z * (growth * along * (.80 + .20 * along) + detach);
    float phase = pattern * 6.2831853;
    float curl = (sin(along * 8.6 + phase + seconds * .82) * .79
      + sin(along * 4.1 - phase + seconds * .35) * 1.56) * pow(along, 1.45);
    float offset = (smoothstep(.42, .47, along) - smoothstep(.70, .75, along)) * (pattern - .5) * .28;
    float fold = (.82 + .18 * sin(along * 3.14159)) * (1. - .88 * smoothstep(.51, 1., along));
    float taper = mix(1. - .39 * along, fold, liquid);
    float width = emitter.w * taper * mix(1., 1.49 - .20 * liquid, overview);
    vec2 world = origin - normal * distance + tangent * (mix(offset, curl, liquid) + breadth * width);
    world += particlePush(world) * (.27 + .64 * along);
    gl_Position = project(world);

    // Drag a narrow cross-section of the actual painted backdrop down each stream.
    vec4 source = project(origin + tangent * (breadth * emitter.w * .82) + normal * (.14 + along * .85));
    sourceUV = source.xy / source.w * .5 + .5;
    brush = vec2(breadth * .5 + .5, along);
    opacity = smoothstep(.015, .23, age) * (1. - smoothstep(.56, .99, age)) *
      mix(.59, .86, pattern) * mix(1., .85, overview);
  }
`;

const fragmentShader = `
  uniform sampler2D backdrop;
  uniform float backdropSRGB, seconds;
  varying vec2 sourceUV, brush;
  varying float opacity, liquid, pattern;

  float hash(vec2 cell) {
    vec3 bits = fract(vec3(cell.xyx) * .1031);
    bits += dot(bits, bits.yzx + 33.33);
    return fract((bits.x + bits.y) * bits.z);
  }

  void main() {
    vec2 inside = min(sourceUV, 1. - sourceUV);
    float available = smoothstep(0., .016, min(inside.x, inside.y));
    vec4 sampleColor = texture2D(backdrop, sourceUV);
    vec3 pigment = backdropSRGB > .5 ? sRGBTransferEOTF(sampleColor).rgb : sampleColor.rgb;
    float across = brush.x, along = brush.y;
    float edgeDistance = min(across, 1. - across);
    float feather = clamp(fwidth(across), .055, .28);
    float edge = smoothstep(0., feather + liquid * .066, edgeDistance);
    float tip = smoothstep(0., .093, along) * (1. - smoothstep(.73, 1., along));

    float weave = sin(along * 14. - seconds * 1.65 + pattern * 6.28);
    float rib = .5 + .5 * sin(across * 29. + 1.8 * weave + along * 6.);
    float grain = hash(floor(vec2(across * 29. + weave, along * 135. + pattern * 31.)));
    float fold = (.50 + .50 * rib) * (.78 + .22 * grain);
    vec3 shade = pigment * mix(.69, 1.15, rib) + .024 * rib;

    float section = along * mix(6., 16., pattern) + pattern * 3.;
    float gap = hash(vec2(floor(section), floor(pattern * 791.)));
    float breakEdge = min(fract(section), 1. - fract(section));
    float cut = mix(1., smoothstep(0., .20, breakEdge) * .72, smoothstep(.56, .81, gap));
    vec3 split = mix(vec3(1.32, .69, .77), vec3(.66, 1.12, 1.34), smoothstep(.31, .69, across));
    float fringe = (1. - smoothstep(.12, .43, edgeDistance)) * .59;
    vec3 filament = pigment * mix(vec3(1.), split, fringe) * mix(.80, 1.13, gap) + .028;

    vec3 paint = mix(pigment, mix(filament, shade, liquid), smoothstep(.03, .43, along));
    float liquidFade = mix(.94, .72, smoothstep(.12, .94, along));
    float alpha = available * opacity * edge * tip * mix(cut, fold * liquidFade, liquid);
    gl_FragColor = vec4(paint, alpha);
    #include <colorspace_fragment>
  }
`;

export function createColorStreams(scene, shared) {
  const uniforms = {
    ...shared,
    seconds: { value: 0 },
    overview: { value: 0 },
    ringRadius: { value: WORLD.ringRadius },
  };
  const streams = new THREE.Mesh(streamGeometry(), new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthTest: false, depthWrite: false,
  }));
  streams.name = 'Downward pigment streams';
  streams.renderOrder = 10.15;
  streams.frustumCulled = false;
  scene.add(streams);

  return (framed, timeSeconds) => {
    uniforms.seconds.value = timeSeconds;
    uniforms.overview.value = framed.overviewBlend ?? 0;
  };
}
