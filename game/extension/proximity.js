import * as THREE from '../../vendor/three.module.min.js';
import { WORLD } from '../world.js?v=20261123b';
import { outlineColor, outlineDamping, outlineGLSL } from '../prop-highlight.js';

const vertexShader = `
  uniform vec4 bounds;
  varying vec2 spriteUV, worldSize;
  void main() {
    worldSize = bounds.zw;
    vec2 offset = position.xy * (worldSize + .72);
    spriteUV = offset / worldSize + .5;
    vec2 p = bounds.xy + offset;
    float angle = p.x / ${WORLD.ringRadius};
    vec2 world = vec2(sin(angle), cos(angle)) * (${WORLD.ringRadius} + p.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, -.94, 1.);
  }`;
const fragmentShader = `
  uniform sampler2D art;
  uniform float highlight;
  uniform vec3 outlineColor;
  varying vec2 spriteUV, worldSize;
  ${outlineGLSL}
  void main() {
    float rim = outlineRim(readArt(spriteUV).a);
    if (rim < .005) discard;
    gl_FragColor = vec4(outlineColor, rim);
    #include <colorspace_fragment>
  }`;

export function createProximityGlow(scene) {
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 1);
  const cache = new Map(), visible = new Set();
  const warm = new THREE.Color(outlineColor);
  function prepare(panel, target) {
    const key = panel.index + '/' + target.id;
    let entry = cache.get(key);
    if (!entry) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(target.width);
      canvas.height = Math.ceil(target.height);
      const texture = new THREE.CanvasTexture(canvas);
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      const uniforms = {art:{value:texture}, bounds:{value:new THREE.Vector4()},
        highlight:{value:0}, outlineColor:{value:warm}};
      const material = new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader,
        transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true});
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2.2;
      scene.add(mesh);
      entry = {mesh, texture, uniforms, ctx:canvas.getContext('2d'), version:Symbol()};
      cache.set(key, entry);
    }
    if (entry.version !== target.version) {
      const c = entry.ctx;
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      c.save();
      c.fillStyle = c.strokeStyle = '#fff';
      target.paint(c);
      c.restore();
      entry.texture.needsUpdate = true;
      entry.version = target.version;
    }
    const scale = panel.pixelScale;
    entry.uniforms.bounds.value.set(panel.start+(target.x+target.width/2)*scale,
      (panel.baseline-target.y-target.height/2)*scale, target.width*scale, target.height*scale);
    entry.mesh.visible = true;
    visible.add(entry);
    return entry;
  }
  function hide(entry) {
    entry.mesh.visible = false;
    entry.uniforms.highlight.value = 0;
    visible.delete(entry);
  }
  return {
    update(panel, target, dt) {
      const selected = target ? prepare(panel, target) : null;
      for (const entry of visible) {
        const amount = entry.uniforms.highlight;
        amount.value = THREE.MathUtils.damp(amount.value, entry===selected ? 1 : 0, outlineDamping, dt);
        if (entry !== selected && amount.value < .005) hide(entry);
      }
    },
    clear() { for (const entry of visible) hide(entry); }
  };
}
