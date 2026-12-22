// Drifting is a choice: hold the drift key while steering at speed and the kart kicks sideways,
// turning tighter on a looser grip while a charge builds through three tiers (blue, amber, pink).
// Let go and the charge becomes a boost. Lose speed, get hit or plough into a bank and it is gone.

import { DRIFT } from '../core/tuning.js';
import { giveBoost } from './boost.js';

export function updateDrift(kart, input, forwardSpeed, topSpeed, dt) {
  const drift = kart.drift;
  if (!drift.active) {
    if (input.drift && Math.abs(input.steer) > 0.3 && forwardSpeed > DRIFT.minSpeed && kart.spinT <= 0) {
      drift.active = true;
      drift.dir = Math.sign(input.steer);
      drift.charge = 0;
      drift.tier = 0;
      drift.time = 0;
      kart.hopT = 0.16;
    }
    return;
  }
  drift.time += dt;
  const into = Math.max(0, input.steer * drift.dir);
  drift.charge += dt * (0.7 + 0.55 * into) * Math.max(0.4, Math.min(1, forwardSpeed / topSpeed));
  let tier = 0;
  while (tier < DRIFT.tiers.length && drift.charge >= DRIFT.tiers[tier]) tier += 1;
  drift.tier = tier;
  if (!input.drift) {
    if (tier > 0) {
      giveBoost(kart, DRIFT.boosts[tier - 1], tier);
      kart.stats.driftBoosts += 1;
      kart.lastDriftTier = tier;
      kart.driftReleaseT = 0.5;
    }
    endDrift(kart);
  } else if (forwardSpeed < DRIFT.minSpeed * 0.55) {
    endDrift(kart);
  }
}

export function endDrift(kart) {
  kart.drift.active = false;
  kart.drift.charge = 0;
  kart.drift.tier = 0;
}

/** Yaw rate while drifting: steering into the drift tightens it, counter-steering opens it. */
export function driftYaw(kart, steer) {
  const into = Math.max(-1, Math.min(1, steer * kart.drift.dir));
  return kart.drift.dir * (DRIFT.baseYaw + DRIFT.steerYaw * (1 + into));
}

/** The steering that asks a drift for a given yaw rate (what a driver does by feel). */
export function steerForDriftYaw(kart, yaw) {
  const into = (yaw * kart.drift.dir - DRIFT.baseYaw) / DRIFT.steerYaw - 1;
  return Math.max(-1, Math.min(1, into)) * kart.drift.dir;
}
