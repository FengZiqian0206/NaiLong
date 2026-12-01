import * as THREE from '../vendor/three.module.min.js';
import { PANELS, worldAt } from './scenes.js?v=20261127e';

const tints = ['#ffd091', '#88c8ff', '#df9ffc', '#ff8b76', '#72d5e8', '#edb7f6'];
// Each sketch uses a panel's tangent and inward radius as its two axes.
const paths = [
  [[0, 1], [-.055, .85], [.025, .71], [.06, .56], [-.10, .39], [-.03, .20], [0, 0]],
  [[0, 1], [-.01, .78], [-.16, .72], [-.14, .55], [.03, .44], [.045, .20], [0, 0]],
  [[0, 1], [.02, .84], [.16, .64], [.07, .51], [-.09, .43], [-.05, .21], [0, 0]],
  [[0, 1], [.015, .83], [.085, .63], [.03, .49], [-.12, .33], [-.01, .17], [0, 0]],
  [[0, 1], [.075, .78], [.17, .69], [.08, .56], [-.035, .51], [-.11, .28], [0, 0]],
  [[0, 1], [-.04, .85], [-.13, .66], [-.11, .56], [.12, .47], [.06, .24], [0, 0]],
];

export function createFinishThreads(scene) {
  const progress = { value: 0 };
  const positions = [], coords = [], colors = [], timings = [], indices = [];
  const segments = 96;

  function addStroke(curve, color, start, end, width, strength, phase) {
    const points = curve.getSpacedPoints(segments);
    let base = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const point = points[i], before = points[Math.max(0, i - 1)], after = points[Math.min(segments, i + 1)];
      const dx = after.x - before.x, dy = after.y - before.y;
      const ripple = .84 + .11 * Math.sin(t * 42 + phase) + .07 * Math.sin(t * 87 - phase);
      const halfWidth = width * ripple / Math.hypot(dx, dy);
      for (const side of [-1, 1]) {
        positions.push(point.x - side * dy * halfWidth, point.y + side * dx * halfWidth, -1.1);
        coords.push(t, side);
        colors.push(color.r, color.g, color.b);
        timings.push(start, end, strength);
      }
      if (i < segments) indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      base += 2;
    }
  }

  PANELS.forEach((panel, index) => {
    const anchor = worldAt(panel.start + panel.length / 2, -1.8);
    const radius = Math.hypot(anchor.x, anchor.y);
    const color = new THREE.Color(tints[index]);
    const curve = new THREE.CatmullRomCurve3(paths[index].map(([tangent, radial]) =>
      new THREE.Vector3(anchor.x * radial + anchor.tx * radius * tangent,
        anchor.y * radial + anchor.ty * radius * tangent, 0)));
    const start = index * .026, end = .89 + (index % 3) * .026;
    addStroke(curve, color, start, end, 3.9, 1, index);

    const split = .24 + (index % 3) * .06, rejoin = .70 + (index % 2) * .08;
    const branchPoints = [curve.getPointAt(split)];
    const spread = (index % 2 ? -1 : 1) * (10 + index * 1.2);
    for (const fraction of [.27, .6]) {
      const point = curve.getPointAt(THREE.MathUtils.lerp(split, rejoin, fraction));
      point.x += anchor.tx * spread * Math.sin(fraction * Math.PI);
      point.y += anchor.ty * spread * Math.sin(fraction * Math.PI);
      branchPoints.push(point);
    }
    branchPoints.push(curve.getPointAt(rejoin));
    addStroke(new THREE.CatmullRomCurve3(branchPoints), color,
      THREE.MathUtils.lerp(start, end, split), THREE.MathUtils.lerp(start, end, rejoin), 2.2, .61, index + 3);
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('timing', new THREE.Float32BufferAttribute(timings, 3));
  geometry.setIndex(indices);
  const strokes = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { progress }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 tint, timing;
      varying vec2 brush;
      varying vec3 pigment, growth;
      void main() {
        brush=uv; pigment=tint; growth=timing;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float progress;
      varying vec2 brush;
      varying vec3 pigment, growth;
      void main() {
        float extent=clamp((progress-growth.x)/(growth.y-growth.x),0.,1.);
        float front=extent-brush.x;
        float reveal=smoothstep(-.004,.021,front)*smoothstep(0.,.015,extent);
        float edge=abs(brush.y+.042*sin(brush.x*141.)+.018*sin(brush.x*321.));
        float halo=exp(-edge*edge*4.7)*(1.-smoothstep(.53,1.,edge));
        float core=1.-smoothstep(.092,.26,edge);
        float dry=.87+.13*sin(brush.y*62.+sin(brush.x*68.));
        float head=(1.-smoothstep(.004,.055,front))*(1.-smoothstep(.92,1.,extent));
        vec3 light=mix(pigment,vec3(1.,.975,.925),core*.9+head*.08);
        float root=smoothstep(0.,.019,brush.x);
        float dense=halo*(.26+head*.18)+core*dry*.75;
        gl_FragColor=vec4(light,reveal*root*dense*growth.z);
        #include <colorspace_fragment>
      }`,
  }));
  strokes.renderOrder = 6;

  const center = new THREE.Mesh(new THREE.CircleGeometry(24, 48), new THREE.ShaderMaterial({
    uniforms: { progress }, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 ringUV;
      void main() {
        ringUV=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float progress;
      varying vec2 ringUV;
      void main() {
        float merge=smoothstep(.82,1.,progress);
        vec2 point=ringUV;
        float dist=length(point)*(1.04+.065*sin(point.x*29.+point.y*19.));
        float haze=exp(-dist*dist*8.)*(1.-smoothstep(.62,1.,dist));
        float spark=exp(-dist*dist*116.);
        gl_FragColor=vec4(mix(vec3(.79,.68,.96),vec3(1.,.951,.81),spark),
          merge*(haze*.44+spark*.50));
        #include <colorspace_fragment>
      }`,
  }));
  center.position.z = -1.05;
  center.renderOrder = 7;
  scene.add(strokes, center);

  function update(value) {
    progress.value = THREE.MathUtils.clamp(value, 0, 1);
    strokes.visible = progress.value > 0;
    center.visible = progress.value > .82;
  }
  update(0);
  return { update };
}
