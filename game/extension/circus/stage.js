// Local pixels are measured from the painted proscenium at (720, 270).
export const STAGE = { x: 720, y: 270, width: 360, height: 210 };
const opening = new Path2D();
opening.moveTo(88, 16);
opening.bezierCurveTo(106, 31, 154, 35, 181, 18);
opening.bezierCurveTo(204, 32, 249, 33, 276, 17);
opening.bezierCurveTo(284, 56, 306, 98, 347, 118);
opening.bezierCurveTo(343, 139, 337, 186, 336, 206);
opening.lineTo(23, 206);
opening.bezierCurveTo(24, 181, 20, 145, 14, 119);
opening.bezierCurveTo(47, 105, 75, 63, 88, 16);
opening.closePath();

// The audience stays in front of the performance, including the central aisle.
const backWall = new Path2D();
backWall.moveTo(0, 0); backWall.lineTo(360, 0); backWall.lineTo(360, 141);
for (const x of [352, 328, 305, 278, 255, 233, 204]) {
  backWall.lineTo(x, 141); backWall.quadraticCurveTo(x - 4, 140, x - 7, 145);
}
backWall.lineTo(197, 157); backWall.quadraticCurveTo(182, 154, 160, 156);
backWall.lineTo(160, 143);
for (const x of [156, 133, 108, 85, 60, 36, 9]) {
  backWall.lineTo(x, 140); backWall.quadraticCurveTo(x - 4, 139, x - 7, 144);
}
backWall.lineTo(0, 143); backWall.closePath();

export function createStage(h) {
  const layer = h.layer({ ...STAGE, z: 0.8 });
  const {ctx} = layer;
  const velvet = new Image(), atlas = new Image();
  let frame = -1, spread = 0;
  const redraw = () => paint(frame, spread);
  velvet.onload = redraw; atlas.onload = redraw;
  velvet.src = new URL('./velvet.webp', import.meta.url).href;
  atlas.src = new URL('./moon-moth.webp', import.meta.url).href;

  function paint(index, amount) {
    frame = index; spread = amount;
    // The P editor supplies the closed curtain sprite. This layer exists only
    // for the opening/closing animation and the twelve painted performance cels.
    layer.visible(index >= 0);
    if (index < 0) return;
    ctx.clearRect(0, 0, 360, 210);
    ctx.save();
    ctx.clip(opening);
    if (index >= 0 && atlas.naturalWidth) {
      ctx.save();
      ctx.clip(backWall);
      const cellW = atlas.naturalWidth / 4, cellH = atlas.naturalHeight / 3;
      const sx = index % 4 * cellW + 3, sy = Math.floor(index / 4) * cellH + 3;
      const sw = cellW - 6, sh = cellH - 6;
      // Dress the side wings with empty painted scenery at its original scale.
      const height = 136, top = 21, width = Math.round(height * sw / sh), edge = (360 - width) / 2;
      for (let x = 0; x < 360; x += 28) {
        ctx.drawImage(atlas, 118, 3, 72, sh, x, top, 29, height);
        ctx.drawImage(atlas, 118, 3, 72, 32, x, 0, 29, top);
      }
      // Feather the film gate into the larger set without stretching the actors.
      const blend = 12, unit = sw / width;
      ctx.drawImage(atlas, sx + blend * unit, sy, sw - 2 * blend * unit, sh,
        edge + blend, top, width - 2 * blend, height);
      for (let i = 0; i < blend; i++) {
        ctx.globalAlpha = (i + 1) / (blend + 1);
        ctx.drawImage(atlas, sx + i * unit, sy, unit, sh, edge + i, top, 1, height);
        ctx.drawImage(atlas, sx + sw - (i + 1) * unit, sy, unit, sh, edge + width - i - 1, top, 1, height);
      }
      ctx.globalAlpha = 1;
      const wings = ctx.createLinearGradient(0, 0, 360, 0);
      wings.addColorStop(0, '#2e1426dd'); wings.addColorStop(0.26, '#2e142622');
      wings.addColorStop(0.46, '#2e142600'); wings.addColorStop(0.54, '#2e142600');
      wings.addColorStop(0.74, '#2e142622'); wings.addColorStop(1, '#2e1426dd');
      ctx.fillStyle = wings; ctx.fillRect(0, 0, 360, 157);
      ctx.restore();
    }
    if (amount < 1) {
      // Individual vertical strips gather at slightly different rates.
      const half = 181, n = 48;
      for (let side = 0; side < 2; side++) {
        ctx.save();
        if (side) { ctx.translate(360, 0); ctx.scale(-1, 1); }
        for (let i = 0; i < n; i++) {
          const t = i / n, u = (i + 1) / n;
          const x0 = half * t * (1 - amount) - amount * 4;
          const x1 = half * u * (1 - amount) - amount * 4;
          const y0 = -5 - 4 * amount * Math.sin(t * Math.PI);
          if (velvet.naturalWidth) {
            const halfTexture = velvet.naturalWidth / 2;
            const source = side ? velvet.naturalWidth - (i + 1) * halfTexture / n : i * halfTexture / n;
            ctx.drawImage(velvet, source, 0, halfTexture / n + 0.2, velvet.naturalHeight,
              x0, y0, Math.max(0.1, x1 - x0 + 0.3), 213);
          } else {
            ctx.fillStyle = i % 4 < 2 ? '#723248' : '#4c243b';
            ctx.fillRect(x0, y0, Math.max(0.1, x1 - x0 + 0.3), 213);
          }
        }
        ctx.restore();
      }
    }
    ctx.restore();
    layer.dirty();
  }
  paint(-1, 0);
  return { paint, setBounds:({x,y,width,height})=>layer.setBounds(x,y,width,height),
    ready: () => Boolean(atlas.naturalWidth), dispose() {
    atlas.onload = velvet.onload = null;
    layer.visible(false);
  }};
}
