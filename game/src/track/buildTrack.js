// Turns a layout into a race-ready track: the main loop and shortcut paths, a grid of distances
// to the road edges (which the snow and the tree planting read), trees placed by seed off the
// racing surface, the frozen lake and the item cache rows.

import { SNOW } from '../core/tuning.js';
import { createRandom } from '../core/seededRandom.js';
import { buildPath, nearestSample } from './splinePath.js';
import { TRACKS } from './trackLayouts.js';

const FAR = 1e9;

/** Signed distance to the nearest edge of each path family, sampled on the snow grid. */
function stampDistances(paths, cols, rows, cell) {
  const field = new Float32Array(cols * rows).fill(FAR);
  for (const path of paths) {
    for (let i = 0; i < path.count; i += 1) {
      const px = path.x[i];
      const py = path.y[i];
      const w = path.w[i];
      const reach = w + 90;
      const c0 = Math.max(0, Math.floor((px - reach) / cell));
      const c1 = Math.min(cols - 1, Math.ceil((px + reach) / cell));
      const r0 = Math.max(0, Math.floor((py - reach) / cell));
      const r1 = Math.min(rows - 1, Math.ceil((py + reach) / cell));
      for (let r = r0; r <= r1; r += 1) {
        const cy = (r + 0.5) * cell - py;
        for (let c = c0; c <= c1; c += 1) {
          const cx = (c + 0.5) * cell - px;
          const d = Math.sqrt(cx * cx + cy * cy) - w;
          const k = r * cols + c;
          if (d < field[k]) field[k] = d;
        }
      }
    }
  }
  return field;
}

export function inLake(lake, x, y) {
  if (!lake) return false;
  const dx = (x - lake.x) / lake.rx;
  const dy = (y - lake.y) / lake.ry;
  return dx * dx + dy * dy < 1;
}

function mapShortcut(main, path, def) {
  const a = nearestSample(main, path.x[0], path.y[0]).index;
  const b = nearestSample(main, path.x[path.count - 1], path.y[path.count - 1]).index;
  const sFrom = main.s[a];
  let span = main.s[b] - sFrom;
  if (span < 0) span += main.length;
  return { name: def.name, powder: def.powder, path, sFrom, span, saving: span - path.length };
}

function plantTrees(track, rng) {
  const { cols, rows, cell } = track.grid;
  const trees = [];
  const free = (x, y, gap) => trees.every((t) => (t.x - x) ** 2 + (t.y - y) ** 2 > gap * gap);
  const edge = (x, y) => {
    const c = Math.floor(x / cell);
    const r = Math.floor(y / cell);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return { road: FAR, cut: FAR };
    return { road: track.grid.roadEdge[r * cols + c], cut: track.grid.cutEdge[r * cols + c] };
  };
  // Lines of pines either side of every shortcut, so each cut reads as a gap in the forest.
  for (const cut of track.shortcuts) {
    const p = cut.path;
    for (let i = 4; i < p.count - 4; i += 5) {
      const nx = -p.ty[i];
      const ny = p.tx[i];
      for (const side of [-1, 1]) {
        const off = p.w[i] + 16 + rng.range(0, 10);
        const x = p.x[i] + nx * off * side;
        const y = p.y[i] + ny * off * side;
        const e = edge(x, y);
        if (e.road > 26 && e.cut > 10 && free(x, y, 22)) trees.push({ x, y, r: rng.range(12, 16), kind: rng.next() < 0.25 ? 1 : 0 });
      }
    }
  }
  // Then the forest at large, thinning to open banks near the road.
  for (let tries = 0; tries < 9000 && trees.length < 640; tries += 1) {
    const x = rng.range(20, track.world.w - 20);
    const y = rng.range(20, track.world.h - 20);
    const e = edge(x, y);
    if (e.road < 46 || e.cut < 22 || inLake(track.lake, x, y)) continue;
    const thin = Math.min(1, (e.road - 46) / 160);
    if (rng.next() > 0.25 + thin * 0.75) continue;
    if (free(x, y, 30)) trees.push({ x, y, r: rng.range(12, 19), kind: rng.next() < 0.2 ? 1 : 0 });
  }
  return trees;
}

// Forest margin added around every layout, so the camera never sees past the world's edge.
const MARGIN = 420;

function shift(p) {
  return { ...p, x: p.x + MARGIN, y: p.y + MARGIN };
}

export function buildTrack(index = 0, seed = 7) {
  const def = TRACKS[index];
  const main = buildPath(def.road.map(shift), true);
  const shortcuts = def.shortcuts.map((sc) => mapShortcut(main, buildPath(sc.points.map(shift), false), sc));
  const world = { w: def.world.w + MARGIN * 2, h: def.world.h + MARGIN * 2 };
  const cell = SNOW.cell;
  const cols = Math.ceil(world.w / cell);
  const rows = Math.ceil(world.h / cell);
  const track = {
    id: def.id,
    index,
    name: def.name,
    blurb: def.blurb,
    world,
    sky: def.sky,
    lake: def.lake ? shift(def.lake) : null,
    main,
    shortcuts,
    grid: {
      cols,
      rows,
      cell,
      roadEdge: stampDistances([main], cols, rows, cell),
      cutEdge: stampDistances(shortcuts.map((s) => s.path), cols, rows, cell),
    },
    caches: [],
    trees: [],
  };
  for (const at of def.caches) {
    const i = Math.round(at * (main.count - 1));
    track.caches.push(...cacheRow(main, i, 4));
  }
  def.shortcutCaches.forEach((at, k) => {
    const p = shortcuts[k].path;
    track.caches.push(...cacheRow(p, Math.round(at * (p.count - 1)), 2));
  });
  track.trees = plantTrees(track, createRandom(seed * 977 + index));
  return track;
}

function cacheRow(path, i, count) {
  const nx = -path.ty[i];
  const ny = path.tx[i];
  const out = [];
  for (let k = 0; k < count; k += 1) {
    const off = (k / (count - 1) - 0.5) * path.w[i] * (count > 2 ? 1.3 : 0.9);
    out.push({ x: path.x[i] + nx * off, y: path.y[i] + ny * off });
  }
  return out;
}
