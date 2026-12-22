// Counts real laps. Each kart's progress is followed continuously along the road (or along a
// shortcut, mapped onto the stretch of road it skips), looking only a short way either side of
// where it was. Driving backwards over the line takes progress below the lap mark, so it never
// counts. Cutting across the infield away from any road or shortcut leaves progress behind, so a
// kart that strays too long is towed back to the road by the sweeper sled.

import { TOW } from '../core/tuning.js';
import { indexAt } from '../track/splinePath.js';

const WINDOW = 96;

export function createLapTracker(track, startS) {
  return { s: wrap(startS, track.main.length), progress: startS, best: startS, laps: 0, lateral: 0, onCut: -1, cutsTaken: [], strayT: 0, lapStart: 0, lapTimes: [] };
}

function wrap(s, L) {
  return ((s % L) + L) % L;
}

function wrapDelta(d, L) {
  if (d > L / 2) return d - L;
  if (d < -L / 2) return d + L;
  return d;
}

/** Nearest point to (x, y) whose lap distance lies within WINDOW of `s`. */
export function locate(track, x, y, s) {
  const main = track.main;
  const L = main.length;
  let bestS = s;
  let bestD = Infinity;
  let bestCut = -1;
  let bestW = main.w[0];
  let bestFrac = 0;
  const i0 = indexAt(main, s - WINDOW);
  const span = Math.ceil((WINDOW * 2) / (L / main.count)) + 1;
  for (let k = 0; k <= span; k += 1) {
    const i = (i0 + k) % main.count;
    const dx = main.x[i] - x;
    const dy = main.y[i] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      bestS = main.s[i];
      bestCut = -1;
      bestW = main.w[i];
    }
  }
  track.shortcuts.forEach((cut, c) => {
    const p = cut.path;
    for (let i = 0; i < p.count; i += 1) {
      const mapped = cut.sFrom + (p.s[i] / p.length) * cut.span;
      if (Math.abs(wrapDelta(mapped - s, L)) > WINDOW) continue;
      const dx = p.x[i] - x;
      const dy = p.y[i] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        bestS = wrap(mapped, L);
        bestCut = c;
        bestW = p.w[i];
        bestFrac = p.s[i] / p.length;
      }
    }
  });
  return { s: bestS, lateral: Math.sqrt(bestD), cut: bestCut, halfWidth: bestW, cutFrac: bestFrac };
}

/**
 * Advance a tracker for one step. Returns 'lap' when a lap completes, 'finish' on the last one,
 * 'tow' when the kart strayed and must be put back, or null.
 */
export function updateLapTracker(tracker, track, kart, time, laps, dt) {
  const L = track.main.length;
  const at = locate(track, kart.x, kart.y, tracker.s);
  const delta = wrapDelta(at.s - tracker.s, L);
  tracker.s = at.s;
  tracker.progress += delta;
  tracker.lateral = at.lateral;
  // A shortcut is taken once the kart is properly inside it, not when it brushes the junction.
  tracker.onCut = at.cut;
  tracker.cutFrac = at.cut >= 0 ? at.cutFrac : 0;
  const key = `${tracker.laps}:${at.cut}`;
  if (at.cut >= 0 && at.cutFrac > 0.3 && at.cutFrac < 0.7 && !tracker.cutsTaken.includes(key)) {
    tracker.cutsTaken.push(key);
    kart.stats.shortcuts += 1;
  }
  tracker.strayT = at.lateral > at.halfWidth + 75 ? tracker.strayT + dt : 0;
  // No new ground for a while (wedged in the pines, or lost): the sweeper comes too.
  tracker.idleT = tracker.progress > tracker.best + 0.5 ? 0 : (tracker.idleT || 0) + dt;
  if (tracker.strayT > TOW.offTrackLimit || tracker.idleT > TOW.idleLimit) {
    tracker.strayT = 0;
    tracker.idleT = 0;
    return 'tow';
  }
  if (tracker.progress > tracker.best) tracker.best = tracker.progress;
  const done = Math.floor(tracker.best / L);
  if (done > tracker.laps) {
    tracker.laps = done;
    tracker.lapTimes.push(time - tracker.lapStart);
    tracker.lapStart = time;
    return tracker.laps >= laps ? 'finish' : 'lap';
  }
  return null;
}

/** Put a straying kart back on the road at its tracked point, facing the right way. */
export function towKart(tracker, track, kart) {
  const main = track.main;
  const i = indexAt(main, tracker.s);
  kart.x = main.x[i];
  kart.y = main.y[i];
  kart.heading = Math.atan2(main.ty[i], main.tx[i]);
  kart.vx = 0;
  kart.vy = 0;
  kart.drift.active = false;
  kart.stats.tows += 1;
  kart.towFlashT = TOW.penalty;
}

/** Total race distance, for ordering the field. */
export function raceDistance(tracker) {
  return tracker.progress;
}
