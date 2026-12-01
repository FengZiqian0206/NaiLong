import * as THREE from '../vendor/three.module.min.js';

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
