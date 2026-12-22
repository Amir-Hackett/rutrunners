// The snow every kart drives through: a grid of depths over the whole world. Groomed road starts
// shallow, shortcuts start as powder, the banks are deep and the lake is bare ice. Each tyre packs
// the cells it rolls over, so the karts carve ruts that the karts behind can ride. Fresh snow drifts
// back in slowly, so a rut lasts a lap or two. Items add snow (a heap, a squall) or strip it away
// (the plough).

import { SNOW } from '../core/tuning.js';
import { inLake } from '../track/buildTrack.js';

function smooth(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function createSnowField(track) {
  const { cols, rows, cell, roadEdge, cutEdge } = track.grid;
  const base = new Float32Array(cols * rows);
  const ice = new Uint8Array(cols * rows);
  // How far inside the lake shore each cell is (0 on land, 1 a few units in), for a smooth edge.
  const shore = new Float32Array(cols * rows);
  const lake = track.lake;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = r * cols + c;
      const x = (c + 0.5) * cell;
      const y = (r + 0.5) * cell;
      if (lake) {
        const q = Math.hypot((x - lake.x) / lake.rx, (y - lake.y) / lake.ry);
        shore[k] = Math.max(0, Math.min(1, ((1 - q) * Math.min(lake.rx, lake.ry)) / 7 + 0.5));
      }
      if (inLake(track.lake, x, y)) {
        ice[k] = 1;
        // A thin drift of snow along the shore line softens the step from ice to bank.
        base[k] = SNOW.ice + (1 - shore[k]) * 0.3;
        continue;
      }
      const road = roadEdge[k];
      const cut = cutEdge[k];
      // Groomed corduroy: fine ridges running along the road, which the tyres flatten into ruts.
      const cord = road < -3 ? 0.03 * Math.sin(road * 0.62) : 0;
      let depth = SNOW.groomed + cord + (SNOW.bank - SNOW.groomed) * smooth(road / 12);
      if (road > 70) depth = SNOW.bank + (SNOW.deepBank - SNOW.bank) * smooth((road - 70) / 60);
      if (cut < 6 && road > 0) {
        const powder = nearestCutPowder(track, x, y);
        depth = powder + (Math.max(depth, SNOW.bank) - powder) * smooth(cut / 6);
      }
      base[k] = depth;
    }
  }
  return {
    cols,
    rows,
    cell,
    base,
    ice,
    shore,
    depth: Float32Array.from(base),
    band: 0,
    version: 0,
  };
}

function nearestCutPowder(track, x, y) {
  let best = SNOW.powder;
  let bestD = Infinity;
  for (const cut of track.shortcuts) {
    const p = cut.path;
    for (let i = 0; i < p.count; i += 3) {
      const d = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = cut.powder;
      }
    }
  }
  return best;
}

/** Depth under a world point (bilinear between cells). */
export function depthAt(snow, x, y) {
  const fx = x / snow.cell - 0.5;
  const fy = y / snow.cell - 0.5;
  const c = Math.floor(fx);
  const r = Math.floor(fy);
  if (c < 0 || r < 0 || c >= snow.cols - 1 || r >= snow.rows - 1) return SNOW.deepBank;
  const tx = fx - c;
  const ty = fy - r;
  const k = r * snow.cols + c;
  const d = snow.depth;
  const top = d[k] + (d[k + 1] - d[k]) * tx;
  const bottom = d[k + snow.cols] + (d[k + snow.cols + 1] - d[k + snow.cols]) * tx;
  return top + (bottom - top) * ty;
}

export function isIce(snow, x, y) {
  const c = Math.floor(x / snow.cell);
  const r = Math.floor(y / snow.cell);
  if (c < 0 || r < 0 || c >= snow.cols || r >= snow.rows) return false;
  return snow.ice[r * snow.cols + c] === 1;
}

/** Scale depth in a disc by `keep` (0 clears it, 1 leaves it). */
export function packDisc(snow, x, y, radius, keep) {
  const { cols, rows, cell, depth } = snow;
  const c0 = Math.max(0, Math.floor((x - radius) / cell));
  const c1 = Math.min(cols - 1, Math.floor((x + radius) / cell));
  const r0 = Math.max(0, Math.floor((y - radius) / cell));
  const r1 = Math.min(rows - 1, Math.floor((y + radius) / cell));
  const rr = radius * radius;
  for (let r = r0; r <= r1; r += 1) {
    const dy = (r + 0.5) * cell - y;
    for (let c = c0; c <= c1; c += 1) {
      const dx = (c + 0.5) * cell - x;
      if (dx * dx + dy * dy > rr) continue;
      depth[r * cols + c] *= keep;
    }
  }
}

/** Pile snow onto a disc, highest in the middle. */
export function heapDisc(snow, x, y, radius, amount) {
  const { cols, rows, cell, depth, ice } = snow;
  const c0 = Math.max(0, Math.floor((x - radius) / cell));
  const c1 = Math.min(cols - 1, Math.floor((x + radius) / cell));
  const r0 = Math.max(0, Math.floor((y - radius) / cell));
  const r1 = Math.min(rows - 1, Math.floor((y + radius) / cell));
  for (let r = r0; r <= r1; r += 1) {
    const dy = (r + 0.5) * cell - y;
    for (let c = c0; c <= c1; c += 1) {
      const dx = (c + 0.5) * cell - x;
      const f = 1 - Math.sqrt(dx * dx + dy * dy) / radius;
      if (f <= 0) continue;
      const k = r * cols + c;
      const add = amount * smooth(f * 1.6) * (ice[k] ? 0.6 : 1);
      depth[k] = Math.min(SNOW.maxDragDepth, depth[k] + add);
    }
  }
}

/** One tyre pair rolling `distance` units: packs two grooves under the wheels. */
export function rollTyres(snow, x, y, heading, distance, spread = 1) {
  const keep = Math.exp(-SNOW.pack * distance);
  const nx = -Math.sin(heading) * SNOW.tyreOffset * spread;
  const ny = Math.cos(heading) * SNOW.tyreOffset * spread;
  packDisc(snow, x + nx, y + ny, SNOW.tyreRadius * spread, keep);
  packDisc(snow, x - nx, y - ny, SNOW.tyreRadius * spread, keep);
}

/** Fresh snow drifts back toward each cell's base depth; one band of rows a step keeps it cheap. */
export function refillSnow(snow, dt) {
  const { cols, rows, base, depth } = snow;
  const bands = SNOW.refillBands;
  const rate = 1 - Math.exp(-SNOW.refill * dt * bands);
  const band = snow.band;
  snow.band = (band + 1) % bands;
  for (let r = band; r < rows; r += bands) {
    const row = r * cols;
    for (let c = 0; c < cols; c += 1) {
      const k = row + c;
      const gap = base[k] - depth[k];
      if (gap > 0.002) depth[k] += gap * rate;
      else if (gap < -0.002) depth[k] += gap * rate * 0.5;
    }
  }
  snow.version += 1;
}

/** Speed cap from the depth under the wheels. */
export function snowSpeedFactor(depth) {
  const d = Math.max(0, Math.min(SNOW.maxDragDepth, depth));
  return 1 - SNOW.drag * d;
}
