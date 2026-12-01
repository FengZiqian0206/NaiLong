import * as THREE from '../vendor/three.module.min.js';
import { backdropShader, sampleBackdrop } from './particle-backdrop.js?v=20261201-sand';
import { createParticlePushUniforms, particlePushShader } from './particle-pulse.js?v=20261201-ribbons';
import { WORLD } from './world.js?v=20261123b';

const smallestSpacing = .62;
const pulsePadding = 3.5;
const plumeColors = ['#ffdca1', '#9adfff', '#e3a3ff', '#ff957b', '#77e2f2', '#ffbce1'];

function particleRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function addParticleLayer(scene, name, geometry, materialOptions, renderOrder) {
  const cloud = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, ...materialOptions,
  }));
  cloud.name = name;
  cloud.renderOrder = renderOrder;
  cloud.frustumCulled = false;
  scene.add(cloud);
  return cloud;
}

function createRisingPlumes(scene, shared) {
  const count = 49_152;
  const seeds = new Float32Array(count * 3);
  const random = particleRandom(71237);
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = (i + random()) / count * 2 * Math.PI;
    seeds[i * 3 + 1] = random();
    seeds[i * 3 + 2] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const uniforms = {
    ...shared,
    plumes: { value: plumeColors.map(color => new THREE.Color(color)) },
  };
  addParticleLayer(scene, 'Ring plumes', geometry, {
    uniforms,
    vertexShader: `
      ${backdropShader}
      ${particlePushShader}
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
        vec2 origin = normal * (ringRadius + source);
        vec2 world = origin + normal * lift + tangent * side;
        world += particlePush(world);
        vec4 clip = projectWorld(world, -1.55);
        gl_Position = clip;
        if (offscreen(clip, 2.)) {
          gl_PointSize = 1.;
          return;
        }

        float ribbon = .5 + .5 * sin(angle * 24. + depth * 9. + .82 * curl - age * 2.2);
        float pocket = .5 + .5 * sin(angle * 9. - depth * 12. + .38 * sin(seconds * .16 + angle * 20.));
        float density = mix(.26, .96, ribbon * ribbon * (.56 + .44 * pocket));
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
        vec3 ambient = mix(plumes[previous], plumes[next], smoothstep(.14, .86, fract(sector)));
        vec3 pigment = sourcePigment(projectWorld(origin, -1.55));
        tint = mix(mix(pigment, vec3(1.), .38), ambient, .24);
        gl_PointSize = mix(1.5, 4.6, phase * phase) * mix(1., .94, overview);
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
        gl_FragColor = vec4(mix(tint, vec3(1.), .30 * core), alpha);
        #include <colorspace_fragment>
      }
    `,
  }, 10.05);
}

// A strip of world cells follows the long axis of the viewport. Each column
// covers the short dimension even when a very wide view rotates through 45°.
function fitGrid(layout, length, width, major, minor, spacing, margin) {
  const halfLength = (length * major + width * minor) / (2 * spacing);
  const halfWidth = width / (2 * major * spacing);
  layout.set(2 * Math.ceil(halfLength + margin) + 1,
    2 * Math.ceil(halfWidth + margin * (1 + minor / major)) + 1);
  return layout.x * layout.y;
}

const gridShader = `
  uniform float seconds, spacing, zoomBlend, ringRadius, fineCount, slope, overview, padding, pushPadding;
  uniform vec2 center, majorAxis, fineLayout, coarseLayout;
  varying vec3 tint;
  varying float opacity;

  float hash(vec2 p) {
    vec3 bits = fract(vec3(p.xyx) * .1031);
    bits += dot(bits, bits.yzx + 33.33);
    return fract((bits.x + bits.y) * bits.z);
  }

  float valueNoise(vec2 p) {
    vec2 cell = floor(p), blend = smoothstep(0., 1., fract(p));
    return mix(mix(hash(cell), hash(cell + vec2(1., 0.)), blend.x),
      mix(hash(cell + vec2(0., 1.)), hash(cell + vec2(1.)), blend.x), blend.y);
  }

  vec2 particleCell(out float stepSize, out float weight) {
    bool coarse = position.x >= fineCount;
    float index = coarse ? position.x - fineCount : position.x;
    vec2 layoutSize = coarse ? coarseLayout : fineLayout;
    stepSize = spacing * (coarse ? 1.41421356237 : 1.);
    weight = coarse ? zoomBlend : 1. - zoomBlend;
    vec2 cameraCell = center / stepSize;
    vec2 grid = vec2(mod(index, layoutSize.x), floor(index / layoutSize.x)) - floor(layoutSize * .5);
    grid.x += floor(cameraCell.x);
    grid.y += floor(cameraCell.y + (grid.x - cameraCell.x) * slope);
    return majorAxis * grid.x + majorAxis.yx * grid.y;
  }

  vec2 cellSeeds(vec2 cell, float stepSize) {
    // Either level generates the same field when it switches from coarse to fine.
    float level = floor(2. * log2(stepSize) + .5);
    return vec2(hash(cell + level * 17.7), hash(cell.yx + level * 11.3 + 9.8));
  }
`;

function createParticleGrid(scene, canvas, name, shared, pixelSpacing, padding, material, order) {
  const geometry = new THREE.BufferGeometry();
  // The position buffer holds cell indices. Only the shader has world positions.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  const uniforms = {
    ...shared,
    spacing: { value: smallestSpacing },
    zoomBlend: { value: 0 },
    majorAxis: { value: new THREE.Vector2(1, 0) },
    center: { value: new THREE.Vector2() },
    slope: { value: 0 },
    fineLayout: { value: new THREE.Vector2() },
    coarseLayout: { value: new THREE.Vector2() },
    fineCount: { value: 0 },
    padding: { value: padding },
  };
  addParticleLayer(scene, name, geometry, { uniforms, ...material }, order);

  function update({ x, y, viewWidth, viewHeight, angle = 0 }) {
    const canvasWidth = canvas?.width || 1280;
    const pixelCount = canvasWidth * (canvas?.height || 720);
    // Ease the density increase on larger buffers, where both zoom levels can overlap.
    const resolutionScale = 1 + .165 * THREE.MathUtils.smoothstep(pixelCount, 1_180_000, 2_000_000);
    const targetSpacing = pixelSpacing * resolutionScale * viewWidth / canvasWidth;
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
    // Reserve enough cells for particles drifting in from beyond the frame.
    const push = shared.pushPadding.value;
    const fine = blend < 1 ? fitGrid(uniforms.fineLayout.value, length, width,
      Math.abs(major), Math.abs(minor), spacing, padding + push / spacing) : 0;
    const coarse = blend > 0 ? fitGrid(uniforms.coarseLayout.value, length, width,
      Math.abs(major), Math.abs(minor), spacing * Math.SQRT2, padding + push / (spacing * Math.SQRT2)) : 0;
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
    uniforms.spacing.value = spacing;
    uniforms.zoomBlend.value = blend;
  }

  return update;
}

function createRisingGrid(scene, canvas, shared) {
  return createParticleGrid(scene, canvas, 'Rising particles', shared, 2.55, 23, {
    vertexShader: `
      ${backdropShader}
      ${gridShader}
      ${particlePushShader}

      void main() {
        float stepSize, weight;
        vec2 cell = particleCell(stepSize, weight);
        vec2 seeds = cellSeeds(cell, stepSize);
        float seed = seeds.x, shade = seeds.y;
        float clock = shade + seconds * mix(.054, .106, seed);
        float age = fract(clock);
        float cycle = floor(clock);
        vec2 jitter = vec2(hash(cell + vec2(3.7, cycle)), hash(cell.yx + vec2(cycle, 7.1)));
        vec2 origin = (cell + 1.3 * (jitter - .5)) * stepSize;
        vec4 sourceClip = projectWorld(origin, -1.6);
        // Skip padded cells that cannot drift into this orthographic frame.
        if (offscreen(sourceClip, (padding - 1.) * stepSize + pushPadding)) {
          gl_Position = vec4(2., 0., 0., 1.);
          gl_PointSize = 1.;
          return;
        }

        // Nearby grains bend together and rise faster in the turbulent swaths.
        vec2 up = normalize(origin + vec2(.0001));
        vec2 tangent = vec2(up.y, -up.x);
        float breeze = valueNoise(cell * .071 + seconds * vec2(.069, -.091));
        float swath = sin(dot(cell, vec2(.067, .087)) + 6.4 * breeze - seconds * .23);
        float lift = (mix(4.5, 16.5, seed) + 3.6 * (breeze - .5)) * age;
        float drift = ((breeze - .5) * 15. + (shade - .5) * 2. + 1.5 * swath) * age;
        vec2 world = origin + stepSize * (up * lift + tangent * drift);
        float life = smoothstep(0., .20, age) * (1. - smoothstep(.42, 1., age));

        float height = length(world) - ringRadius;
        float paintedBand = smoothstep(-22., -8., height) * (1. - smoothstep(23., 42., height));
        float bandGain = mix(1., mix(.80, .64, overview), paintedBand);
        opacity = mix(.30, .73, shade) * life * bandGain * weight * (.85 + .17 * swath);
        vec3 pigment = sourcePigment(sourceClip);
        float brightestChannel = max(max(pigment.r, pigment.g), pigment.b);
        float gain = max(1.16, mix(.38, .72, shade) / max(.07, brightestChannel));
        vec3 lit = pigment * gain + .024;
        tint = seed < .29 ? pigment * mix(.38, .72, shade) : lit;
        gl_PointSize = mix(1.30, 2.88, shade * shade);
        world += particlePush(world);
        gl_Position = projectWorld(world, -1.6);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float opacity;
      void main() {
        vec2 offset = gl_PointCoord * 2. - 1.;
        float coverage = 1. - smoothstep(.12, 1., dot(offset, offset));
        gl_FragColor = vec4(tint, coverage * opacity);
        #include <colorspace_fragment>
      }
    `,
  }, 10);
}

function createVortices(scene, shared) {
  const vortexCount = 30;
  const grainsPerVortex = 880;
  const seeds = new Float32Array(vortexCount * grainsPerVortex * 3);
  const random = particleRandom(27947);
  for (let i = 0; i < seeds.length; i += 3) {
    seeds[i] = Math.floor(i / 3 / grainsPerVortex);
    seeds[i + 1] = random();
    seeds[i + 2] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  addParticleLayer(scene, 'Vortex particles', geometry, {
    uniforms: { ...shared, sectorAngle: { value: Math.PI * 2 / vortexCount } },
    vertexShader: `
      ${backdropShader}
      ${particlePushShader}
      uniform float seconds, overview, ringRadius, sectorAngle;
      varying vec3 tint;
      varying float opacity;

      void main() {
        float sector = position.x;
        float seed = position.y, phase = position.z;
        float heading = sectorAngle * (sector + .55) + .021 * sin(sector * 2.7);
        vec2 outward = vec2(sin(heading), cos(heading));
        vec2 tangent = vec2(outward.y, -outward.x);
        float band = 9. + 4.6 * sin(sector * 1.37) + 1.6 * sin(seconds * .16 + sector * 7.1);
        vec2 center = outward * (ringRadius + band) + tangent * (1.8 * sin(seconds * .19 + sector));
        float reach = (24.5 + 5.4 * cos(sector * 1.66)) * mix(1., 1.10, overview);
        if (offscreen(projectWorld(center, -1.5), reach * 1.34 + 8.)) {
          gl_Position = vec4(2., 0., 0., 1.);
          gl_PointSize = 1.;
          return;
        }

        float direction = mod(sector, 2.) * 2. - 1.;
        float age = fract(phase + seconds * mix(.050, .086, seed));
        float arm = floor(seed * 2.) * 3.14159265;
        float fan = fract(seed * 2.) - .5;
        float angle = arm + direction * (seconds * .15 + 3.8 * age)
          + fan * (1.85 + .88 * age) + .23 * sin(age * 7. + sector);
        float radius = mix(1.6, reach, age) + fan * 4.;
        // Wide fans share their edges with adjacent swirls along the ring.
        vec2 offset = 1.32 * cos(angle) * tangent + .78 * sin(angle) * outward;
        vec2 world = center + offset * radius;
        vec3 pigment = sourcePigment(projectWorld(center + offset * radius * .56, -1.5));
        float body = 1. - smoothstep(.10, .53, abs(fan));
        tint = mix(pigment * .65, pigment * 1.23 + vec3(.09, .13, .16), body);
        opacity = smoothstep(.05, .25, age) * (1. - smoothstep(.68, .99, age)) *
          mix(.19, .56, body) * mix(1., .85, overview);
        gl_PointSize = mix(1.45, 3.55, seed * seed);
        world += particlePush(world);
        gl_Position = projectWorld(world, -1.5);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float opacity;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float coverage = 1. - smoothstep(.13, 1., dot(p, p));
        gl_FragColor = vec4(tint, coverage * opacity);
        #include <colorspace_fragment>
      }
    `,
  }, 10.1);
}

function createForegroundPigment(scene, canvas, shared) {
  return createParticleGrid(scene, canvas, 'Foreground pigment particles', shared, 12.5, 3, {
    vertexShader: `
      ${backdropShader}
      ${gridShader}
      ${particlePushShader}
      varying vec2 streak;
      varying float proximity;

      void main() {
        float stepSize, weight;
        vec2 cell = particleCell(stepSize, weight);
        vec2 seeds = cellSeeds(cell, stepSize);
        float seed = seeds.x, shade = seeds.y;
        vec2 origin = (cell + 1.7 * (seeds - .5)) * stepSize;
        vec4 source = projectWorld(origin, -1.6);
        if (offscreen(source, (padding - 1.) * stepSize + pushPadding)) {
          gl_Position = vec4(2., 0., 0., 1.);
          gl_PointSize = 1.;
          return;
        }

        // Nearby grains lift together, accelerating outward as they approach the lens.
        float packet = valueNoise(cell * .194);
        float age = fract(seconds * mix(.138, .153, seed) + mix(shade, packet, .79));
        proximity = age * age * (.42 + .58 * age);
        vec2 cameraOffset = origin - cameraPosition.xy;
        vec2 spread = normalize(origin + vec2(.0001)) * (.65 * age)
          + (seeds.yx - .5) * (2.4 * proximity);
        vec2 world = origin + cameraOffset * (.82 * proximity) + stepSize * spread;
        vec2 travel = (viewMatrix * vec4(world - origin, 0., 0.)).xy;
        streak = normalize(travel + vec2(.001)) * vec2(1., -1.);

        vec3 pigment = sourcePigment(source);
        float luma = dot(pigment, vec3(.2126, .7152, .0722));
        vec3 chroma = max(vec3(0.), mix(vec3(luma), pigment, 1.38));
        tint = seed < .36 ? chroma * .48 + .018 : chroma * 1.48 + .066;
        float life = smoothstep(.13, .36, age) * (1. - smoothstep(.71, .99, age));
        opacity = mix(.39, .85, shade) * life * weight * mix(1., .79, overview);
        gl_PointSize = 1.25 + mix(7., 10.5, seed) * proximity;
        world += particlePush(world);
        gl_Position = projectWorld(world, mix(-1.47, .34, proximity));
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 streak;
      varying float opacity, proximity;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        vec2 brush = vec2(dot(p, streak), dot(p, vec2(-streak.y, streak.x)));
        brush.y *= 1. + 1.05 * proximity;
        float r = dot(brush, brush);
        float coverage = 1. - smoothstep(.04, 1., r);
        float rim = 1. - smoothstep(.02, .38, r);
        gl_FragColor = vec4(mix(tint, vec3(1.), .23 * rim), coverage * opacity);
        #include <colorspace_fragment>
      }
    `,
  }, 10.4);
}

export function createBackgroundDots(scene, canvas, particleUniforms = createParticlePushUniforms()) {
  const shared = {
    pushPadding: { value: 0 },
    backdrop: { value: null },
    backdropSRGB: { value: 0 },
    ...particleUniforms,
    seconds: { value: 0 },
    ringRadius: { value: WORLD.ringRadius },
    overview: { value: 0 },
  };
  // A zero-instance mesh runs the capture before props without issuing a draw.
  const captureGeometry = new THREE.InstancedBufferGeometry();
  captureGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  captureGeometry.instanceCount = 0;
  const capture = new THREE.Mesh(captureGeometry, new THREE.MeshBasicMaterial({
    transparent: true, colorWrite: false, depthTest: false, depthWrite: false,
  }));
  capture.name = 'Particle backdrop capture';
  capture.renderOrder = .24;
  capture.frustumCulled = false;
  sampleBackdrop(capture, shared);
  scene.add(capture);

  const updateRising = createRisingGrid(scene, canvas, shared);
  createRisingPlumes(scene, shared);
  createVortices(scene, shared);
  const updateForeground = createForegroundPigment(scene, canvas, shared);

  return (framed, timeSeconds) => {
    shared.pushPadding.value = shared.particlePulseCount.value > 0 ? pulsePadding : 0;
    shared.seconds.value = timeSeconds;
    shared.overview.value = framed.overviewBlend ?? 0;
    updateRising(framed);
    updateForeground(framed);
  };
}
