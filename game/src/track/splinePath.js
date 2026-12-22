// Smooth paths through control points: a closed loop for the main road and open runs for the
// shortcuts. Each path is resampled every few units into flat arrays (position, tangent, left
// normal, half width, distance along), which the lap tracker, the snow and the rivals all read.

const SAMPLE = 6;
// Points per spline segment before resampling to even spacing.
const DENSE = 48;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function denseSamples(points, closed) {
  const out = [];
  const n = points.length;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i += 1) {
    const at = (k) => (closed ? points[(k + n) % n] : points[Math.max(0, Math.min(n - 1, k))]);
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let j = 0; j < DENSE; j += 1) {
      const t = j / DENSE;
      out.push({ x: catmull(p0.x, p1.x, p2.x, p3.x, t), y: catmull(p0.y, p1.y, p2.y, p3.y, t), w: catmull(p0.w, p1.w, p2.w, p3.w, t) });
    }
  }
  if (!closed) out.push({ ...points[n - 1] });
  return out;
}

/** Resample control points into an evenly spaced path. */
export function buildPath(points, closed) {
  const dense = denseSamples(points, closed);
  if (closed) dense.push(dense[0]);
  const xs = [];
  const ys = [];
  const ws = [];
  let carried = 0;
  xs.push(dense[0].x);
  ys.push(dense[0].y);
  ws.push(dense[0].w);
  for (let i = 1; i < dense.length; i += 1) {
    const a = dense[i - 1];
    const b = dense[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    let along = SAMPLE - carried;
    while (along <= seg) {
      const t = along / seg;
      xs.push(a.x + (b.x - a.x) * t);
      ys.push(a.y + (b.y - a.y) * t);
      ws.push(a.w + (b.w - a.w) * t);
      along += SAMPLE;
    }
    carried = seg - (along - SAMPLE);
  }
  if (closed) {
    // Drop a last sample that sits on top of the first.
    const last = xs.length - 1;
    if (Math.hypot(xs[last] - xs[0], ys[last] - ys[0]) < SAMPLE * 0.5) {
      xs.pop();
      ys.pop();
      ws.pop();
    }
  } else {
    const end = points[points.length - 1];
    xs.push(end.x);
    ys.push(end.y);
    ws.push(end.w);
  }
  const count = xs.length;
  const path = {
    closed,
    count,
    x: Float64Array.from(xs),
    y: Float64Array.from(ys),
    w: Float64Array.from(ws),
    tx: new Float64Array(count),
    ty: new Float64Array(count),
    s: new Float64Array(count),
    curve: new Float64Array(count),
    length: 0,
  };
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    const prev = closed ? (i - 1 + count) % count : Math.max(0, i - 1);
    const next = closed ? (i + 1) % count : Math.min(count - 1, i + 1);
    const dx = path.x[next] - path.x[prev];
    const dy = path.y[next] - path.y[prev];
    const len = Math.hypot(dx, dy) || 1;
    path.tx[i] = dx / len;
    path.ty[i] = dy / len;
    if (i > 0) total += Math.hypot(path.x[i] - path.x[i - 1], path.y[i] - path.y[i - 1]);
    path.s[i] = total;
  }
  path.length = closed ? total + Math.hypot(path.x[0] - path.x[count - 1], path.y[0] - path.y[count - 1]) : total;
  for (let i = 0; i < count; i += 1) {
    const prev = closed ? (i - 3 + count) % count : Math.max(0, i - 3);
    const next = closed ? (i + 3) % count : Math.min(count - 1, i + 3);
    const a0 = Math.atan2(path.ty[prev], path.tx[prev]);
    const a1 = Math.atan2(path.ty[next], path.tx[next]);
    path.curve[i] = wrapAngle(a1 - a0) / (6 * SAMPLE);
  }
  return path;
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Sample index nearest to distance s along a path (wrapping on a loop). */
export function indexAt(path, s) {
  if (path.closed) {
    const L = path.length;
    s = ((s % L) + L) % L;
  } else s = Math.max(0, Math.min(path.length, s));
  const i = Math.round((s / path.length) * (path.closed ? path.count : path.count - 1));
  return path.closed ? i % path.count : Math.min(path.count - 1, i);
}

/** Nearest sample to (x, y) of every sample on the path; returns the index and squared distance. */
export function nearestSample(path, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < path.count; i += 1) {
    const dx = path.x[i] - x;
    const dy = path.y[i] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, d2: bestD };
}
