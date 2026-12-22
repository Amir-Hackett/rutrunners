// A hit spins a kart through exactly one turn, then it gets a short shield. A kart already
// spinning or shielded cannot be hit again, so one puck, one plough or one pile-up is one spin.

import { SPIN } from '../core/tuning.js';

/** Try to spin a kart; returns true only when this hit starts a new spin. */
export function spinKart(kart, cause) {
  if (kart.spinT > 0 || kart.shieldT > 0 || kart.finished) return false;
  kart.spinT = SPIN.time;
  kart.shieldT = SPIN.time + SPIN.shield;
  // Spin the way the kart was already sliding, so the hit reads as the slide getting away.
  kart.spinDir = kart.drift.dir || 1;
  kart.drift.active = false;
  kart.drift.charge = 0;
  kart.boostT = 0;
  kart.boostTier = 0;
  kart.vx *= SPIN.keepSpeed;
  kart.vy *= SPIN.keepSpeed;
  kart.stats.spins += 1;
  kart.lastHit = cause;
  return true;
}

/** Advance a spin: one full turn over SPIN.time, then the shield runs out. */
export function tickSpin(kart, dt) {
  if (kart.spinT > 0) {
    const step = Math.min(dt, kart.spinT);
    kart.heading += kart.spinDir * ((Math.PI * 2) / SPIN.time) * step;
    kart.spinT -= step;
  }
  if (kart.shieldT > 0) kart.shieldT = Math.max(0, kart.shieldT - dt);
}

export function isSpinning(kart) {
  return kart.spinT > 0;
}
