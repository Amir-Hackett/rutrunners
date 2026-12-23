// The seven items, and the odds of each by race position. Every item is snow: one spins a rival,
// one buries the ruts behind you, one clears a lane ahead of you, one buries the leaders, one
// glazes the ruts behind you into ice, one floats you over the powder without leaving a rut, and
// one rolls ahead packing a wide lane until it hits someone or ends in a heap.
// The leaders mostly draw defensive items; the back of the field draws the ones that close gaps.

export const ITEM_KINDS = {
  puck: { name: 'Slide Puck', short: 'PUCK', color: '#ffcf3a', hint: 'fires ahead and spins the first kart it hits' },
  heap: { name: 'Drift Heap', short: 'HEAP', color: '#8fd3ff', hint: 'dumps a snow heap behind you that buries the ruts' },
  plough: { name: 'Plough Blade', short: 'PLOUGH', color: '#ff7a3d', hint: 'clears a wide fast lane and spins anyone you shove' },
  squall: { name: 'Squall', short: 'SQUALL', color: '#c9a8ff', hint: 'buries every kart ahead of you in fresh powder' },
  glaze: { name: 'Glaze Pail', short: 'GLAZE', color: '#8fe3ff', hint: 'glazes the ruts behind you into slick ice' },
  shoes: { name: 'Snowshoes', short: 'SHOES', color: '#ffe08a', hint: 'float over deep powder for a few seconds, leaving no rut' },
  ball: { name: 'Snowball', short: 'BALL', color: '#ffffff', hint: 'rolls ahead, grows, packs a wide lane and spins whoever it hits' },
};

// Each kind's weight in first place and in last place; places between blend the two.
const ODDS = {
  puck: [40, 18],
  heap: [34, 4],
  plough: [4, 30],
  squall: [0, 26],
  glaze: [26, 6],
  shoes: [6, 24],
  ball: [10, 22],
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
