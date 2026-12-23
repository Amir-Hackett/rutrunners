// Particles and bursts, all for the eye only (they never touch the race): powder kicked up by
// the tyres, drift sparks, boost streaks, puff clouds from heaps and squalls, the star of a hit,
// the pucks and their glow, and snow falling across the screen.

import { ITEMS } from '../core/tuning.js';
import { PALETTE } from './palette.js';
import { driftSparkColor } from './kartRenderer.js';

export function createEffects() {
  return { parts: [], flakes: [], seed: 99 };
}

function rand(fx) {
  fx.seed = (fx.seed * 16807) % 2147483647;
  return fx.seed / 2147483647;
}

function emit(fx, p) {
  if (fx.parts.length < 900) fx.parts.push(p);
}

/** Spawn particles from what the karts are doing this frame. */
export function emitFromRace(fx, race, dt) {
  for (const kart of race.karts) {
    const cos = Math.cos(kart.heading);
    const sin = Math.sin(kart.heading);
    const rearX = kart.x - cos * 14;
    const rearY = kart.y - sin * 14;
    const deep = kart.depth > 0.3 && !kart.onIce;
    const roll = rand(fx);
    const n = (kart.speed > 90 ? (deep ? 2 : roll < 0.35 ? 1 : 0) : 0) + (kart.ploughT > 0 ? 4 : 0) + (kart.drift.active && roll < 0.6 ? 1 : 0);
    for (let i = 0; i < n; i += 1) {
      const side = rand(fx) < 0.5 ? -1 : 1;
      const spread = kart.ploughT > 0 ? 22 : 7;
      const ox = -sin * spread * side;
      const oy = cos * spread * side;
      const kick = kart.ploughT > 0 ? 160 : 60;
      emit(fx, {
        kind: 'powder',
        z: 3,
        vz: 25 + rand(fx) * (kart.ploughT > 0 ? 110 : 60),
        x: (kart.ploughT > 0 ? kart.x + cos * 16 : rearX) + ox,
        y: (kart.ploughT > 0 ? kart.y + sin * 16 : rearY) + oy,
        vx: -cos * 40 + (-sin * side) * kick * rand(fx) + (rand(fx) - 0.5) * 40,
        vy: -sin * 40 + (cos * side) * kick * rand(fx) + (rand(fx) - 0.5) * 40,
        life: 0.35 + rand(fx) * 0.3,
        age: 0,
        size: 2 + rand(fx) * (deep ? 3.5 : 2),
        color: '255,255,255',
      });
    }
    const spark = driftSparkColor(kart);
    if (spark) {
      for (let i = 0; i < 2; i += 1) {
        const side = kart.drift.dir;
        emit(fx, { kind: 'spark', x: rearX + sin * 8 * side, y: rearY - cos * 8 * side, vx: -cos * 90 + (rand(fx) - 0.5) * 120, vy: -sin * 90 + (rand(fx) - 0.5) * 120, life: 0.25, age: 0, size: 2.6, color: spark });
      }
    }
    if (kart.boostT > 0) {
      emit(fx, { kind: 'streak', x: rearX, y: rearY, vx: -cos * 30, vy: -sin * 30, life: 0.35, age: 0, size: 3, color: kart.boostTier >= 3 ? '#ff4fd0' : '#ffb21e', ang: kart.heading });
    }
  }
  for (const b of race.bursts) {
    if (b.t > dt * 1.5) continue;
    const count = b.kind === 'hit' ? 18 : 34;
    for (let i = 0; i < count; i += 1) {
      const a = rand(fx) * Math.PI * 2;
      const sp = (b.kind === 'hit' ? 160 : 110) * (0.4 + rand(fx));
      emit(fx, {
        kind: b.kind === 'hit' ? 'spark' : 'powder',
        x: b.x,
        y: b.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.6 + rand(fx) * 0.5,
        age: 0,
        size: b.kind === 'hit' ? 3 : 5 + rand(fx) * 6,
        color: b.kind === 'hit' ? '#ffffff' : b.kind === 'squall' ? '220,205,255' : '255,255,255',
      });
    }
  }
}

export function updateEffects(fx, dt) {
  for (const p of fx.parts) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - dt * 3;
    p.vy *= 1 - dt * 3;
    // Height, for the chase view: spray arcs up and falls back to the snow.
    if (p.vz === undefined) {
      p.z = p.kind === 'streak' ? 8 : 6;
      p.vz = p.kind === 'powder' ? 40 : 10;
    }
    p.z = Math.max(0, p.z + p.vz * dt);
    p.vz -= 160 * dt;
  }
  fx.parts = fx.parts.filter((p) => p.age < p.life);
}

export function drawEffects(ctx, fx) {
  for (const p of fx.parts) {
    const f = 1 - p.age / p.life;
    if (p.kind === 'powder') {
      ctx.fillStyle = `rgba(${p.color}, ${0.7 * f})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.4 - f * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(90, 110, 180, ${0.18 * f})`;
      ctx.beginPath();
      ctx.arc(p.x + 3, p.y + 4, p.size * (1.4 - f * 0.4), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = f;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.globalAlpha = 1;
    } else if (p.kind === 'streak') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = f * 0.8;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.cos(p.ang) * 26, p.y - Math.sin(p.ang) * 26);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

export function drawPucks(ctx, race, time) {
  for (const puck of race.pucks) {
    const a = Math.atan2(puck.vy, puck.vx);
    ctx.strokeStyle = 'rgba(255, 207, 58, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(puck.x, puck.y);
    ctx.lineTo(puck.x - Math.cos(a) * 46, puck.y - Math.sin(a) * 46);
    ctx.stroke();
    ctx.fillStyle = 'rgba(30, 40, 95, 0.35)';
    ctx.beginPath();
    ctx.arc(puck.x + 4, puck.y + 5, ITEMS.puckRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf3a';
    ctx.beginPath();
    ctx.arc(puck.x, puck.y, ITEMS.puckRadius + 2.5 + Math.sin(time * 40) * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16182a';
    ctx.beginPath();
    ctx.arc(puck.x, puck.y, ITEMS.puckRadius - 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Snow falling across the whole view, in screen space. */
export function drawSnowfall(ctx, fx, view, time) {
  if (fx.flakes.length === 0) {
    for (let i = 0; i < 140; i += 1) fx.flakes.push({ x: rand(fx), y: rand(fx), z: 0.4 + rand(fx) * 0.8 });
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  for (const f of fx.flakes) {
    const x = ((f.x * view.w + time * 30 * f.z + Math.sin(time + f.y * 9) * 12) % view.w + view.w) % view.w;
    const y = ((f.y * view.h + time * 70 * f.z) % view.h + view.h) % view.h;
    ctx.globalAlpha = 0.35 + f.z * 0.4;
    ctx.beginPath();
    ctx.arc(x, y, 1 + f.z * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  void PALETTE;
}
