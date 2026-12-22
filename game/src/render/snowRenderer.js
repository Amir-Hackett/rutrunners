// Paints the snow depth grid as a lit relief: each cell's colour comes from its depth (packed
// blue ruts, lavender groomed road, white powder) and from its slope toward the low sun, so the
// grooves every kart carves show as shadowed lines in the frame.

import { PALETTE } from './palette.js';

export function createSnowPainter(snow, sky) {
  const canvas = document.createElement('canvas');
  canvas.width = snow.cols;
  canvas.height = snow.rows;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(snow.cols, snow.rows);
  const grain = new Float32Array(snow.cols * snow.rows);
  let seed = 12345;
  for (let i = 0; i < grain.length; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    grain[i] = (seed / 0x7fffffff - 0.5) * 0.05;
  }
  return { canvas, ctx, image, grain, sunX: sky.sunX, sunY: sky.sunY, painted: -1 };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function paintSnow(painter, snow) {
  if (painter.painted === snow.version) return painter.canvas;
  painter.painted = snow.version;
  const { cols, rows, depth, ice } = snow;
  const px = painter.image.data;
  const { deep, groomed, rut, ice: iceC, iceDeep } = PALETTE;
  const sx = painter.sunX;
  const sy = painter.sunY;
  const grain = painter.grain;
  for (let r = 0; r < rows; r += 1) {
    const up = r > 0 ? -cols : 0;
    const down = r < rows - 1 ? cols : 0;
    for (let c = 0; c < cols; c += 1) {
      const k = r * cols + c;
      const d = depth[k];
      const gx = depth[k + (c < cols - 1 ? 1 : 0)] - depth[k - (c > 0 ? 1 : 0)];
      const gy = depth[k + down] - depth[k + up];
      // Slopes facing the sun (up-left) are bright, slopes facing away fall into blue shadow.
      let light = 1 + (gx * sx + gy * sy) * -1.25 + grain[k];
      let cr;
      let cg;
      let cb;
      if (ice[k] && d < 0.12) {
        const t = Math.min(1, d / 0.12);
        const v = grain[k] * 6;
        cr = lerp(iceC[0], deep[0], t) + v * 30;
        cg = lerp(iceC[1], deep[1], t) + v * 30;
        cb = lerp(iceC[2], deep[2], t) + v * 20;
        if (t < 0.5 && grain[k] > 0.022) {
          cr = iceDeep[0];
          cg = iceDeep[1];
          cb = iceDeep[2];
        }
      } else if (d < 0.2) {
        const t = d / 0.2;
        cr = lerp(rut[0], groomed[0], t);
        cg = lerp(rut[1], groomed[1], t);
        cb = lerp(rut[2], groomed[2], t);
      } else {
        const t = Math.min(1, (d - 0.2) / 0.55);
        cr = lerp(groomed[0], deep[0], t);
        cg = lerp(groomed[1], deep[1], t);
        cb = lerp(groomed[2], deep[2], t);
        if (d > 1.05) light += (d - 1.05) * 0.1;
      }
      if (light < 1) {
        // Shadow goes blue, not grey.
        const s = 1 - light;
        cr -= s * 150;
        cg -= s * 120;
        cb -= s * 50;
      } else {
        const h = light - 1;
        cr += h * 60;
        cg += h * 50;
        cb += h * 30;
      }
      const o = k * 4;
      px[o] = cr;
      px[o + 1] = cg;
      px[o + 2] = cb;
      px[o + 3] = 255;
    }
  }
  painter.ctx.putImageData(painter.image, 0, 0);
  return painter.canvas;
}

export function drawSnow(ctx, painter, snow) {
  const canvas = paintSnow(painter, snow);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, 0, 0, snow.cols * snow.cell, snow.rows * snow.cell);
}
