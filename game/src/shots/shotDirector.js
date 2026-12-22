// The screenshot scenes behind ?shot=grid|cover|payoff|finish&seed=N. Each one runs a real race
// through the same rules, with the player's kart flown by the rival driver code (a recorded run
// that is the same every time for a seed), scores every moment for what the shot needs, then
// replays the race to the best moment and hands it back to the game loop to draw.

import { createRace, stepRace } from '../race/raceRules.js';

const SCORERS = {
  grid: (race) => (race.phase === 'countdown' && race.countdown < 2.9 && race.countdown > 2.6 ? 1 : 0),
  cover: (race) => {
    if (race.phase !== 'racing' || race.t < 14) return 0;
    const p = race.karts[0];
    let near = 0;
    let ahead = 0;
    for (const k of race.karts) {
      if (k === p) continue;
      const d = Math.hypot(k.x - p.x, k.y - p.y);
      if (d < 230) near += 1;
      if (d < 230 && k.place < p.place) ahead += 1;
    }
    let puck = 0;
    for (const pk of race.pucks) if (Math.hypot(pk.x - p.x, pk.y - p.y) < 330) puck = 1;
    let crate = 0;
    for (const c of race.caches) if (c.cooldown === 0 && Math.hypot(c.x - p.x, c.y - p.y) < 300) crate = 1;
    const corner = p.drift.active ? 1 : 0;
    const placed = p.place >= 2 && p.place <= 4 ? 1 : 0;
    return near * 2 + ahead + puck * 4 + crate * 1.5 + corner * 2 + placed * 2 + (p.trail === 'rut' ? 1 : 0);
  },
  payoff: (race) => {
    if (race.phase !== 'racing' || race.t < 6) return 0;
    const p = race.karts[0];
    const tr = race.trackers[0];
    let score = 0;
    if (p.ploughT > 0 && tr.onCut >= 0) score += 8;
    if (p.boostT > 0 && p.lastDriftTier >= 2) score += 4;
    if (tr.onCut >= 0) score += 3;
    for (const k of race.karts) if (k !== p && Math.hypot(k.x - p.x, k.y - p.y) < 260) score += 1;
    return score;
  },
  finish: (race) => (race.phase === 'results' ? 1 : 0),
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
  const moment = findMoment(track, useSeed, scorer, limit);
  const race = createRace(track, { seed: useSeed, autopilot: true });
  return { race, targetFrame: moment.frame, seed: useSeed, kind };
}
