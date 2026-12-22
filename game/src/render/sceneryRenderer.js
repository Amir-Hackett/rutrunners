// What stands on the snow: orange marker poles along the road edges, the start gate, pines with
// long blue shadows cast away from the low sun, and the lantern crates that hold the items.

import { PALETTE } from './palette.js';

export function buildScenery(track) {
  const main = track.main;
  const poles = [];
  for (let i = 0; i < main.count; i += 9) {
    const nx = -main.ty[i];
    const ny = main.tx[i];
    const off = main.w[i] + 7;
    poles.push({ x: main.x[i] + nx * off, y: main.y[i] + ny * off, stripe: (i / 9) % 2 });
    poles.push({ x: main.x[i] - nx * off, y: main.y[i] - ny * off, stripe: (i / 9 + 1) % 2 });
  }
  const gate = { x: main.x[0], y: main.y[0], tx: main.tx[0], ty: main.ty[0], w: main.w[0] };
  return { poles, gate };
}

function inView(b, x, y, r = 40) {
  return x > b.x0 - r && x < b.x1 + r && y > b.y0 - r && y < b.y1 + r;
}

export function drawStartLine(ctx, scenery) {
  const g = scenery.gate;
  const nx = -g.ty;
  const ny = g.tx;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(Math.atan2(ny, nx));
  // A dyed band across the road, checked in the team's two colours of the gate.
  const w = g.w + 4;
  const cells = 12;
  for (let i = 0; i < cells; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      ctx.fillStyle = (i + j) % 2 === 0 ? 'rgba(232, 50, 60, 0.85)' : 'rgba(250, 250, 255, 0.9)';
      ctx.fillRect(-w + (i * 2 * w) / cells, -6 + j * 6, (2 * w) / cells, 6);
    }
  }
  ctx.restore();
}

export function drawPoles(ctx, scenery, b) {
  for (const p of scenery.poles) {
    if (!inView(b, p.x, p.y)) continue;
    ctx.strokeStyle = PALETTE.shadow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 14, p.y + 17);
    ctx.stroke();
    ctx.fillStyle = p.stripe ? PALETTE.pole : '#1b1d2a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGate(ctx, scenery) {
  const g = scenery.gate;
  const nx = -g.ty;
  const ny = g.tx;
  const w = g.w + 16;
  const ax = g.x + nx * w;
  const ay = g.y + ny * w;
  const bx = g.x - nx * w;
  const by = g.y - ny * w;
  // Shadow of the banner, thrown down-right by the sun.
  ctx.strokeStyle = 'rgba(38, 52, 110, 0.28)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(ax + 40, ay + 50);
  ctx.lineTo(bx + 40, by + 50);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.gate;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    ctx.fillStyle = '#1b1d2a';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTreeShadows(ctx, track, b) {
  ctx.fillStyle = 'rgba(48, 64, 140, 0.2)';
  for (const t of track.trees) {
    if (!inView(b, t.x, t.y, 90)) continue;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(0.87);
    ctx.beginPath();
    ctx.ellipse(t.r * 1.5, 0, t.r * 1.9, t.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawTrees(ctx, track, b) {
  for (const t of track.trees) {
    if (!inView(b, t.x, t.y)) continue;
    const r = t.r;
    // Layered star of boughs, snow caught on the sunny side.
    for (let layer = 0; layer < 3; layer += 1) {
      const rr = r * (1.25 - layer * 0.33);
      ctx.fillStyle = layer === 0 ? PALETTE.pineDark : PALETTE.pine;
      ctx.beginPath();
      const points = 7;
      for (let i = 0; i <= points * 2; i += 1) {
        const a = (i / (points * 2)) * Math.PI * 2 + layer * 0.4 + t.x * 0.01;
        const rad = i % 2 === 0 ? rr : rr * 0.62;
        const x = t.x + Math.cos(a) * rad;
        const y = t.y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.fill();
      ctx.fillStyle = t.kind === 1 ? 'rgba(240, 246, 255, 0.95)' : 'rgba(233, 241, 251, 0.75)';
      ctx.beginPath();
      ctx.arc(t.x - rr * 0.28, t.y - rr * 0.3, rr * (t.kind === 1 ? 0.62 : 0.42), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawCaches(ctx, caches, b, time) {
  for (const c of caches) {
    if (!inView(b, c.x, c.y)) continue;
    if (c.cooldown > 0) {
      ctx.strokeStyle = 'rgba(255, 178, 30, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 8 * (1 - c.cooldown / 3.5) + 3, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 + c.spin);
    ctx.fillStyle = `rgba(255, 190, 60, ${0.25 + pulse * 0.2})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 17 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(38, 52, 110, 0.3)';
    ctx.fillRect(c.x - 7, c.y - 3, 16, 14);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.PI / 4 + Math.sin(time * 1.5 + c.spin) * 0.25);
    ctx.fillStyle = PALETTE.amber;
    ctx.strokeStyle = '#5a2a00';
    ctx.lineWidth = 2;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.fillStyle = '#fff6d8';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
}
