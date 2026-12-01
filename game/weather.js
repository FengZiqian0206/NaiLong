import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from './world.js?v=20261123b';

const clear = { rain: 0, wind: 0, fallLength: .62, storm: 0, tint: new THREE.Color('#c5dfba') };
const climates = [
  clear,
  { rain: .42, wind: .25, fallLength: .87, storm: 0, tint: new THREE.Color('#b3dcff') },
  { rain: .75, wind: .82, fallLength: 1.16, storm: 0, tint: new THREE.Color('#dabaff') },
  { rain: .38, wind: 0, fallLength: .84, storm: 1, tint: new THREE.Color('#f9aa93') },
  { rain: .44, wind: .72, fallLength: .92, storm: .9, tint: new THREE.Color('#91e1e8') },
  { rain: .21, wind: 0, fallLength: .48, storm: 0, tint: new THREE.Color('#eebbeb') },
];
const firstStrike = 1.85;
const longestStormInterval = 5.4;

const particleVertex = `
  attribute vec4 seed;
  attribute float kind;
  uniform float rain, wind, fallLength, time, drift, aspect, travel;
  varying vec2 brush;
  varying float style, opacity;

  void main() {
    brush = uv;
    style = kind;
    vec2 p = position.xy;
    float perspective = seed.z * seed.z;
    float travelDrift = travel * mix(.013, .027, perspective);
    float gust = wind * (.62 + .28 * sin(time * 1.37 + seed.y * 5.));
    float span = aspect + .22;
    vec2 center;
    if (kind < .5) {
      float fall = fract(seed.y + time * mix(.47, .99, perspective));
      center.y = .61 - fall * 1.22;
      float lean = .06 + gust * .74;
      center.x = span * (fract(seed.x + (fall * lean + drift - travelDrift) / span) - .5);
      vec2 direction = normalize(vec2(lean, -1.22));
      vec2 across = vec2(-direction.y, direction.x);
      p = direction * p.y * mix(.013, .055, perspective) * fallLength
        + across * p.x * mix(.00125, .0032, perspective);
      float density = clamp(rain * aspect / 1.65, 0., 1.);
      opacity = smoothstep(0., .08, density - seed.w) * mix(.23, .60, perspective)
        * smoothstep(-.59, -.32, center.y) * smoothstep(0., .18, rain);
    } else {
      float pass = fract(seed.x + (time * .12 + drift * 1.45 - travelDrift * .55) / span);
      center = vec2(span * (pass - .5), mix(-.35, .48, seed.y));
      center.y += sin(pass * 11. + seed.w * 19.) * .042 * gust;
      opacity = gust * (1. - smoothstep(.76, 1., seed.z)) * (.7 + .3 * sin(time * 1.19 + seed.w * 12.));
      if (kind < 1.5) {
        p *= vec2(mix(.045, .15, seed.w), .014);
        p.y += p.x * (.11 + .13 * sin(seed.y * 12.));
        opacity *= .30;
      } else {
        p *= vec2(mix(.008, .017, seed.w), .008);
        float turn = time * (2.7 + seed.w) + seed.y * 12.;
        p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
        opacity *= .53;
      }
    }
    vec2 point = opacity > .001 ? center + p : vec2(span + .3, .8);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 0., 1.);
  }
`;

const particleFragment = `
  uniform vec3 rainColor, windColor;
  varying vec2 brush;
  varying float style, opacity;

  void main() {
    float shape;
    vec3 color;
    if (style < .5) {
      float width = 1. - smoothstep(.10, .5, abs(brush.x - .5));
      shape = width * smoothstep(0., .55, brush.y) * (1. - smoothstep(.80, 1., brush.y));
      color = rainColor;
    } else if (style < 1.5) {
      float curve = .48 + .17 * sin(brush.x * 4.4);
      shape = (1. - smoothstep(.025, .32, abs(brush.y - curve))) * sin(brush.x * 3.14159);
      color = windColor;
    } else {
      vec2 point = brush * 2. - 1.;
      float petal = length(vec2(point.x, (point.y + .19 * point.x * point.x) * 1.22));
      shape = 1. - smoothstep(.59, 1., petal);
      color = windColor * (.85 + .15 * brush.y);
    }
    gl_FragColor = vec4(color, max(0., shape) * opacity);
    #include <colorspace_fragment>
  }
`;

const lightningFragment = `
  uniform float flash, bolt, where;
  varying vec2 sky;

  float zigzag(float h, float shift) {
    float segment = h * 10.;
    float stepIndex = floor(segment);
    float left = sin(stepIndex * 58.7 + shift) * .027;
    float right = sin((stepIndex + 1.) * 58.7 + shift) * .027;
    return mix(left, right, fract(segment));
  }

  void main() {
    float top = .96, bottom = .63;
    float h = (top - sky.y) / (top - bottom);
    float arc = where + zigzag(h, where * 71.) + h * .058;
    float distance = abs(sky.x - arc);
    float span = smoothstep(-.12, .04, h) * (1. - smoothstep(.62, 1., h));
    float stroke = (1. - smoothstep(.0004, .0028, distance)) * span;
    float branchDist = abs(sky.x - arc + (h - .34) * .113 + .007 * sin(30. * h));
    float branch = (1. - smoothstep(.0003, .0018, branchDist)) *
      smoothstep(.33, .44, h) * (1. - smoothstep(.59, .79, h));
    vec2 cloud = (sky - vec2(where, .83)) * vec2(3.5, 2.95);
    float horizon = smoothstep(.04, .64, sky.y);
    float flare = flash * (.022 + .094 * exp(-dot(cloud, cloud))) * horizon;
    float seamGlow = exp(-distance * distance * 18200.) * span * .17;
    float arcLight = bolt * (.81 * stroke + .49 * branch + seamGlow);
    vec3 color = mix(vec3(.61, .71, .96), vec3(.95, .93, 1.), arcLight);
    gl_FragColor = vec4(color, min(.88, flare + arcLight));
    #include <colorspace_fragment>
  }
`;

export function createWeather(scene) {
  const uniforms = {
    rain: { value: 0 }, wind: { value: 0 }, fallLength: { value: clear.fallLength },
    time: { value: 0 }, drift: { value: 0 }, aspect: { value: 1 }, travel: { value: 0 },
    rainColor: { value: clear.tint.clone() },
    windColor: { value: new THREE.Color('#d5c8cf') },
  };
  const quad = new THREE.PlaneGeometry();
  const geometry = new THREE.InstancedBufferGeometry().copy(quad);
  quad.dispose();
  const count = 730, windTrails = 36, windPetals = 26;
  geometry.instanceCount = count + windTrails + windPetals;
  const seeds = new Float32Array(geometry.instanceCount * 4);
  const kinds = new Float32Array(geometry.instanceCount);
  let salt = 17829;
  for (let i = 0; i < geometry.instanceCount; i++) {
    for (let j = 0; j < 4; j++) {
      salt = (Math.imul(salt, 1664525) + 1013904223) >>> 0;
      seeds[i * 4 + j] = salt / 4294967296;
    }
    kinds[i] = i < count ? 0 : (i < count + windTrails ? 1 : 2);
  }
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute('kind', new THREE.InstancedBufferAttribute(kinds, 1));
  const particles = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, forceSinglePass: true, depthTest: false, depthWrite: false, transparent: true,
    vertexShader: particleVertex, fragmentShader: particleFragment,
  }));
  const stormUniforms = { flash: { value: 0 }, bolt: { value: 0 }, where: { value: .3 } };
  const lightning = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial({
    uniforms: stormUniforms, depthTest: false, depthWrite: false, transparent: true,
    vertexShader: `
      varying vec2 sky;
      void main() {
        sky = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: lightningFragment,
  }));
  particles.renderOrder = 10.45;
  lightning.renderOrder = 10.46;
  particles.frustumCulled = lightning.frustumCulled = false;
  particles.visible = lightning.visible = false;
  scene.add(particles, lightning);

  let stormCharge = 0, strikeAt = firstStrike, sinceStrike = Infinity;
  let strikeCount = 0;
  const state = { rain: 0, wind: 0, flash: 0, storm: false, strike: false };
  const targetTint = new THREE.Color();
  const { lerp } = THREE.MathUtils;
  return ({ sceneIndex, mixToNext = 0, delta, hidden, frame }) => {
    const climate = climates[sceneIndex] ?? clear;
    const next = climates[(sceneIndex + 1) % climates.length] ?? climate;
    const storm = lerp(climate.storm, next.storm, mixToNext);
    state.strike = false;
    state.storm = !hidden && storm > .005;
    if (hidden) {
      stormCharge = 0;
      strikeAt = firstStrike;
      sinceStrike = Infinity;
      uniforms.rain.value = uniforms.wind.value = 0;
      state.rain = state.wind = state.flash = 0;
      particles.visible = lightning.visible = false;
      return state;
    }

    const ease = 1 - Math.exp(-8 * delta);
    state.rain = uniforms.rain.value = lerp(state.rain, lerp(climate.rain, next.rain, mixToNext), ease);
    state.wind = uniforms.wind.value = lerp(state.wind, lerp(climate.wind, next.wind, mixToNext), ease);
    uniforms.fallLength.value = lerp(uniforms.fallLength.value, lerp(climate.fallLength, next.fallLength, mixToNext), ease);
    targetTint.copy(climate.tint).lerp(next.tint, mixToNext);
    uniforms.rainColor.value.lerp(targetTint, ease);
    uniforms.time.value += delta;
    uniforms.drift.value += delta * state.wind * .33;
    uniforms.aspect.value = frame.viewWidth / frame.viewHeight;
    uniforms.travel.value = frame.progress * WORLD.totalLength;
    particles.visible = state.rain > .005 || state.wind > .005;
    particles.position.set(frame.x, frame.y, .70);
    particles.rotation.z = frame.angle;
    particles.scale.setScalar(frame.viewHeight);

    // Charge by storm strength so crossing a region boundary preserves the cadence.
    sinceStrike += delta;
    if (state.storm) {
      stormCharge += delta * storm;
      if (stormCharge >= strikeAt) {
        state.strike = true;
        sinceStrike = 0;
        strikeCount += 1;
        stormUniforms.where.value = .18 + .63 * (.5 + .5 * Math.sin(strikeCount * 7.37));
        stormCharge -= strikeAt;
        strikeAt = 3.6 + 1.2 * (.5 + .5 * Math.sin(strikeCount * 5.13));
      }
    } else if (sinceStrike >= longestStormInterval) {
      stormCharge = 0;
      strikeAt = firstStrike;
    }
    // One localized flash per strike, followed by a longer soft afterglow.
    const flash = state.storm ? storm * (1 - Math.exp(-sinceStrike * 33)) * Math.exp(-sinceStrike * 5.4) : 0;
    state.flash = stormUniforms.flash.value = flash;
    stormUniforms.bolt.value = state.storm ? storm * Math.exp(-sinceStrike * 15) : 0;
    lightning.visible = flash > .008 || stormUniforms.bolt.value > .008;
    lightning.position.set(frame.x, frame.y, .72);
    lightning.rotation.z = frame.angle;
    lightning.scale.set(frame.viewWidth, frame.viewHeight, 1);
    return state;
  };
}
