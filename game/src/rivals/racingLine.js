// The racing line the rivals aim for: across the road toward the inside of each bend, smoothed
// so it starts turning in before the apex, and a look-ahead for the sharpest bend coming up
// (each driver turns that into its own braking point from its skill).

const SMOOTH = 22;

export function buildRacingLine(path) {
  const n = path.count;
  const raw = new Float64Array(n);
  for (let i = 0; i < n; i += 1) raw[i] = Math.max(-1, Math.min(1, path.curve[i] * 140));
  const offset = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    let sum = 0;
    for (let k = -SMOOTH; k <= SMOOTH; k += 1) sum += raw[(i + k + n) % n];
    offset[i] = Math.max(-0.62, Math.min(0.62, (sum / (SMOOTH * 2 + 1)) * 1.6));
  }
  return { offset };
}

/** Highest curvature on the path within [from, to] units ahead of sample i (loops wrap). */
export function sharpestAhead(path, i, from, to) {
  const step = path.length / path.count;
  let worst = 0;
  for (let d = from; d <= to; d += step) {
    const k = path.closed ? (i + Math.round(d / step)) % path.count : Math.min(path.count - 1, i + Math.round(d / step));
    const c = Math.abs(path.curve[k]);
    if (c > worst) worst = c;
  }
  return worst;
}
