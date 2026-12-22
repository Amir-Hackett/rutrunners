// Draws one frame of the race world in layers: the lit snow, the start line, shadows, poles,
// crates, pucks, karts, particles, pines over the top, then falling snow and boost speed lines.

import { applyCamera, visibleBounds } from './camera.js';
import { drawSnow } from './snowRenderer.js';
import { drawCaches, drawGate, drawPoles, drawStartLine, drawTreeShadows, drawTrees } from './sceneryRenderer.js';
import { drawKart } from './kartRenderer.js';
import { drawEffects, drawPucks, drawSnowfall } from './effectsRenderer.js';

export function drawWorld(ctx, race, view, camera, painter, scenery, fx, time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#eef3fc';
  ctx.fillRect(0, 0, view.w, view.h);
  applyCamera(ctx, camera, view);
  const b = visibleBounds(camera, view);
  drawSnow(ctx, painter, race.snow, b);
  drawStartLine(ctx, scenery);
  drawTreeShadows(ctx, race.track, b);
  drawPoles(ctx, scenery, b);
  drawCaches(ctx, race.caches, b, time);
  drawPucks(ctx, race, time);
  const order = [...race.karts].sort((a, b2) => a.y - b2.y);
  for (const kart of order) drawKart(ctx, kart, time);
  drawEffects(ctx, fx);
  drawGate(ctx, scenery);
  drawTrees(ctx, race.track, b);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawSpeedLines(ctx, race.karts[0], view, time);
  drawSnowfall(ctx, fx, view, time);
  // Low sun: warm at the top-left, cool at the far corner.
  const g = ctx.createLinearGradient(0, 0, view.w, view.h);
  g.addColorStop(0, 'rgba(255, 214, 150, 0.16)');
  g.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  g.addColorStop(1, 'rgba(40, 60, 150, 0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
}

function drawSpeedLines(ctx, kart, view, time) {
  if (kart.boostT <= 0) return;
  const cx = view.w / 2;
  const cy = view.h / 2;
  ctx.strokeStyle = kart.boostTier >= 3 ? 'rgba(255, 90, 215, 0.45)' : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.39996 + Math.floor(time * 20) * 0.7;
    const r0 = Math.max(view.w, view.h) * (0.36 + ((i * 37) % 10) * 0.012);
    const r1 = r0 + 90;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
}
