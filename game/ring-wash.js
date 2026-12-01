import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from './world.js?v=20261123b';
import { PANELS } from './scenes.js?v=20261127e';

const skyColors = ['#a0b7a0', '#84bddf', '#625076', '#694052', '#4c859d', '#a090ba'];
const earthColors = ['#425953', '#3a517b', '#533c61', '#482a42', '#264f62', '#68537b'];

function makeNoise() {
  const size = 64;
  const values = new Uint8Array(size * size);
  let seed = 947;
  for (let i = 0; i < values.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    values[i] = seed >>> 24;
  }
  const texture = new THREE.DataTexture(values, size, size, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createRingWash(scene, homeNight) {
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      noiseTile: { value: makeNoise() },
      upper: { value: skyColors.map(color => new THREE.Color(color)) },
      lower: { value: earthColors.map(color => new THREE.Color(color)) },
      deepInk: { value: new THREE.Color('#303e50') },
      openSky: { value: new THREE.Color('#526071') },
      nightSky: { value: new THREE.Color('#182845') },
      night: homeNight,
      radius: { value: WORLD.ringRadius },
      homeAngle: { value: PANELS[0].length / (2 * WORLD.totalLength) },
      convergence: { value: 0 },
    },
    vertexShader: `
      varying vec2 worldPoint;
      void main() {
        worldPoint = (modelMatrix * vec4(position, 1.)).xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D noiseTile;
      uniform vec3 upper[6], lower[6], deepInk, openSky, nightSky;
      uniform float radius, homeAngle, night, convergence;
      varying vec2 worldPoint;

      float pigment(vec2 p) { return texture2D(noiseTile, p / 64.).r; }

      void main() {
        vec2 p = worldPoint / radius;
        float r = length(p);
        vec2 drift = vec2(pigment(p * 4.8), pigment(p.yx * 6.1 + 13.)) - .5;
        vec2 pool = p + drift * .31;
        float broad = pigment(pool * 8.4 + 29.);
        float detail = pigment(pool * 19. + drift * 1.7);
        float wisps = smoothstep(.20, .83, .57 * broad + .31 * detail + .12 * pigment(pool * 43.));

        // Near the rim the colors track their illustrations. Inside, the
        // displaced angular bands dissolve as they narrow toward the center.
        vec2 flow = p + drift * mix(.30, .046, smoothstep(.28, .94, r));
        float turn = atan(flow.x, flow.y + .000001) / 6.28318530718 - homeAngle;
        float sector = fract(turn) * 6.;
        int previous = int(floor(sector));
        int next = (previous + 1) % 6;
        float overlap = mix(.27, .43, 1. - smoothstep(.25, .92, r));
        float blend = smoothstep(.5 - overlap, .5 + overlap, fract(sector));
        vec3 inside = mix(lower[previous], lower[next], blend);
        vec3 outside = mix(upper[previous], upper[next], blend);
        float home = previous == 0 ? 1. - blend : (next == 0 ? blend : 0.);
        outside = mix(outside, nightSky, night * home);
        inside = mix(inside, nightSky * .67, night * home);

        float woven = smoothstep(.02, .84, r + (wisps - .5) * .20);
        inside = mix(deepInk, inside * mix(.81, 1.27, wisps), woven);
        inside += vec3(.045, .032, .063) * convergence * exp(-11. * dot(p, p)) * (.55 + .45 * wisps);
        float open = max(0., r - 1.13);
        outside = mix(outside, openSky, .42 * open / (.55 + open));
        outside *= mix(.83, 1.18, wisps);
        vec3 color = mix(inside, outside, smoothstep(.965, 1.095, r + drift.x * .011));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  wash.renderOrder = -100;
  scene.add(wash);
  return (pose, convergence) => {
    wash.position.set(pose.x, pose.y, -16);
    wash.rotation.z = pose.angle;
    wash.scale.set(pose.viewWidth, pose.viewHeight, 1);
    material.uniforms.convergence.value = convergence;
  };
}
