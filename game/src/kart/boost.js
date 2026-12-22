// Boost: a timer that raises a kart's top speed and acceleration. Drift releases and the flare
// of a plough give it; it always runs down and always ends, whatever stacks on it.

import { BOOST } from '../core/tuning.js';

export function giveBoost(kart, seconds, tier) {
  const running = kart.boostT > 0;
  kart.boostT = Math.min(BOOST.maxTime, Math.max(0, kart.boostT) + seconds);
  // A boost on top of a running one keeps the stronger flame.
  kart.boostTier = running ? Math.max(tier, kart.boostTier) : tier;
  kart.stats.boosts += 1;
}

export function tickBoost(kart, dt) {
  if (kart.boostT > 0) {
    kart.boostT = Math.max(0, kart.boostT - dt);
    if (kart.boostT === 0) kart.boostTier = 0;
  }
}

export function boostTopMul(kart) {
  return kart.boostT > 0 ? BOOST.topMul : 1;
}

export function boostAccelMul(kart) {
  return kart.boostT > 0 ? BOOST.accelMul : 1;
}
