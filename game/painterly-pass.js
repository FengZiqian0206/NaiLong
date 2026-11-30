import * as THREE from '../vendor/three.module.min.js';

export const paintControls = [
  { key: 'paintAmount', label: 'Filter strength', min: 0, max: 100 },
  { key: 'brushSize', label: 'Brush size', min: 35, max: 250 },
  { key: 'edgeAmount', label: 'Contour definition', min: 0, max: 200 },
  { key: 'toneAmount', label: 'Color grouping', min: 0, max: 200 },
  { key: 'grainAmount', label: 'Pigment grain', min: 0, max: 200 },
];
const storageKey = 'nailong-paint-settings';
const defaults = Object.fromEntries(paintControls.map(({ key }) => [key, key === 'paintAmount' ? 0 : 100]));

const fragmentShader = `
  uniform sampler2D worldColor;
  uniform vec2 pixelSize;
  uniform float brushScale;
  uniform float paintAmount, brushSize, edgeAmount, toneAmount, grainAmount;
  varying vec2 sampleUV;
  varying vec2 worldPosition;

  const vec3 lumaWeights = vec3(.2126, .7152, .0722);
  const vec3 edgeWeights = vec3(.40, .85, .40);

  vec3 sampleColor(vec2 offset) {
    // Work in a perceptual approximation so dark scenes keep their color edges.
    return sqrt(max(texture2D(worldColor, sampleUV + offset).rgb, vec3(0.)));
  }

  void collectSector(vec3 a, vec3 b, vec3 c, vec3 d, inout vec4 total) {
    vec3 mean = (a + b + c + d) * .25;
    vec3 variance = max((a*a + b*b + c*c + d*d) * .25 - mean*mean, vec3(0.));
    float spread = .0024 + dot(variance, edgeWeights);
    float weight = .00001 / (spread * spread);
    total += vec4(mean * weight, weight);
  }

  void main() {
    vec3 base = sampleColor(vec2(0.));
    // Stretch the paint strokes in a slowly varying direction. The pattern
    // follows the world, including when the camera turns around the ring.
    float grainAngle = .28 + .33 * sin(dot(worldPosition, vec2(.35, .14)));
    vec2 along = vec2(cos(grainAngle), sin(grainAngle));
    vec2 across = vec2(-along.y, along.x);
    vec2 brushX = along * pixelSize * brushScale * brushSize * 6.5;
    vec2 brushY = across * pixelSize * brushScale * brushSize * 3.6;
    vec3 east = sampleColor(brushX), west = sampleColor(-brushX);
    vec3 north = sampleColor(brushY), south = sampleColor(-brushY);
    vec4 sectors = vec4(0.);
    collectSector(base, east, north, sampleColor(brushX + brushY), sectors);
    collectSector(base, west, north, sampleColor(-brushX + brushY), sectors);
    collectSector(base, west, south, sampleColor(-brushX - brushY), sectors);
    collectSector(base, east, south, sampleColor(brushX - brushY), sectors);

    vec2 fineStep = pixelSize * brushScale * 1.35;
    vec3 right = sampleColor(vec2(fineStep.x, 0.)), left = sampleColor(vec2(-fineStep.x, 0.));
    vec3 top = sampleColor(vec2(0., fineStep.y)), bottom = sampleColor(vec2(0., -fineStep.y));
    vec3 detail = base - (right + left + top + bottom) * .25;
    float contour = smoothstep(.105, .36, max(length((right - left) * edgeWeights),
      max(length((top - bottom) * edgeWeights), 2.2 * length(detail * edgeWeights))));
    float highlight = smoothstep(.69, .96, max(base.r, max(base.g, base.b))) *
      smoothstep(.007, .06, dot(detail, lumaWeights));
    vec3 paint = mix(base, sectors.rgb / sectors.a, mix(.86, .12, max(min(1., contour * edgeAmount), highlight)));
    paint += clamp(detail, -.10, .10) * (.10 + .29 * contour) * edgeAmount;

    // Softly gather nearby values into larger masses without visible steps
    // in skies or losing the small, bright cores of lamps and particles.
    float value = dot(paint, lumaWeights);
    float band = value * 13.;
    float grouped = (floor(band) + smoothstep(.16, .84, fract(band))) / 13.;
    float mids = smoothstep(.06, .22, value) * (1. - smoothstep(.78, 1.03, value));
    paint += (grouped - value) * mids * mix(.67, .25, contour) * toneAmount;
    float pigment = sin(dot(worldPosition, vec2(4.3, 26.))) * sin(dot(worldPosition, vec2(9., -7.)));
    paint = max(vec3(0.), paint + pigment * .006 * mids * (1. - .7 * contour) * grainAmount);
    paint = mix(base, paint, paintAmount);

    gl_FragColor = vec4(paint * paint, 1.);
    #include <colorspace_fragment>
  }`;

export function createPainterlyPass(renderer, onEnabledChange) {
  const supportsHalfFloat = renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float');
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    colorSpace: THREE.LinearSRGBColorSpace,
  });
  const buffer = new THREE.Vector2();
  const uniforms = {
    worldColor: { value: target.texture },
    pixelSize: { value: new THREE.Vector2() },
    brushScale: { value: 1 },
    worldOrigin: { value: new THREE.Vector2() },
    worldRight: { value: new THREE.Vector2() },
    worldUp: { value: new THREE.Vector2() },
  };
  const values = {};
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); }
  catch { /* Use defaults when browser storage cannot be read. */ }
  for (const { key, min, max } of paintControls) {
    const value = saved?.[key];
    values[key] = Number.isFinite(value) ? THREE.MathUtils.clamp(value, min, max) : defaults[key];
    uniforms[key] = { value: values[key] / 100 };
  }
  function setValues(changes) {
    const wasEnabled = values.paintAmount > 0;
    for (const { key, min, max } of paintControls) {
      const value = changes[key];
      if (!Number.isFinite(value)) continue;
      values[key] = THREE.MathUtils.clamp(value, min, max);
      uniforms[key].value = values[key] / 100;
    }
    try { localStorage.setItem(storageKey, JSON.stringify(values)); }
    catch { /* Settings still apply in this tab. */ }
    const enabled = values.paintAmount > 0;
    if (enabled !== wasEnabled) {
      if (!enabled) target.setSize(1, 1);
      onEnabledChange?.();
    }
  }
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    blending: THREE.NoBlending,
    vertexShader: `
      uniform vec2 worldOrigin, worldRight, worldUp;
      varying vec2 sampleUV;
      varying vec2 worldPosition;
      void main() {
        sampleUV = position.xy * .5 + .5;
        worldPosition = worldOrigin + position.x * worldRight + position.y * worldUp;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const screen = new THREE.Mesh(geometry, material);
  screen.frustumCulled = false;
  const finish = new THREE.Scene();
  finish.add(screen);
  const screenCamera = new THREE.Camera();

  return {
    controls: paintControls,
    get enabled() { return values.paintAmount > 0; },
    getValues: () => ({ ...values }),
    setValues,
    reset: () => setValues(defaults),
    resize() {
      renderer.getDrawingBufferSize(buffer);
      const width = Math.max(1, buffer.x), height = Math.max(1, buffer.y);
      target.setSize(width, height);
      uniforms.pixelSize.value.set(1 / width, 1 / height);
    },
    render(scene, camera) {
      if (!values.paintAmount) {
        renderer.render(scene, camera);
        return;
      }
      const c = Math.cos(camera.rotation.z), s = Math.sin(camera.rotation.z);
      const halfWidth = (camera.right - camera.left) / 2, halfHeight = (camera.top - camera.bottom) / 2;
      uniforms.worldOrigin.value.set(camera.position.x, camera.position.y);
      uniforms.worldRight.value.set(c * halfWidth, s * halfWidth);
      uniforms.worldUp.value.set(-s * halfHeight, c * halfHeight);
      uniforms.brushScale.value = Math.max(.75, buffer.y / 720) * (1 - .19 * THREE.MathUtils.smoothstep(halfHeight, 14, 28));
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(finish, screenCamera);
    },
  };
}
