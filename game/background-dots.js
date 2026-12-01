import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from './world.js?v=20261123b';

const cellsAcross = 152;
const smallestSpacing = .62;
const plumeColors = ['#ffdca1', '#9adfff', '#e3a3ff', '#ff957b', '#77e2f2', '#ffbce1'];

function createRisingPlumes(scene) {
  const count = 49_152;
  const seeds = new Float32Array(count * 3);
  let seed = 71237;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = (i + random()) / count * 2 * Math.PI;
    seeds[i * 3 + 1] = random();
    seeds[i * 3 + 2] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const uniforms = {
    seconds: { value: 0 },
    overview: { value: 0 },
    ringRadius: { value: WORLD.ringRadius },
    plumes: { value: plumeColors.map(color => new THREE.Color(color)) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float seconds, overview, ringRadius;
      uniform vec3 plumes[6];
      varying vec3 tint;
      varying vec2 up;
      varying float opacity, grain;

      void main() {
        float angle = position.x, depth = position.y, phase = position.z;
        float variation = fract(sin(angle * 1637. + depth * 157. + phase * 741.) * 18349.);
        float age = fract(phase + seconds * mix(.079, .143, variation));
        vec2 normal = vec2(sin(angle), cos(angle));
        vec2 tangent = vec2(normal.y, -normal.x);

        float source = mix(-11., 39., pow(depth, .92));
        float crest = pow(.5 + .5 * cos(angle * 10. + 1.2 * sin(angle * 6. + .65)), 2.8);
        float lift = (4.2 + 8.4 * variation + 26. * depth * depth * crest) *
          (age * (.55 + .45 * age));
        float curl = sin(angle * 25. + depth * 6. - seconds * .27);
        float side = age * (2.5 * curl + 1.6 * sin(age * 5.4 + phase * 4.))
          + crest * age * age * 7. * sin(angle * 5. + .3);
        vec2 world = normal * (ringRadius + source + lift) + tangent * side;

        float ribbon = .5 + .5 * sin(angle * 24. + depth * 9. + .82 * curl - age * 2.2);
        float pocket = .5 + .5 * sin(angle * 9. - depth * 12. + .38 * sin(seconds * .16 + angle * 20.));
        float density = mix(.20, 1., pow(ribbon, 3.4) * (.56 + .44 * pocket));
        float life = smoothstep(.01, .23, age) * (1. - smoothstep(.63, .99, age));
        float height = source + lift;
        float aboveRoad = .43 + .57 * smoothstep(1., 10., height);
        float lightness = 1. + crest * smoothstep(23., 46., height) * 1.12;
        grain = smoothstep(.65, .98, variation);
        opacity = life * density * aboveRoad * lightness *
          mix(.23, .71, variation) * mix(1., .88, overview);

        float sector = fract(angle / 6.28318530718 - .054) * 6.;
        int previous = int(floor(sector));
        int next = (previous + 1) % 6;
        tint = mix(plumes[previous], plumes[next], smoothstep(.14, .86, fract(sector)));
        up = normalize((viewMatrix * vec4(normal, 0., 0.)).xy);
        gl_PointSize = mix(1.65, 6.1, phase * phase) * mix(1., .91, overview);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, -1.55, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 up;
      varying float opacity, grain;
      void main() {
        vec2 offset = (gl_PointCoord - .5) * vec2(2., -2.);
        vec2 ellipse = vec2(dot(offset, up), dot(offset, vec2(-up.y, up.x)) * 1.36);
        float rr = dot(ellipse, ellipse);
        float halo = exp(-3.8 * rr) * (1. - smoothstep(.72, 1., rr));
        float core = exp(-15. * rr) * grain;
        float alpha = 1. - exp(-opacity * (.74 * halo + .92 * core));
        gl_FragColor = vec4(mix(tint, vec3(1., .97, .92), .56 * core),
          alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const cloud = new THREE.Points(geometry, material);
  cloud.renderOrder = .26;
  cloud.frustumCulled = false;
  scene.add(cloud);
  return uniforms;
}

export function createBackgroundDots(scene) {
  const points = new Float32Array(2 * cellsAcross ** 2 * 3);
  let offset = 0;
  for (let layer = 0; layer < 2; layer++) {
    for (let y = -cellsAcross / 2; y < cellsAcross / 2; y++) {
      for (let x = -cellsAcross / 2; x < cellsAcross / 2; x++) {
        points[offset++] = x;
        points[offset++] = y;
        points[offset++] = layer;
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      seconds: { value: 0 },
      ringRadius: { value: WORLD.ringRadius },
      spacing: { value: smallestSpacing },
      zoomBlend: { value: 0 },
      fineOrigin: { value: new THREE.Vector2() },
      coarseOrigin: { value: new THREE.Vector2() },
      ink: { value: new THREE.Color('#263453') },
      pearl: { value: new THREE.Color('#f4eddc') },
      mist: { value: new THREE.Color('#bcddf2') },
    },
    vertexShader: `
      uniform float seconds, spacing, zoomBlend, ringRadius;
      uniform vec2 fineOrigin, coarseOrigin;
      varying float opacity, light, warmth;

      float hash(vec2 p) {
        vec3 bits = fract(vec3(p.xyx) * .1031);
        bits += dot(bits, bits.yzx + 33.33);
        return fract((bits.x + bits.y) * bits.z);
      }

      void main() {
        float layer = position.z;
        float stepSize = spacing * (1. + layer);
        vec2 cell = position.xy + mix(fineOrigin, coarseOrigin, layer);
        float seed = hash(cell + stepSize * 39.);
        vec2 jitter = vec2(seed, hash(cell.yx + stepSize * 59.)) - .5;
        vec2 world = (cell + jitter * .87) * stepSize;
        vec2 noise =
          sin(world.yx * .135 + vec2(.22, -.17) * seconds) +
          .43 * sin(world * .308 + vec2(-.36, .29) * seconds + seed * 3.);
        world += noise * (.24 * stepSize);

        float haze = .5 + .31 * sin(dot(world, vec2(.13, .18)) +
          .8 * sin(world.y * .19 + seconds * .06)) +
          .18 * sin(dot(world, vec2(-.24, .12)) - seconds * .09);
        float density = mix(.54, 1.12, smoothstep(.12, .82, haze));
        // Keep loose particles strongest beyond the pigmented illustrations.
        float height = length(world) - ringRadius;
        float paintedBand = smoothstep(-15., -6., height) * (1. - smoothstep(21., 39., height));
        float shade = hash(cell + seed * 18.);
        opacity = (.15 + .25 * shade) * density * mix(1., .40, paintedBand) *
          mix(1. - zoomBlend, zoomBlend, layer);
        light = smoothstep(.32, .75, shade);
        warmth = .5 + .5 * sin(atan(world.x, world.y + .00001) + .63);
        gl_PointSize = 1.30 + 1.42 * seed;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, -1.6, 1.);
      }
    `,
    fragmentShader: `
      uniform vec3 ink, pearl, mist;
      varying float opacity, light, warmth;
      void main() {
        vec2 offset = (gl_PointCoord - .5) * vec2(2., 2.35);
        float squared = dot(offset, offset);
        float falloff = exp(-3.1 * squared) * (1. - smoothstep(.63, 1., squared));
        vec3 color = mix(ink, mix(mist, pearl, warmth), light);
        gl_FragColor = vec4(color, falloff * opacity);
        #include <colorspace_fragment>
      }
    `,
  });
  const cloud = new THREE.Points(geometry, material);
  // Composite after the illustrations and before the props.
  cloud.renderOrder = .24;
  cloud.frustumCulled = false;
  scene.add(cloud);
  const plumes = createRisingPlumes(scene);

  return (framed, timeSeconds) => {
    // World-aligned grids stay fixed as the camera rotates. Crossfade to larger
    // spacing at a distance so the dots remain distinct around the whole ring.
    const diagonal = Math.hypot(framed.viewWidth, framed.viewHeight);
    const zoom = Math.log2(diagonal / (smallestSpacing * 72));
    const level = Math.floor(zoom);
    const fineSpacing = smallestSpacing * 2 ** level;
    const { uniforms } = material;
    uniforms.seconds.value = timeSeconds;
    uniforms.spacing.value = fineSpacing;
    uniforms.zoomBlend.value = THREE.MathUtils.smoothstep(zoom - level, .08, .94);
    uniforms.fineOrigin.value.set(Math.floor(framed.x / fineSpacing), Math.floor(framed.y / fineSpacing));
    uniforms.coarseOrigin.value.set(Math.floor(framed.x / (2 * fineSpacing)), Math.floor(framed.y / (2 * fineSpacing)));
    plumes.seconds.value = timeSeconds;
    plumes.overview.value = framed.overviewBlend ?? 0;
  };
}
