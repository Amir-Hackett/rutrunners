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
  // Cracks in the ice: a few random walks, drawn once into a mask.
  const cracks = new Uint8Array(snow.cols * snow.rows);
  for (let n = 0; n < 160; n += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    let c = seed % snow.cols;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    let r = seed % snow.rows;
    if (!snow.ice[r * snow.cols + c]) continue;
    let a = (seed % 628) / 100;
    for (let s = 0; s < 40; s += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      a += ((seed % 100) / 100 - 0.5) * 0.9;
      c = Math.round(c + Math.cos(a));
      r = Math.round(r + Math.sin(a));
      if (c < 0 || r < 0 || c >= snow.cols || r >= snow.rows) break;
      cracks[r * snow.cols + c] = 1;
    }
  }
  return { canvas, ctx, image, grain, cracks, sunX: sky.sunX, sunY: sky.sunY, painted: -1 };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Repaint the cells inside `b` (world bounds; the whole field on the first call). */
export function paintSnow(painter, snow, b) {
  if (painter.painted === snow.version && painter.lastBounds === b) return painter.canvas;
  const whole = painter.painted === -1 || !b;
  painter.painted = snow.version;
  painter.lastBounds = b;
  const { cols, rows, depth } = snow;
  const c0 = whole ? 0 : Math.max(0, Math.floor(b.x0 / snow.cell) - 2);
  const c1 = whole ? cols - 1 : Math.min(cols - 1, Math.ceil(b.x1 / snow.cell) + 2);
  const r0 = whole ? 0 : Math.max(0, Math.floor(b.y0 / snow.cell) - 2);
  const r1 = whole ? rows - 1 : Math.min(rows - 1, Math.ceil(b.y1 / snow.cell) + 2);
  if (c1 < c0 || r1 < r0) return painter.canvas;
  const px = painter.image.data;
  const { deep, groomed, rut, ice: iceC, iceDeep } = PALETTE;
  const sx = painter.sunX;
  const sy = painter.sunY;
  const grain = painter.grain;
  for (let r = r0; r <= r1; r += 1) {
    const up = r > 0 ? -cols : 0;
    const down = r < rows - 1 ? cols : 0;
    for (let c = c0; c <= c1; c += 1) {
      const k = r * cols + c;
      const d = depth[k];
      const gx = depth[k + (c < cols - 1 ? 1 : 0)] - depth[k - (c > 0 ? 1 : 0)];
      const gy = depth[k + down] - depth[k + up];
      // Slopes facing the sun (up-left) are bright, slopes facing away fall into blue shadow.
      let light = 1 + (gx * sx + gy * sy) * -1.25 + grain[k];
      let cr;
      let cg;
      let cb;
      const shoreK = snow.shore[k];
      if (shoreK > 0 && d < 0.12) {
        // Clear black ice: smooth bands of sheen, with dark cracks where the static pattern says,
        // blended into the snow over the last few units of shore.
        const t = Math.max(Math.min(1, d / 0.12), 1 - shoreK);
        const sheen = Math.sin((c + r * 0.6) * 0.09) * 0.5 + 0.5;
        cr = lerp(iceC[0] - 18 + sheen * 30, deep[0], t);
        cg = lerp(iceC[1] - 12 + sheen * 26, deep[1], t);
        cb = lerp(iceC[2] - 4 + sheen * 18, deep[2], t);
        if (t < 0.5 && painter.cracks[k]) {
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
  painter.ctx.putImageData(painter.image, 0, 0, c0, r0, c1 - c0 + 1, r1 - r0 + 1);
  return painter.canvas;
}

export function drawSnow(ctx, painter, snow, bounds) {
  const canvas = paintSnow(painter, snow, bounds);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, 0, 0, snow.cols * snow.cell, snow.rows * snow.cell);
}
