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
  uniform vec2 worldRight, worldUp;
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

  float brushHash(vec2 cell) {
    vec3 p = fract(vec3(cell.xyx) * vec3(.1031, .1030, .0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  struct Stroke {
    vec2 sampleOffset;
    float coverage;
    float tooth;
    float pigmentLoad;
  };

  Stroke stroke(vec2 direction, vec2 size, vec2 phase) {
    vec2 normal = vec2(-direction.y, direction.x);
    vec2 p = vec2(dot(worldPosition, direction), dot(worldPosition, normal)) / size + phase;
    float row = floor(p.y);
    p.x += brushHash(vec2(row, phase.y)) * 3.;
    vec2 cell = floor(p), within = fract(p);
    float seed = brushHash(cell + phase);
    float t = within.x;
    float bend = (seed - .5) * .45 * sin(t * 3.14159);
    float y = within.y - mix(.36, .61, seed) - bend;
    float head = smoothstep(.015, mix(.12, .27, seed), t);
    float tail = 1. - smoothstep(mix(.55, .79, seed), .985, t);
    float width = mix(.20, .39, seed) * head * tail;
    float irregular = .035 * sin(t * 19. + seed * 19.) + .019 * sin(t * 41. - seed * 7.);
    float feather = clamp(fwidth(y) * .65, .018, .16);
    float body = head * tail * (1. - smoothstep(width - feather, width + feather, abs(y) + irregular));
    float strands = brushHash(vec2(cell.x + cell.y * .17, floor((y + .6) * 14.)));
    float tip = smoothstep(.53, .93, t);
    float side = smoothstep(.46, .92, abs(y) / max(.05, width));
    float bristle = smoothstep(.36, .9, strands) * max(tip, side * .72);
    bristle *= 1. - smoothstep(.05, .16, feather);
    // Each mark carries the pigment sampled from its body, including a little
    // overlap at the shoulders where the paint meets the next stroke.
    vec2 anchor = direction * ((mix(.34, .62, seed) - t) * size.x) - normal * (y * size.y);
    vec2 offset = .5 * vec2(dot(anchor, worldRight) / dot(worldRight, worldRight),
      dot(anchor, worldUp) / dot(worldUp, worldUp));
    return Stroke(offset, body * mix(.76, 1., seed), bristle, mix(-.042, .059, seed));
  }

  vec3 layPaint(vec3 paint, vec3 original, Stroke mark, float strength) {
    vec3 pigment = sampleColor(mark.sampleOffset);
    float difference = length((pigment - original) * edgeWeights);
    float agreement = 1. - smoothstep(.07, .30, difference);
    float coverage = mark.coverage * strength * agreement;
    float dry = mark.tooth * min(grainAmount, 2.);
    float value = dot(pigment, lumaWeights);
    float readablePaint = smoothstep(.06, .29, value) * (1. - smoothstep(.85, 1.00, value));
    pigment += (mark.pigmentLoad + dry * .061) * readablePaint;
    return mix(paint, pigment, coverage * (1. - min(.72, .47 * dry)));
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
    float protect = max(clamp(contour * max(.55, edgeAmount), 0., 1.), highlight);
    float scale = max(.45, brushSize);
    Stroke broad = stroke(vec2(.74, .6726), vec2(2.05, .56) * scale, vec2(3.25, 8.07));
    Stroke broken = stroke(vec2(.91, -.4146), vec2(1.05, .32) * scale, vec2(8.37, 1.52));
    paint = layPaint(paint, base, broad, .82 * (1. - protect));
    paint = layPaint(paint, base, broken, .48 * (1. - protect));

    // Softly gather nearby values into larger masses without visible steps
    // in skies or losing the small, bright cores of lamps and particles.
    float value = dot(paint, lumaWeights);
    float band = value * 13.;
    float grouped = (floor(band) + smoothstep(.16, .84, fract(band))) / 13.;
    float mids = smoothstep(.06, .22, value) * (1. - smoothstep(.78, 1.03, value));
    paint += (grouped - value) * mids * mix(.67, .25, contour) * toneAmount;
    paint = max(vec3(0.), mix(base, paint, paintAmount));

    gl_FragColor = vec4(paint * paint, 1.);
    #include <colorspace_fragment>
  }`;

export function createPainterlyPass(renderer, onEnabledChange, preview = false) {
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
    const value = preview && key === 'paintAmount' ? 100 : saved?.[key];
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
