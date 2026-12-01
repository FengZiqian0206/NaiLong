import * as THREE from '../vendor/three.module.min.js';
import { spaceWarpFragment } from './space-warp.js?v=20261202-surface-flow';

// Keep reading the values saved by the former editor tab on this browser.
function readPaintSettings() {
  let saved;
  try { saved = JSON.parse(window.localStorage.getItem('nailong-paint-settings')); }
  catch { /* Use the default look when storage is unavailable. */ }
  const percent = (key, fallback, min = 0, max = 200) =>
    (Number.isFinite(saved?.[key]) ? THREE.MathUtils.clamp(saved[key], min, max) : fallback) / 100;
  return {
    paintAmount: percent('paintAmount', 25, 0, 100),
    brushSize: percent('brushSize', 85, 35, 250),
    edgeAmount: percent('edgeAmount', 90),
    toneAmount: percent('toneAmount', 75),
    grainAmount: percent('grainAmount', 65),
  };
}

const fragmentShader = `
  uniform sampler2D worldColor;
  uniform vec2 pixelSize;
  uniform float brushScale, strokeVisibility;
  uniform float paintAmount, brushSize, edgeAmount, toneAmount, grainAmount;
  uniform vec2 worldRight, worldUp;
  uniform vec3 playerFocus;
  varying vec2 sampleUV;
  varying vec2 worldPosition;

  #ifdef HAS_SPACE_WARP
  ${spaceWarpFragment}
  #endif

  const vec3 lumaWeights = vec3(.2126, .7152, .0722);
  const vec3 edgeWeights = vec3(.40, .85, .40);
  vec2 colorUV;

  vec2 worldToUV(vec2 offset) {
    return .5 * vec2(dot(offset, worldRight) / dot(worldRight, worldRight),
      dot(offset, worldUp) / dot(worldUp, worldUp));
  }

  vec3 sampleColor(vec2 offset) {
    // Work in a perceptual approximation so dark scenes keep their color edges.
    return sqrt(max(texture2D(worldColor, colorUV + offset).rgb, vec3(0.)));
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
    return Stroke(worldToUV(anchor), body * mix(.76, 1., seed), bristle, mix(-.042, .059, seed));
  }

  vec3 layPaint(vec3 paint, vec3 original, Stroke mark, float strength) {
    vec3 pigment = sampleColor(mark.sampleOffset);
    float difference = length((pigment - original) * edgeWeights);
    float agreement = 1. - smoothstep(.07, .30, difference);
    float coverage = mark.coverage * strength * agreement;
    float dry = mark.tooth * grainAmount;
    float value = dot(pigment, lumaWeights);
    float readablePaint = smoothstep(.06, .29, value) * (1. - smoothstep(.85, 1.00, value));
    pigment += (mark.pigmentLoad + dry * .061) * readablePaint;
    return mix(paint, pigment, coverage * (1. - min(.72, .47 * dry)));
  }

  vec3 finishPaint(vec3 original) {
    vec3 base = sqrt(max(original, vec3(0.)));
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
    if (strokeVisibility > 0.) {
      float protect = max(clamp(contour * max(.55, edgeAmount), 0., 1.), highlight);
      float scale = max(.45, brushSize);
      Stroke broad = stroke(vec2(.74, .6726), vec2(2.05, .56) * scale, vec2(3.25, 8.07));
      Stroke broken = stroke(vec2(.91, -.4146), vec2(1.05, .32) * scale, vec2(8.37, 1.52));
      float strokes = (1. - protect) * strokeVisibility;
      paint = layPaint(paint, base, broad, .82 * strokes);
      paint = layPaint(paint, base, broken, .48 * strokes);
    }

    // Softly gather nearby values into larger masses without visible steps
    // in skies or losing the small, bright cores of lamps and particles.
    float value = dot(paint, lumaWeights);
    float band = value * 13.;
    float grouped = (floor(band) + smoothstep(.16, .84, fract(band))) / 13.;
    float mids = smoothstep(.06, .22, value) * (1. - smoothstep(.78, 1.03, value));
    paint += (grouped - value) * mids * mix(.67, .25, contour) * toneAmount;
    // Preserve the small silhouette even with a strong stored paint preset.
    float strength = paintAmount;
    if (playerFocus.z > 0.) {
      vec2 offset = (worldPosition - playerFocus.xy) / playerFocus.z;
      strength *= mix(.22, 1., smoothstep(2.4, 6.0, dot(offset, offset)));
    }
    paint = max(vec3(0.), mix(base, paint, strength));
    return paint * paint;
  }

  void main() {
    colorUV = sampleUV;
    vec2 split = vec2(0.);
    #ifdef HAS_SPACE_WARP
    if (spaceWarpCount > 0) {
      vec4 warp = spaceWarpOffset(worldPosition);
      float clear = playerFocus.z > 0.
        ? smoothstep(1.65, 3.6, length(worldPosition - playerFocus.xy) / playerFocus.z) : 1.;
      vec2 viewportEdge = min(sampleUV, 1. - sampleUV);
      clear *= smoothstep(0., .028, min(viewportEdge.x, viewportEdge.y));
      colorUV += worldToUV(warp.xy) * clear;
      split = worldToUV(warp.zw) * clear;
    }
    #endif
    vec3 original = texture2D(worldColor, colorUV).rgb;
    vec3 color = original;
    if (paintAmount > 0.) color = finishPaint(original);
    #ifdef HAS_SPACE_WARP
    if (dot(split, split) > 1e-10) {
      // Split the sampled picture locally, retaining its existing lighting.
      color.r += texture2D(worldColor, colorUV + split).r - original.r;
      color.b += texture2D(worldColor, colorUV - split).b - original.b;
    }
    #endif
    gl_FragColor = vec4(max(vec3(0.), color), 1.);
    #include <colorspace_fragment>
  }`;

export function createPainterlyPass(renderer, { spaceWarp, paintEnabled = true } = {}) {
  const settings = readPaintSettings();
  if (!paintEnabled) settings.paintAmount = 0;
  if (!settings.paintAmount && !spaceWarp) return null;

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
    strokeVisibility: { value: 1 },
    worldOrigin: { value: new THREE.Vector2() },
    worldRight: { value: new THREE.Vector2() },
    worldUp: { value: new THREE.Vector2() },
    playerFocus: { value: new THREE.Vector3() },
    ...spaceWarp?.uniforms,
  };
  for (const [key, value] of Object.entries(settings)) uniforms[key] = { value };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    blending: THREE.NoBlending,
    defines: spaceWarp ? { HAS_SPACE_WARP: 1 } : {},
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
    paintEnabled: settings.paintAmount > 0,
    resize() {
      renderer.getDrawingBufferSize(buffer);
      const width = Math.max(1, buffer.x), height = Math.max(1, buffer.y);
      target.setSize(width, height);
      uniforms.pixelSize.value.set(1 / width, 1 / height);
    },
    render(scene, camera, focus, radius = 0) {
      if (!settings.paintAmount && !spaceWarp?.uniforms.spaceWarpCount.value) {
        renderer.render(scene, camera);
        return;
      }
      const c = Math.cos(camera.rotation.z), s = Math.sin(camera.rotation.z);
      const halfWidth = (camera.right - camera.left) / 2, halfHeight = (camera.top - camera.bottom) / 2;
      uniforms.worldOrigin.value.set(camera.position.x, camera.position.y);
      uniforms.worldRight.value.set(c * halfWidth, s * halfWidth);
      uniforms.worldUp.value.set(-s * halfHeight, c * halfHeight);
      const localHalfHeight = Math.max(14, 20 * halfHeight / halfWidth);
      const distanceFade = THREE.MathUtils.smoothstep(halfHeight - localHalfHeight, 6, 61);
      if (focus && distanceFade < .9) uniforms.playerFocus.value.set(focus.x, focus.y, radius);
      else uniforms.playerFocus.value.z = 0;
      const localScale = 1 - .19 * THREE.MathUtils.smoothstep(halfHeight, 14, 28);
      uniforms.brushScale.value = Math.max(.75, buffer.y / 720) * THREE.MathUtils.lerp(localScale, .44, distanceFade);
      uniforms.strokeVisibility.value = 1 - distanceFade;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(finish, screenCamera);
    },
  };
}
