// Karts seen from above: a shadow on the snow, four fat tyres, a body in the driver's colour, a
// helmet in the trim colour, plus the visible state: drift sparks in the charge tier's colour, a
// boost flame, a plough blade, and the shield ring after a hit.

import { KART } from '../core/tuning.js';
import { PALETTE } from './palette.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawKart(ctx, kart, time) {
  const L = KART.length;
  const W = KART.width;
  const hop = kart.hopT > 0 ? Math.sin((kart.hopT / 0.16) * Math.PI) * 4 : 0;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Drawn a size up from the collision body, so colours read at a glance.
  ctx.scale(1.22, 1.22);
  // Shadow, thrown away from the sun.
  ctx.save();
  ctx.translate(5 + hop, 6 + hop);
  ctx.rotate(kart.heading);
  ctx.fillStyle = 'rgba(30, 40, 95, 0.35)';
  roundRect(ctx, -L / 2, -W / 2 - 1, L, W + 2, 6);
  ctx.fill();
  ctx.restore();

  ctx.translate(-hop * 0.4, -hop);
  let angle = kart.heading;
  if (kart.drift.active) angle += kart.drift.dir * 0.32;
  ctx.rotate(angle);

  if (kart.boostT > 0) {
    const flick = 0.75 + 0.25 * Math.sin(time * 60);
    const len = 14 + kart.boostTier * 6;
    ctx.fillStyle = kart.boostTier >= 3 ? 'rgba(255, 80, 210, 0.85)' : 'rgba(255, 150, 30, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-L / 2, -5);
    ctx.lineTo(-L / 2 - len * flick, 0);
    ctx.lineTo(-L / 2, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 200, 0.95)';
    ctx.beginPath();
    ctx.moveTo(-L / 2, -2.5);
    ctx.lineTo(-L / 2 - len * 0.5 * flick, 0);
    ctx.lineTo(-L / 2, 2.5);
    ctx.fill();
  }

  // Tyres.
  ctx.fillStyle = '#15161f';
  const steerA = kart.steerShown * 0.45;
  for (const [tx, ty, front] of [[-L * 0.32, -W / 2, 0], [-L * 0.32, W / 2 - 5, 0], [L * 0.3, -W / 2, 1], [L * 0.3, W / 2 - 5, 1]]) {
    ctx.save();
    ctx.translate(tx, ty + 2.5);
    if (front) ctx.rotate(steerA);
    ctx.fillRect(-4.5, -2.8, 9, 5.6);
    ctx.restore();
  }
  // Body, outlined in ink so every colour holds against white snow.
  ctx.fillStyle = kart.color;
  ctx.strokeStyle = '#10193a';
  ctx.lineWidth = 1.6;
  roundRect(ctx, -L / 2 + 2, -W / 2 + 3, L - 3, W - 6, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, -L / 2 + 4, -W / 2 + 4, L - 8, 4, 2);
  ctx.fill();
  // Nose cone.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(L / 2 - 2, -W / 2 + 4);
  ctx.lineTo(L / 2 + 4, 0);
  ctx.lineTo(L / 2 - 2, W / 2 - 4);
  ctx.fill();
  // Driver.
  ctx.fillStyle = '#1b1d2a';
  ctx.beginPath();
  ctx.arc(-2, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.arc(-1.5, 0, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.fillRect(0, -1.2, 4, 2.4);

  if (kart.ploughT > 0) {
    ctx.fillStyle = '#ff7a3d';
    ctx.strokeStyle = '#4a1d00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(L / 2 + 2, -W / 2 - 9);
    ctx.lineTo(L / 2 + 13, 0);
    ctx.lineTo(L / 2 + 2, W / 2 + 9);
    ctx.lineTo(L / 2 - 2, W / 2 + 7);
    ctx.lineTo(L / 2 + 6, 0);
    ctx.lineTo(L / 2 - 2, -W / 2 - 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  if (kart.shieldT > 0 && kart.spinT <= 0) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 + 0.3 * Math.sin(time * 30)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(kart.x, kart.y, 21, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (kart.isPlayer) {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const px = kart.x;
    const py = kart.y - 27;
    ctx.moveTo(px - 6, py - 7);
    ctx.lineTo(px + 6, py - 7);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/** Coloured sparks at the rear wheels while a drift charges. */
export function driftSparkColor(kart) {
  if (!kart.drift.active || kart.drift.tier === 0) return null;
  return PALETTE.tierColors[kart.drift.tier - 1];
}
