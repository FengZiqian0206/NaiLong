import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from './world.js?v=20261123b';

const cellsAcross = 128;
const smallestSpacing = .62;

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
        world += noise * (.115 * stepSize);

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
        float radius = length(gl_PointCoord - .5) * 2.;
        float falloff = 1. - smoothstep(.16, .95, radius);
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

  return (framed, timeSeconds) => {
    // World-aligned grids stay fixed as the camera rotates. Crossfade to larger
    // spacing at a distance so the dots remain distinct around the whole ring.
    const diagonal = Math.hypot(framed.viewWidth, framed.viewHeight);
    const zoom = Math.log2(diagonal / (smallestSpacing * 60));
    const level = Math.floor(zoom);
    const fineSpacing = smallestSpacing * 2 ** level;
    const { uniforms } = material;
    uniforms.seconds.value = timeSeconds;
    uniforms.spacing.value = fineSpacing;
    uniforms.zoomBlend.value = THREE.MathUtils.smoothstep(zoom - level, .08, .94);
    uniforms.fineOrigin.value.set(Math.floor(framed.x / fineSpacing), Math.floor(framed.y / fineSpacing));
    uniforms.coarseOrigin.value.set(Math.floor(framed.x / (2 * fineSpacing)), Math.floor(framed.y / (2 * fineSpacing)));
  };
}
