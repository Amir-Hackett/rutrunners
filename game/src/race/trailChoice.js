// The decision the player faces this second, priced from the snow as it lies now. On the road:
// ride the best rut in the stretch ahead, or break your own trail through the least-touched lane.
// Before a shortcut: take it as it is, plough it open (when holding a Plough Blade), or stay on
// the road and let someone else open it. Each option is a time over the same stretch, from the
// same speed rule the karts drive by.

import { ITEMS, KART, SNOW } from '../core/tuning.js';
import { depthAt, snowSpeedFactor } from '../snow/snowField.js';
import { indexAt } from '../track/splinePath.js';

const STRETCH = 300;

/** Depth under a tyre pair centred `off` units right of the path at sample i. */
function pairDepth(snow, path, i, off) {
  const nx = -path.ty[i];
  const ny = path.tx[i];
  const x = path.x[i] + nx * off;
  const y = path.y[i] + ny * off;
  return (depthAt(snow, x + nx * SNOW.tyreOffset, y + ny * SNOW.tyreOffset) + depthAt(snow, x - nx * SNOW.tyreOffset, y - ny * SNOW.tyreOffset)) / 2;
}

/** Seconds to cover `length` at the top speed the given depths allow, sample by sample. */
function timeOver(length, depths) {
  let t = 0;
  for (const d of depths) t += length / depths.length / (KART.topSpeed * snowSpeedFactor(d));
  return t;
}

function cutDepths(snow, cut) {
  const p = cut.path;
  const out = [];
  for (let i = 2; i < p.count - 2; i += 3) {
    let best = Infinity;
    for (let off = -p.w[i] * 0.6; off <= p.w[i] * 0.6; off += 4) best = Math.min(best, pairDepth(snow, p, i, off));
    out.push(best);
  }
  return out;
}

export function readChoice(race, kartId = 0) {
  const kart = race.karts[kartId];
  const tr = race.trackers[kartId];
  const track = race.track;
  const main = track.main;
  const L = main.length;
  // A shortcut whose mouth is coming up: price its three options.
  for (let c = 0; c < track.shortcuts.length; c += 1) {
    const cut = track.shortcuts[c];
    let ahead = cut.sFrom - (((tr.s % L) + L) % L);
    if (ahead < -L / 2) ahead += L;
    if (tr.onCut === c || (ahead > 0 && ahead < 520)) {
      const roadDepths = [];
      for (let s = 0; s < cut.span; s += 20) roadDepths.push(pairDepth(race.snow, main, indexAt(main, cut.sFrom + s), 0));
      const road = timeOver(cut.span, roadDepths);
      const now = timeOver(cut.path.length, cutDepths(race.snow, cut));
      const plough = cut.path.length / (KART.topSpeed * ITEMS.ploughTopMul);
      return {
        kind: 'cut',
        name: cut.name,
        distance: Math.max(0, Math.round(ahead)),
        options: [
          { label: `TAKE ${cut.name.toUpperCase()} AS IT IS`, delta: now - road },
          { label: 'PLOUGH IT OPEN', delta: plough - road, needs: 'plough', ready: kart.item === 'plough' || kart.ploughT > 0 },
          { label: 'STAY ON THE ROAD, WAIT', delta: 0 },
        ],
      };
    }
  }
  // Otherwise the road ahead: the best rut against the freshest lane.
  const rut = [];
  const fresh = [];
  for (let s = 40; s <= STRETCH; s += 20) {
    const i = indexAt(main, tr.s + s);
    let lo = Infinity;
    let hi = -Infinity;
    for (let off = -main.w[i] * 0.75; off <= main.w[i] * 0.75; off += 3) {
      const d = pairDepth(race.snow, main, i, off);
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    rut.push(lo);
    fresh.push(Math.min(hi, SNOW.powder));
  }
  const tRut = timeOver(STRETCH, rut);
  const tFresh = timeOver(STRETCH, fresh);
  const pace = (ds) => ds.reduce((a, d) => a + snowSpeedFactor(d), 0) / ds.length / snowSpeedFactor(SNOW.groomed) - 1;
  return {
    kind: 'rut',
    distance: STRETCH,
    options: [
      { label: 'RIDE THE RUT AHEAD', delta: tRut - tFresh, pace: pace(rut) },
      { label: 'BREAK YOUR OWN TRAIL', delta: 0, pace: pace(fresh) },
    ],
  };
}
