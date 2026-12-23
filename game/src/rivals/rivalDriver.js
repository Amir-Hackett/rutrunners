// A rival driver: it looks ahead along the racing line, slides across toward packed ruts it can
// see, brakes for bends it judges by its own skill, drifts the sharp ones and chooses whether a
// shortcut is worth it from how ploughed it looks. It makes mistakes you can use: running wide,
// lifting off and turning in late. The same driver, at full skill, flies the screenshot runs.

import { KART, STEP } from '../core/tuning.js';
import { steerForDriftYaw } from '../kart/driftCharge.js';
import { depthAt } from '../snow/snowField.js';
import { indexAt, wrapAngle } from '../track/splinePath.js';
import { sharpestAhead } from './racingLine.js';

export function createRivalBrain(profile, rng) {
  return { profile, rng, wobble: rng.range(0, 6.28), mistake: null, mistakeT: 0, stuckT: 0, reverseT: 0, cutPlan: new Map(), driftHold: 0, driftGoal: 1, laneBias: 0 };
}

function wrapDelta(d, L) {
  if (d > L / 2) return d - L;
  if (d < -L / 2) return d + L;
  return d;
}

function cutLooksOpen(race, cut) {
  const p = cut.path;
  let total = 0;
  let n = 0;
  for (let i = 3; i < p.count - 3; i += 4) {
    const nx = -p.ty[i] * 6.5;
    const ny = p.tx[i] * 6.5;
    total += Math.min(depthAt(race.snow, p.x[i] + nx, p.y[i] + ny), depthAt(race.snow, p.x[i] - nx, p.y[i] - ny), depthAt(race.snow, p.x[i], p.y[i]));
    n += 1;
  }
  return total / Math.max(1, n);
}

/** Which shortcut (index) this driver is heading into, or -1. */
function chooseCut(brain, kart, tracker, race) {
  const L = race.track.main.length;
  if (tracker.onCut >= 0) return tracker.onCut;
  let chosen = -1;
  race.track.shortcuts.forEach((cut, c) => {
    const ahead = wrapDelta(cut.sFrom - tracker.s, L);
    if (ahead < -10 || ahead > 170) return;
    const key = `${tracker.laps}:${c}`;
    if (!brain.cutPlan.has(key)) {
      const depth = cutLooksOpen(race, cut);
      const plough = kart.item === 'plough' || kart.ploughT > 0 || kart.item === 'shoes' || kart.shoesT > 0;
      const take = plough || depth < 0.42 || brain.rng.next() < brain.profile.boldness * 0.3;
      brain.cutPlan.set(key, take);
    }
    if (brain.cutPlan.get(key)) chosen = c;
  });
  return chosen;
}

function targetOnCut(cut, kart, look) {
  const p = cut.path;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < p.count; i += 1) {
    const d = (p.x[i] - kart.x) ** 2 + (p.y[i] - kart.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const step = p.length / (p.count - 1);
  const j = best + Math.round(look / step);
  if (j < p.count) return { x: p.x[j], y: p.y[j], tx: p.tx[j], ty: p.ty[j], w: p.w[j], curve: sharpestAhead(p, best, 20, 90) };
  return null;
}

export function driveRival(brain, kart, tracker, race, dt) {
  const { profile, rng } = brain;
  const track = race.track;
  const main = track.main;
  const input = { throttle: 1, brake: 0, steer: 0, drift: false, useItem: false };
  const look = 48 + kart.speed * 0.3;

  // Where to aim: along a shortcut if we are on or heading into one, else the racing line.
  const cutIndex = chooseCut(brain, kart, tracker, race);
  let target = null;
  let curveAhead;
  if (cutIndex >= 0) target = targetOnCut(track.shortcuts[cutIndex], kart, look);
  if (target) curveAhead = target.curve;
  else {
    const i = indexAt(main, tracker.s + look);
    brain.wobble += dt * 0.6;
    const wob = Math.sin(brain.wobble) * 0.22 * (1.05 - profile.skill) * 4;
    let lane = race.line.offset[i] + wob;
    if (brain.mistake === 'wide') lane += brain.mistakeSide * 0.9;
    target = { x: main.x[i], y: main.y[i], tx: main.tx[i], ty: main.ty[i], w: main.w[i] };
    const rx = -target.ty;
    const ry = target.tx;
    // Hunt for a rut: compare the snow a little either side of the line and lean toward the packed side.
    const base = lane * target.w;
    let bestBias = 0;
    let bestDepth = Infinity;
    for (const side of [-18, -9, 0, 9, 18]) {
      const along = Math.max(-target.w * 0.8, Math.min(target.w * 0.8, base + side));
      const d = depthAt(race.snow, target.x + rx * along, target.y + ry * along) + Math.abs(side) * 0.0025;
      if (d < bestDepth) {
        bestDepth = d;
        bestBias = side;
      }
    }
    brain.laneBias += (bestBias * profile.rutTaste - brain.laneBias) * Math.min(1, dt * 3);
    const lateral = Math.max(-target.w * 0.85, Math.min(target.w * 0.85, base + brain.laneBias));
    target.x += rx * lateral;
    target.y += ry * lateral;
    const at = indexAt(main, tracker.s);
    curveAhead = sharpestAhead(main, at, 20, 60 + kart.speed * 0.55);
  }

  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = wrapAngle(want - kart.heading);
  input.steer = Math.max(-1, Math.min(1, diff * 2.8));
  if (brain.mistake === 'late') input.steer *= 0.25;

  // Corner speed from this driver's nerve.
  // The fastest a kart can hold this bend on steering alone, scaled by the driver's nerve.
  const cornerSpeed = (KART.turnRate * (0.8 + 0.2 * profile.skill)) / (curveAhead + 0.002);
  const fwd = kart.vx * Math.cos(kart.heading) + kart.vy * Math.sin(kart.heading);
  if (fwd > cornerSpeed * 1.08 && !kart.drift.active) {
    input.throttle = 0;
    input.brake = fwd > cornerSpeed * 1.25 ? 1 : 0;
  }
  if (brain.mistake === 'lift') input.throttle = 0;

  // Drift the bends: steer the slide by feel for the yaw the line needs, hold it while the bend
  // lasts, and let go for the boost as it opens out (or once the charge is as high as they dare).
  if (kart.drift.active) {
    brain.driftHold += dt;
    input.steer = steerForDriftYaw(kart, diff * 3.2 + kart.drift.dir * curveAhead * fwd * 0.5);
    const bendLasts = curveAhead > 0.0022 && Math.sign(diff || kart.drift.dir) === kart.drift.dir;
    const greedy = kart.drift.tier < brain.driftGoal;
    input.drift = brain.driftHold < 3.2 && (bendLasts || (greedy && Math.abs(diff) < 0.5));
    if (Math.abs(diff) > 0.9) input.drift = false;
  } else {
    brain.driftHold = 0;
    if (cutIndex < 0 && curveAhead > 0.0032 && fwd > 170 && Math.abs(diff) > 0.06 && rng.next() < profile.driftTaste * 0.12) {
      input.drift = true;
      input.steer = Math.sign(diff);
      brain.driftGoal = 1 + Math.floor(rng.next() * 2.2 * profile.driftTaste + profile.skill * 0.6);
    }
  }

  // Mistakes the player can punish.
  if (brain.mistakeT > 0) {
    brain.mistakeT -= dt;
    if (brain.mistakeT <= 0) brain.mistake = null;
  } else if (race.phase === 'racing' && rng.next() < (profile.mistakes / 60) * dt) {
    brain.mistake = rng.pick(['wide', 'lift', 'late']);
    brain.mistakeSide = rng.next() < 0.5 ? -1 : 1;
    brain.mistakeT = brain.mistake === 'wide' ? 1.3 : 0.7;
  }

  decideItem(brain, kart, race, input, cutIndex);

  // Stuck against a pine: back out and turn away.
  if (brain.reverseT > 0) {
    brain.reverseT -= dt;
    input.throttle = 0;
    input.brake = 1;
    input.steer = -Math.sign(diff || 1);
    input.drift = false;
  } else if (race.phase === 'racing' && kart.speed < 30 && kart.spinT <= 0) {
    brain.stuckT += dt;
    if (brain.stuckT > 1.1) {
      brain.stuckT = 0;
      brain.reverseT = 0.8;
    }
  } else brain.stuckT = 0;
  return input;
}

function decideItem(brain, kart, race, input, cutIndex) {
  if (!kart.item) return;
  kart.itemHeldT += STEP;
  const patience = brain.profile.itemPatience;
  if (kart.itemHeldT < 0.4 * patience) return;
  const fx = Math.cos(kart.heading);
  const fy = Math.sin(kart.heading);
  if (kart.item === 'squall') {
    input.useItem = kart.place > 1;
  } else if (kart.item === 'plough') {
    input.useItem = cutIndex >= 0 || kart.itemHeldT > 3 * patience;
  } else if (kart.item === 'shoes') {
    input.useItem = cutIndex >= 0 || kart.depth > 0.5 || kart.itemHeldT > 4 * patience;
  } else if (kart.item === 'puck' || kart.item === 'ball') {
    for (const other of race.karts) {
      if (other === kart || other.spinT > 0 || other.shieldT > 0) continue;
      const dx = other.x - kart.x;
      const dy = other.y - kart.y;
      const along = dx * fx + dy * fy;
      const across = Math.abs(-dx * fy + dy * fx);
      if (along > 30 && along < 340 && across < 10 + along * 0.05) input.useItem = true;
    }
    if (kart.itemHeldT > 7 * patience) input.useItem = true;
  } else if (kart.item === 'heap' || kart.item === 'glaze') {
    for (const other of race.karts) {
      if (other === kart) continue;
      const dx = other.x - kart.x;
      const dy = other.y - kart.y;
      const along = dx * fx + dy * fy;
      if (along < -30 && along > -170 && Math.abs(-dx * fy + dy * fx) < 30) input.useItem = true;
    }
    if (kart.itemHeldT > 6 * patience) input.useItem = true;
  }
}
