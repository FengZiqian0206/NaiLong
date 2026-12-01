import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from './world.js?v=20261123b';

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
        gl_PointSize = mix(1.5, 4.6, phase * phase) * mix(1., .94, overview);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, -1.55, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float opacity, grain;
      void main() {
        vec2 offset = gl_PointCoord * 2. - 1.;
        float halo = max(0., 1. - dot(offset, offset));
        float core = halo * halo * grain;
        float alpha = opacity * halo * (.55 + .45 * core);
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

// A strip of world cells follows the long axis of the viewport. Each column
// covers the short dimension even when a very wide view rotates through 45°.
function fitGrid(layout, length, width, major, minor, spacing) {
  // Include cells whose particles have drifted into the frame from outside.
  const margin = 21;
  const halfLength = (length * major + width * minor) / (2 * spacing);
  const halfWidth = width / (2 * major * spacing);
  layout.set(2 * Math.ceil(halfLength + margin) + 1,
    2 * Math.ceil(halfWidth + margin * (1 + minor / major)) + 1);
  return layout.x * layout.y;
}

export function createBackgroundDots(scene, canvas) {
  const geometry = new THREE.BufferGeometry();
  // The position buffer holds cell indices. Only the shader has world positions.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  const uniforms = {
    seconds: { value: 0 },
    ringRadius: { value: WORLD.ringRadius },
    spacing: { value: smallestSpacing },
    zoomBlend: { value: 0 },
    overview: { value: 0 },
    majorAxis: { value: new THREE.Vector2(1, 0) },
    center: { value: new THREE.Vector2() },
    slope: { value: 0 },
    fineLayout: { value: new THREE.Vector2() },
    coarseLayout: { value: new THREE.Vector2() },
    fineCount: { value: 0 },
    ink: { value: new THREE.Color('#25334d') },
    pearl: { value: new THREE.Color('#ffdfba') },
    mist: { value: new THREE.Color('#b8e7f4') },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float seconds, spacing, zoomBlend, ringRadius, fineCount, slope, overview;
      uniform vec2 center, majorAxis, fineLayout, coarseLayout;
      varying float opacity, light, warmth;

      float hash(vec2 p) {
        vec3 bits = fract(vec3(p.xyx) * .1031);
        bits += dot(bits, bits.yzx + 33.33);
        return fract((bits.x + bits.y) * bits.z);
      }

      void main() {
        bool coarse = position.x >= fineCount;
        float index = coarse ? position.x - fineCount : position.x;
        vec2 layoutSize = coarse ? coarseLayout : fineLayout;
        float stepSize = spacing * (coarse ? 1.41421356237 : 1.);
        vec2 cameraCell = center / stepSize;
        vec2 grid = vec2(mod(index, layoutSize.x), floor(index / layoutSize.x)) - floor(layoutSize * .5);
        grid.x += floor(cameraCell.x);
        grid.y += floor(cameraCell.y + (grid.x - cameraCell.x) * slope);
        vec2 cell = majorAxis * grid.x + majorAxis.yx * grid.y;
        // Round the scale key so either level generates exactly the same field
        // when it changes from the coarse to the fine draw at a zoom boundary.
        float level = floor(2. * log2(stepSize) + .5);
        float seed = hash(cell + level * 17.7);
        float shade = hash(cell.yx + level * 11.3 + 9.8);
        vec2 point = cell + vec2(seed, shade) - .5;
        vec2 p = point / 30.;
        float t = seconds;

        // Bend and concentrate some of the grains into loose connected ribbons.
        float swell = sin(p.x * 1.46 + .72 * sin(p.y * 1.32) + t * .17);
        float wave = p.y * 5.7 + p.x * 1.36 + 2.55 * swell +
          .64 * sin(p.x * 2.82 - p.y * 1.13 - t * .23);
        float ribbon = smoothstep(.18, .95, cos(wave));
        point.y -= 2.65 * sin(wave);

        // Patches have their own current. A subset rolls up into a compact
        // eddy whose influence fades completely before the edge of its tile.
        vec2 eddyCell = floor(p);
        float wind = hash(eddyCell + 27.4);
        vec2 local = fract(p) - (.5 + .13 * (vec2(wind, hash(eddyCell.yx + 6.1)) - .5));
        float radius = length(local);
        float eddy = (1. - smoothstep(.10, .42, radius)) * smoothstep(.24, .57, wind);
        float angle = 2.1 * sin(t * (.26 + .22 * wind) + wind * 19.) + 2.4 * (.39 - radius);
        float sn = sin(angle), cs = cos(angle);
        point += eddy * 30. * (vec2(cs * local.x - sn * local.y, sn * local.x + cs * local.y) - local);
        point += vec2(2.6 * sin(p.y * 2.2 - .46 * t + swell),
          1.7 * sin(p.x * 2.65 + p.y + .34 * t));

        // Rising motes disappear before returning to the foot of their plume.
        float rises = step(.72, seed);
        float age = fract(shade + t * (.075 + .065 * seed));
        vec2 world = point * stepSize;
        vec2 up = normalize(world + vec2(.0001, .0001));
        world += up * (rises * stepSize * age * (3.6 + 2.5 * shade));
        float life = mix(1., smoothstep(.0, .15, age) * (1. - smoothstep(.65, 1., age)), rises);

        float height = length(world) - ringRadius;
        float paintedBand = smoothstep(-22., -8., height) * (1. - smoothstep(23., 42., height));
        float bandGain = mix(1., mix(.39, .27, overview), paintedBand);
        float grain = hash(cell + level + 56.8);
        opacity = (.26 + .25 * grain + .37 * ribbon) * life * bandGain *
          (coarse ? zoomBlend : 1. - zoomBlend);
        light = smoothstep(.13, .46, grain + .13 * ribbon);
        warmth = .5 + .5 * sin(p.x * .72 + p.y * .49 + .62 * swell);
        gl_PointSize = 1.35 + 1.26 * grain + .46 * ribbon;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, -1.6, 1.);
      }
    `,
    fragmentShader: `
      uniform vec3 ink, pearl, mist;
      varying float opacity, light, warmth;
      void main() {
        vec2 offset = gl_PointCoord * 2. - 1.;
        float coverage = 1. - smoothstep(.12, 1., dot(offset, offset));
        gl_FragColor = vec4(mix(ink, mix(mist, pearl, warmth), light), coverage * opacity);
        #include <colorspace_fragment>
      }
    `,
  });
  const cloud = new THREE.Points(geometry, material);
  cloud.renderOrder = .24;
  cloud.frustumCulled = false;
  scene.add(cloud);
  const plumes = createRisingPlumes(scene);

  return (framed, timeSeconds) => {
    const { x, y, viewWidth, viewHeight, angle = 0, overviewBlend = 0 } = framed;
    const targetSpacing = 8.1 * viewWidth / (canvas?.width || 1280);
    const zoom = 2 * Math.log2(targetSpacing / smallestSpacing);
    const level = Math.floor(zoom);
    const spacing = smallestSpacing * 2 ** (level / 2);
    const blend = THREE.MathUtils.smoothstep(zoom - level, .10, .90);

    const landscape = viewWidth >= viewHeight;
    const axisX = landscape ? Math.cos(angle) : -Math.sin(angle);
    const axisY = landscape ? Math.sin(angle) : Math.cos(angle);
    const swap = Math.abs(axisX) < Math.abs(axisY);
    const major = swap ? axisY : axisX, minor = swap ? axisX : axisY;
    const length = Math.max(viewWidth, viewHeight), width = Math.min(viewWidth, viewHeight);
    const fine = blend < 1 ? fitGrid(uniforms.fineLayout.value, length, width,
      Math.abs(major), Math.abs(minor), spacing) : 0;
    const coarse = blend > 0 ? fitGrid(uniforms.coarseLayout.value, length, width,
      Math.abs(major), Math.abs(minor), spacing * Math.SQRT2) : 0;
    const count = fine + coarse;
    // One immutable scalar index per point. Motion and regeneration stay on
    // the GPU. Retain the largest allocation across rotations and zooms.
    if ((geometry.attributes.position?.count ?? 0) < count) {
      const indices = new Float32Array(2 ** Math.ceil(Math.log2(count)));
      for (let i = 0; i < indices.length; i++) indices[i] = i;
      geometry.dispose();
      geometry.setAttribute('position', new THREE.BufferAttribute(indices, 1));
    }
    geometry.setDrawRange(0, count);
    uniforms.center.value.set(swap ? y : x, swap ? x : y);
    uniforms.majorAxis.value.set(swap ? 0 : 1, swap ? 1 : 0);
    uniforms.slope.value = minor / major;
    uniforms.fineCount.value = fine;
    uniforms.seconds.value = plumes.seconds.value = timeSeconds;
    uniforms.overview.value = plumes.overview.value = overviewBlend;
    uniforms.spacing.value = spacing;
    uniforms.zoomBlend.value = blend;
  };
}
