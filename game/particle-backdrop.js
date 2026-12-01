import * as THREE from '../vendor/three.module.min.js';

export const backdropShader = `
  uniform sampler2D backdrop;
  uniform float backdropSRGB;
  #include <colorspace_pars_fragment>

  vec3 sourcePigment(vec4 clip) {
    vec4 pigment = texture2D(backdrop, clip.xy / clip.w * .5 + .5);
    return backdropSRGB > .5 ? sRGBTransferEOTF(pigment).rgb : pigment.rgb;
  }

  vec4 projectWorld(vec2 world, float depth) {
    return projectionMatrix * (modelViewMatrix * vec4(world, depth, 1.));
  }

  bool offscreen(vec4 clip, float padding) {
    vec2 margin = padding * vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
    return any(greaterThan(abs(clip.xy), vec2(clip.w) + margin));
  }
`;

export function sampleBackdrop(points, uniforms) {
  const size = new THREE.Vector2();
  let texture;

  points.onBeforeRender = renderer => {
    const target = renderer.getRenderTarget();
    if (target) size.set(target.width, target.height);
    else renderer.getDrawingBufferSize(size);

    const type = target?.texture.type ?? THREE.UnsignedByteType;
    if (!texture || texture.type !== type ||
        texture.image.width !== size.x || texture.image.height !== size.y) {
      texture?.dispose();
      texture = new THREE.FramebufferTexture(size.x, size.y);
      texture.type = type;
      texture.magFilter = texture.minFilter = THREE.LinearFilter;
      uniforms.backdrop.value = texture;
    }
    // The wash and painted strips are already drawn at this render order.
    // Capture their composite once for every cloud before drawing any points.
    uniforms.backdropSRGB.value = Number(!target && renderer.outputColorSpace === THREE.SRGBColorSpace);
    renderer.copyFramebufferToTexture(texture);
  };
}
