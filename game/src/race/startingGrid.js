// The starting grid: two staggered columns behind the start gate, pole on the inside. The
// player starts last, so every race begins as a chase up the ruts.

import { indexAt } from '../track/splinePath.js';

export const GRID_GAP = 38;
// The columns are staggered, so each slot is a little over half a gap behind the one before.
const STAGGER = GRID_GAP * 0.62;
const BEHIND_LINE = 36;

/** Grid slots, front to back: world position, heading and lap distance. */
export function gridSlots(track, count) {
  const main = track.main;
  const slots = [];
  for (let n = 0; n < count; n += 1) {
    const s = -BEHIND_LINE - n * STAGGER;
    const i = indexAt(main, s);
    const side = n % 2 === 0 ? -1 : 1;
    const off = side * main.w[i] * 0.36;
    slots.push({
      x: main.x[i] - main.ty[i] * off,
      y: main.y[i] + main.tx[i] * off,
      heading: Math.atan2(main.ty[i], main.tx[i]),
      s,
    });
  }
  return slots;
}
