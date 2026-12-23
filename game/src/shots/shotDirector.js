// The screenshot scenes behind ?shot=grid|cover|payoff|finish&seed=N. Each one runs a real race
// through the same rules, with the player's kart flown by the rival driver code (a recorded run
// that is the same every time for a seed), scores every moment for what the shot needs, then
// replays the race to the best moment and hands it back to the game loop to draw.

import { createRace, stepRace } from '../race/raceRules.js';
import { depthAt } from '../snow/snowField.js';
import { readChoice } from '../race/trailChoice.js';

const SCORERS = {
  grid: (race) => (race.phase === 'countdown' && race.countdown < 2.9 && race.countdown > 2.6 ? 1 : 0),
  cover: (race) => {
    if (race.phase !== 'racing' || race.t < 14) return 0;
    const p = race.karts[0];
    // What the chase camera sees: a cone up the road ahead of the kart's nose.
    const fx = Math.cos(p.heading);
    const fy = Math.sin(p.heading);
    const ahead = (x, y, near = 70, far = 420) => {
      const along = (x - p.x) * fx + (y - p.y) * fy;
      const across = Math.abs(-(x - p.x) * fy + (y - p.y) * fx);
      return along > near && along < far && across < along * 0.55;
    };
    let seen = 0;
    let crowding = 0;
    for (const k of race.karts) {
      if (k === p) continue;
      if (ahead(k.x, k.y)) seen += k.place < p.place ? 1.5 : 1;
      // Too close to the player, or to the lens behind it, a kart fills the frame.
      if (Math.hypot(k.x - p.x, k.y - p.y) < 50) crowding += 1;
      if (Math.hypot(k.x - (p.x - fx * 85), k.y - (p.y - fy * 85)) < 80) crowding += 2;
    }
    const inPlay = race.pucks.some((pk) => ahead(pk.x, pk.y, 20, 380)) ? 1 : 0;
    const crate = race.caches.some((c) => c.cooldown === 0 && ahead(c.x, c.y, 60, 300)) ? 1 : 0;
    const corner = p.drift.active && p.drift.tier >= 1 ? 1 : 0;
    const placed = p.place >= 2 && p.place <= 4 ? 1 : 0;
    const rut = p.trail === 'rut' ? 1 : 0;
    // A shortcut mouth coming up puts the bigger call on the panel: plough it, or wait.
    const call = readChoice(race, 0);
    const mouth = call.kind === 'cut' && call.distance > 80 ? 1 : 0;
    const onRoad = p.trail === 'rut' || p.trail === 'road' || p.trail === 'breaking' ? 1 : -3;
    return Math.min(seen, 4) * 2 + inPlay * 7 + crate * 2 + corner * 3 + placed * 3 + rut * 2 + mouth * 5 + onRoad * 2 - crowding * 3 + (p.spinT > 0 ? -8 : 0);
  },
  payoff: (race) => {
    if (race.phase !== 'racing' || race.t < 6) return 0;
    const p = race.karts[0];
    const tr = race.trackers[0];
    if (!(p.ploughT > 0 && tr.onCut >= 0)) return 0;
    let score = 0;
    // The idea paying off: the player ploughing a shortcut open while the pack is still on the road.
    if (p.ploughT > 0 && tr.onCut >= 0) score += 10 + (p.ploughT < 2.6 && p.ploughT > 1.2 ? 3 : 0);
    if (p.boostT > 0 && p.lastDriftTier >= 2) score += 4;
    if (tr.onCut >= 0) score += 3;
    if (p.spinT > 0) score -= 6;
    // Early in the cut, so the call-out is still up and the fresh powder ahead shows.
    if (tr.onCut >= 0 && tr.cutFrac > 0.12 && tr.cutFrac < 0.5) score += 3;
    // Untouched powder ahead of the blade, so the cut shows being made.
    const fx = Math.cos(p.heading);
    const fy = Math.sin(p.heading);
    if (depthAt(race.snow, p.x + fx * 70, p.y + fy * 70) > 0.6) score += 5;
    for (const k of race.karts) {
      if (k === p) continue;
      const along = (k.x - p.x) * fx + (k.y - p.y) * fy;
      const across = Math.abs(-(k.x - p.x) * fy + (k.y - p.y) * fx);
      const inView = along > 60 && along < 700 && across < along * 0.6;
      if (inView) score += 2;
      if (inView && (k.ploughT > 0 || k.spinT > 0)) score -= 3;
      if (Math.hypot(k.x - (p.x - fx * 85), k.y - (p.y - fy * 85)) < 90 || Math.hypot(k.x - p.x, k.y - p.y) < 55) score -= 6;
    }
    if (p.place <= 4) score += 2;
    return score;
  },
  // Just after the player wins: a few lengths past the gate, the camera looking back through it.
  finish: (race) => {
    const p = race.karts[0];
    if (!p.finished || p.place !== 1) return 0;
    const since = race.t - p.finishTime;
    if (since < 0.3 || since > 1.4) return 0;
    const next = race.karts.find((k) => k.place === 2);
    return 10 - Math.abs(since - 0.6) * 3 + (next && !next.finished ? 3 : 0);
  },
};

/** Run the race once and find the frame where the scorer peaks. */
function findMoment(track, seed, scorer, limit) {
  const race = createRace(track, { seed, autopilot: true });
  let best = 0;
  let bestFrame = 0;
  for (let f = 1; f <= limit; f += 1) {
    stepRace(race);
    const s = scorer(race);
    if (s > best) {
      best = s;
      bestFrame = f;
    }
    if (race.phase === 'results' && f > bestFrame) break;
  }
  return { frame: bestFrame, score: best, winner: race.finishOrder[0] };
}

/**
 * Build the race state for a shot. Returns the race stepped to the chosen frame, plus how many
 * steps before it the caller should replay for particles.
 */
export function stageShot(track, kind, seed) {
  const scorer = SCORERS[kind] || SCORERS.cover;
  const limit = 60 * 60 * 4;
  let useSeed = seed;
  if (kind === 'finish') {
    // A run in which the player crosses the line first: the first seed from `seed` up where it does.
    for (let s = seed; s < seed + 40; s += 1) {
      const m = findMoment(track, s, scorer, limit);
      if (m.winner === 0) {
        useSeed = s;
        break;
      }
    }
  }
  if (kind === 'cover' || kind === 'payoff') {
    // The strongest moment across a handful of seeded runs.
    let best = -1;
    for (let s = seed; s < seed + 10; s += 1) {
      const m = findMoment(track, s, scorer, limit);
      if (m.score > best) {
        best = m.score;
        useSeed = s;
      }
    }
  }
  const moment = findMoment(track, useSeed, scorer, limit);
  const race = createRace(track, { seed: useSeed, autopilot: true });
  return { race, targetFrame: moment.frame, seed: useSeed, kind };
}
