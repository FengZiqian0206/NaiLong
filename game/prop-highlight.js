export const outlineColor = '#ffecae';
export const outlineDamping = 18;

// Both editable sprites and interactions painted into a panorama use the same
// two world-space radii, independent of their texture size or the camera zoom.
export const outlineGLSL = `
  vec4 readArt(vec2 p) {
    if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return vec4(0.);
    return texture2D(art, p);
  }
  float reachAlpha(vec2 p, vec2 size) {
    float edge = 0.;
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * .78539816;
      edge = max(edge, readArt(p + size * vec2(cos(angle), sin(angle))).a);
    }
    return edge;
  }
  float outlineRim(float alpha) {
    if (highlight <= .005 || alpha >= .99) return 0.;
    float nearEdge = reachAlpha(spriteUV, .115 / worldSize);
    float farEdge = reachAlpha(spriteUV, .25 / worldSize);
    return (1. - alpha) * highlight * max(.96 * smoothstep(.08, .8, nearEdge), .24 * smoothstep(.09, .9, farEdge));
  }`;
