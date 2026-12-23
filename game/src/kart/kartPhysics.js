// How a kart moves: throttle and brake along its nose, steering that tightens with grip, sideways
// slide that the tyres bleed away (fast on packed snow, slowly on ice), a top speed set by the
// snow under the wheels, and solid pines and other karts to bump into. Every step it also packs
// its two tyre grooves into the snow.

import { KART, DRIFT, ITEMS, SNOW } from '../core/tuning.js';
import { depthAt, isIce, packDisc, rollTyres, snowSpeedFactor } from '../snow/snowField.js';
import { boostAccelMul, boostTopMul, tickBoost } from './boost.js';
import { driftYaw, endDrift, updateDrift } from './driftCharge.js';
import { spinKart, tickSpin } from './spinOut.js';
import { onGlaze } from '../items/itemEffects.js';

export function createKart(id, driver, x, y, heading) {
  return {
    id,
    name: driver.name,
    color: driver.color,
    trim: driver.trim,
    isPlayer: !!driver.isPlayer,
    x,
    y,
    heading,
    vx: 0,
    vy: 0,
    steerShown: 0,
    hopT: 0,
    drift: { active: false, dir: 0, charge: 0, tier: 0, time: 0 },
    boostT: 0,
    boostTier: 0,
    driftReleaseT: 0,
    lastDriftTier: 0,
    spinT: 0,
    spinDir: 1,
    shieldT: 0,
    ploughT: 0,
    shoesT: 0,
    item: null,
    itemHeldT: 0,
    lastHit: null,
    depth: SNOW.groomed,
    onIce: false,
    trail: 'road',
    speed: 0,
    stats: { spins: 0, boosts: 0, driftBoosts: 0, hitsLanded: 0, trailBroken: 0, rutRidden: 0, shortcuts: 0, items: 0, tows: 0, bestDrift: 0 },
  };
}

/** One fixed step of driving for one kart. */
export function stepKart(kart, input, race, dt) {
  const snow = race.snow;
  tickSpin(kart, dt);
  tickBoost(kart, dt);
  if (kart.ploughT > 0) kart.ploughT = Math.max(0, kart.ploughT - dt);
  if (kart.shoesT > 0) kart.shoesT = Math.max(0, kart.shoesT - dt);
  if (kart.hopT > 0) kart.hopT = Math.max(0, kart.hopT - dt);
  if (kart.driftReleaseT > 0) kart.driftReleaseT = Math.max(0, kart.driftReleaseT - dt);
  const control = kart.spinT > 0 ? { throttle: 0, brake: 0, steer: 0, drift: false } : input;

  // The snow that matters is under the tyres: ride an old rut with both wheels to feel its pace.
  // Read it at the front wheels; the rear wheels pack it (below), so a kart never reads its own rut.
  const ox = -Math.sin(kart.heading) * SNOW.tyreOffset;
  const oy = Math.cos(kart.heading) * SNOW.tyreOffset;
  const ax = kart.x + Math.cos(kart.heading) * 11;
  const ay = kart.y + Math.sin(kart.heading) * 11;
  const under = (depthAt(snow, ax + ox, ay + oy) + depthAt(snow, ax - ox, ay - oy)) / 2;
  // Snowshoes float the kart over the powder: it reads as a packed rut, and leaves none.
  const shod = kart.shoesT > 0;
  const depth = shod ? Math.min(under, SNOW.groomed * 0.4) : under;
  const ice = isIce(snow, kart.x, kart.y) || onGlaze(race, kart.x, kart.y);
  kart.depth = depth;
  kart.onIce = ice;
  const ploughing = kart.ploughT > 0;
  const top = KART.topSpeed * (ploughing ? ITEMS.ploughTopMul : snowSpeedFactor(depth)) * boostTopMul(kart);

  let fx = Math.cos(kart.heading);
  let fy = Math.sin(kart.heading);
  const forward = kart.vx * fx + kart.vy * fy;

  updateDrift(kart, control, forward, top, dt);
  if (kart.drift.active && depth > 1.05 && !ploughing) endDrift(kart);

  // Steering turns the kart; its velocity then follows only as far as the tyres grip.
  let yaw;
  if (kart.drift.active) yaw = driftYaw(kart, control.steer);
  else {
    const grip = Math.min(1, Math.abs(forward) / 70);
    const highSpeed = 1 - 0.3 * Math.min(1, Math.max(0, forward) / KART.topSpeed);
    yaw = control.steer * KART.turnRate * grip * highSpeed * Math.sign(forward || 1);
  }
  if (kart.spinT <= 0) kart.heading += yaw * dt;
  kart.steerShown += (control.steer - kart.steerShown) * Math.min(1, dt * 12);

  fx = Math.cos(kart.heading);
  fy = Math.sin(kart.heading);
  const rx = -fy;
  const ry = fx;
  let vf = kart.vx * fx + kart.vy * fy;
  let vr = kart.vx * rx + kart.vy * ry;

  if (control.throttle > 0) {
    if (vf < top) vf = Math.min(top, vf + KART.accel * boostAccelMul(kart) * control.throttle * dt * (1 - 0.45 * Math.max(0, vf) / top));
  }
  if (control.brake > 0) {
    if (vf > 0) vf = Math.max(0, vf - KART.brake * dt);
    else vf = Math.max(-KART.reverseTop, vf - KART.accel * 0.6 * dt);
  }
  if (!control.throttle && !control.brake) vf -= vf * KART.coastDrag * dt;
  if (vf > top) vf -= (vf - top) * Math.min(1, KART.overSpeedDrag * dt);

  let grip = kart.drift.active ? DRIFT.grip : KART.grip;
  if (ice) grip *= kart.drift.active ? 0.5 : 0.18;
  if (kart.spinT > 0) grip = 2;
  vr *= Math.exp(-grip * dt);

  kart.vx = fx * vf + rx * vr;
  kart.vy = fy * vf + ry * vr;
  const oldX = kart.x;
  const oldY = kart.y;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  collideTrees(kart, race.track);
  keepInWorld(kart, race.track.world);
  kart.speed = Math.hypot(kart.vx, kart.vy);

  // The trail: read what is under the wheels before packing it, then carve the grooves.
  const moved = Math.hypot(kart.x - oldX, kart.y - oldY);
  if (!ice) {
    if (depth > SNOW.groomed * 0.8 && depth < 0.6) {
      kart.trail = 'breaking';
      kart.stats.trailBroken += moved;
    } else if (depth < SNOW.groomed * 0.55) {
      kart.trail = 'rut';
      kart.stats.rutRidden += moved;
    } else kart.trail = depth >= 0.6 ? 'powder' : 'road';
    if (ploughing) {
      packDisc(snow, kart.x + fx * 10, kart.y + fy * 10, ITEMS.ploughRadius, 0.02);
    } else if (!shod) rollTyres(snow, kart.x - fx * 9, kart.y - fy * 9, kart.heading, moved, kart.drift.active ? 1.25 : 1);
  } else kart.trail = 'ice';
}

function collideTrees(kart, track) {
  for (const tree of track.trees) {
    const dx = kart.x - tree.x;
    const dy = kart.y - tree.y;
    const min = tree.r * 0.55 + KART.radius;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) continue;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    kart.x = tree.x + nx * min;
    kart.y = tree.y + ny * min;
    const into = kart.vx * nx + kart.vy * ny;
    if (into < 0) {
      kart.vx -= into * nx * 1.4;
      kart.vy -= into * ny * 1.4;
      kart.vx *= 0.6;
      kart.vy *= 0.6;
      if (kart.drift.active) endDrift(kart);
      kart.bumpT = 0.25;
    }
  }
}

function keepInWorld(kart, world) {
  const m = 16;
  if (kart.x < m) { kart.x = m; kart.vx = Math.abs(kart.vx) * 0.3; }
  if (kart.y < m) { kart.y = m; kart.vy = Math.abs(kart.vy) * 0.3; }
  if (kart.x > world.w - m) { kart.x = world.w - m; kart.vx = -Math.abs(kart.vx) * 0.3; }
  if (kart.y > world.h - m) { kart.y = world.h - m; kart.vy = -Math.abs(kart.vy) * 0.3; }
}

/** Karts push each other apart; a ploughing kart spins whoever it shoves. */
export function collideKarts(karts, race) {
  for (let i = 0; i < karts.length; i += 1) {
    for (let j = i + 1; j < karts.length; j += 1) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = KART.radius * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const j2 = -rel * 0.8;
        a.vx -= nx * j2 * 0.5;
        a.vy -= ny * j2 * 0.5;
        b.vx += nx * j2 * 0.5;
        b.vy += ny * j2 * 0.5;
      }
      if (a.ploughT > 0 && b.ploughT <= 0 && spinKart(b, { by: a.id, item: 'plough' })) race.onHit(a, b, 'plough');
      if (b.ploughT > 0 && a.ploughT <= 0 && spinKart(a, { by: b.id, item: 'plough' })) race.onHit(b, a, 'plough');
    }
  }
}
