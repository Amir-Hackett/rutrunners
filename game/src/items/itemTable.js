// The four items, and the odds of each by race position. Every item is snow: one spins a rival,
// one buries the ruts behind you, one clears a lane ahead of you and one buries the leaders.
// The leaders mostly draw defensive items; the back of the field draws the ones that close gaps.

export const ITEM_KINDS = {
  puck: { name: 'Slide Puck', short: 'PUCK', color: '#ffcf3a', hint: 'fires ahead and spins the first kart it hits' },
  heap: { name: 'Drift Heap', short: 'HEAP', color: '#8fd3ff', hint: 'dumps a snow heap behind you that buries the ruts' },
  plough: { name: 'Plough Blade', short: 'PLOUGH', color: '#ff7a3d', hint: 'clears a wide fast lane and spins anyone you shove' },
  squall: { name: 'Squall', short: 'SQUALL', color: '#c9a8ff', hint: 'buries every kart ahead of you in fresh powder' },
};

// Each kind's weight in first place and in last place; places between blend the two.
const ODDS = {
  puck: [52, 24],
  heap: [44, 6],
  plough: [4, 38],
  squall: [0, 32],
};

/** Draw an item for a kart at `place` (1-based) of `field` karts. */
export function rollItem(rng, place, field) {
  const t = field > 1 ? (place - 1) / (field - 1) : 0;
  const kinds = Object.keys(ODDS);
  const weights = kinds.map((k) => ODDS[k][0] + (ODDS[k][1] - ODDS[k][0]) * t);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng.next() * total;
  for (let i = 0; i < kinds.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return kinds[i];
  }
  return kinds[kinds.length - 1];
}
