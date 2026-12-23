// The quiet panels at the edges: the hook line across the top, race position and the field's
// order on the left, lap and clock on the right, the held item bottom-left, the rut meter and
// drift charge bottom-centre, and a minimap bottom-right. The middle of the screen is the track.

import { ITEM_KINDS } from '../items/itemTable.js';
import { snowSpeedFactor } from '../snow/snowField.js';
import { SNOW } from '../core/tuning.js';
import { FONT, PALETTE, formatTime, ordinal } from './palette.js';
import { CUPS, TRACKS } from '../track/trackLayouts.js';
import { DRIVERS } from '../rivals/driverRoster.js';
import { readChoice } from '../race/trailChoice.js';
import { paintSnow } from './snowRenderer.js';

// Height of the totals strip along the bottom edge.
const STRIP = 26;

/** The game's real totals, counted from the tables they live in. */
export function countTotals() {
  return {
    tracks: TRACKS.length,
    cups: CUPS.length,
    karts: DRIVERS.length,
    items: Object.keys(ITEM_KINDS).length,
    shortcuts: TRACKS.reduce((n, t) => n + t.shortcuts.length, 0),
  };
}

function drawTotals(ctx, W, H) {
  const t = countTotals();
  ctx.fillStyle = 'rgba(16, 25, 58, 0.82)';
  ctx.fillRect(0, H - STRIP, W, STRIP);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = '#d7defa';
  ctx.fillText(`${t.tracks} TRACKS  ·  ${t.cups} CUPS  ·  ${t.karts} KARTS  ·  ${t.items} SNOW ITEMS  ·  ${t.shortcuts} POWDER SHORTCUTS  ·  EVERY RUT IS MADE BY A KART`, W / 2, H - STRIP / 2 + 1);
}

/** The live call: each option's time against the plain road, read from the snow this second. */
function drawChoice(ctx, choice, x, y, w) {
  const rows = choice.options;
  const h = 52 + rows.length * 40;
  panel(ctx, x, y, w, h, 0.84);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 17px ${FONT}`;
  const head = choice.kind === 'cut' ? (choice.distance > 0 ? `THE CALL · ${choice.name.toUpperCase()} IN ${choice.distance}` : `THE CALL · IN ${choice.name.toUpperCase()}`) : `THE CALL · NEXT ${choice.distance} UNITS`;
  ctx.fillText(head, x + 14, y + 22);
  rows.forEach((o, i) => {
    const ry = y + 58 + i * 40;
    const best = rows.every((r) => o.delta <= r.delta);
    if (best) {
      ctx.fillStyle = 'rgba(105, 200, 255, 0.18)';
      ctx.fillRect(x + 6, ry - 18, w - 12, 36);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = o.needs && !o.ready ? '#8ea0d8' : '#ffffff';
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText(o.label, x + 14, ry - (o.pace !== undefined || o.needs ? 6 : 0));
    if (o.pace !== undefined || o.needs) {
      ctx.fillStyle = '#aab6e4';
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText(o.needs ? (o.ready ? 'your blade is ready' : 'needs a Plough Blade') : `${o.pace >= 0 ? '+' : ''}${Math.round(o.pace * 100)}% pace vs groomed`, x + 14, ry + 10);
    }
    ctx.textAlign = 'right';
    ctx.font = `900 22px ${FONT}`;
    const d = o.delta;
    ctx.fillStyle = Math.abs(d) < 0.005 ? '#d7defa' : d < 0 ? '#69e08a' : '#ff8a8a';
    ctx.fillText(Math.abs(d) < 0.005 ? '±0.00 s' : `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)} s`, x + w - 14, ry);
  });
}

export const HOOK_LINE = 'EVERY KART CARVES THE SNOW  ·  LEAD AND YOU BREAK TRAIL  ·  FOLLOW AND YOU RIDE THE RUTS';

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(16, 25, 58, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

export function drawItemIcon(ctx, kind, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'puck') {
    ctx.fillStyle = '#ffcf3a';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16182a';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffcf3a';
    ctx.lineWidth = s * 0.07;
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.05);
    ctx.lineTo(-s * 0.48, s * 0.05);
    ctx.moveTo(-s * 0.72, -s * 0.15);
    ctx.lineTo(-s * 0.5, -s * 0.15);
    ctx.stroke();
  } else if (kind === 'heap') {
    ctx.fillStyle = '#7f9ad8';
    ctx.beginPath();
    ctx.ellipse(s * 0.06, s * 0.08, s * 0.46, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6f9ff';
    ctx.beginPath();
    ctx.ellipse(-s * 0.04, -s * 0.02, s * 0.42, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-s * 0.12, -s * 0.12, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'plough') {
    ctx.fillStyle = '#ff7a3d';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.45);
    ctx.lineTo(s * 0.4, 0);
    ctx.lineTo(-s * 0.3, s * 0.45);
    ctx.lineTo(-s * 0.1, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'squall') {
    ctx.strokeStyle = '#c9a8ff';
    ctx.lineWidth = s * 0.09;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, s * (0.15 + i * 0.12), i * 1.3, i * 1.3 + Math.PI * 1.2);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  } else if (kind === 'glaze') {
    ctx.fillStyle = '#8fe3ff';
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.3);
    ctx.lineTo(s * 0.3, -s * 0.3);
    ctx.lineTo(s * 0.22, s * 0.35);
    ctx.lineTo(-s * 0.22, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-s * 0.36, -s * 0.38, s * 0.72, s * 0.1);
    ctx.fillRect(-s * 0.1, -s * 0.15, s * 0.08, s * 0.35);
  } else if (kind === 'shoes') {
    ctx.fillStyle = '#ffd24a';
    for (const dx of [-0.2, 0.2]) {
      ctx.beginPath();
      ctx.ellipse(dx * s, 0, s * 0.14, s * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#8a5a14';
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    for (const y of [-0.15, 0.05, 0.25]) {
      ctx.moveTo(-s * 0.32, y * s);
      ctx.lineTo(s * 0.32, y * s);
    }
    ctx.stroke();
  } else if (kind === 'ball') {
    ctx.fillStyle = '#f6f9ff';
    ctx.beginPath();
    ctx.arc(s * 0.05, 0, s * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9c6ee';
    ctx.beginPath();
    ctx.arc(s * 0.12, s * 0.08, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = s * 0.06;
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.1);
    ctx.lineTo(-s * 0.4, s * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, race, view, ui) {
  const player = race.karts[0];
  const tracker = race.trackers[0];
  const W = view.w;
  const H = view.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.textBaseline = 'middle';

  // Hook line.
  ctx.fillStyle = 'rgba(16, 25, 58, 0.82)';
  ctx.fillRect(0, 0, W, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(HOOK_LINE, W / 2, 18);
  // The finish and the standings have their own big type; only the hook line stays.
  if (ui && ui.results) return;

  // Position and the order of the field.
  // Big enough to read when the whole frame is shrunk to a thumbnail.
  ctx.font = `900 112px ${FONT}`;
  const pos = ordinal(player.place);
  const pw = ctx.measureText(pos).width;
  panel(ctx, 16, 44, pw + 86, 128, 0.84);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(pos, 28, 112);
  ctx.fillStyle = '#d7defa';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(`/${race.karts.length}`, 34 + pw, 136);
  const resultsUp = !!(ui && ui.results);
  const ranked = resultsUp ? [] : [...race.karts].sort((a, b) => a.place - b.place);
  if (!resultsUp) panel(ctx, 16, 178, 184, 24 * ranked.length + 10, 0.62);
  ranked.forEach((k, i) => {
    const y = 195 + i * 24;
    ctx.fillStyle = k.color;
    ctx.fillRect(28, y - 8, 16, 16);
    ctx.fillStyle = k.isPlayer ? '#ffffff' : '#c9d2f2';
    ctx.font = `${k.isPlayer ? 800 : 600} 17px ${FONT}`;
    ctx.fillText(`${k.place}  ${k.isPlayer ? 'YOU' : k.name.split(' ')[0]}`, 52, y + 1);
    if (k.spinT > 0) {
      ctx.fillStyle = '#ff8a8a';
      ctx.fillText('spun', 150, y + 1);
    }
  });

  // Lap and clock.
  const lapNow = Math.min(race.laps, tracker.laps + 1);
  panel(ctx, W - 336, 44, 320, 128, 0.84);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 76px ${FONT}`;
  ctx.fillText(`LAP ${lapNow}/${race.laps}`, W - 30, 100);
  ctx.fillStyle = '#c9d2f2';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(formatTime(race.t), W - 30, 152);

  if (resultsUp) return;

  // Held item.
  const ib = H - STRIP;
  panel(ctx, 16, ib - 112, 96, 96);
  ctx.strokeStyle = player.item ? ITEM_KINDS[player.item].color : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(26, ib - 102, 76, 56, 8);
  ctx.stroke();
  ctx.textAlign = 'center';
  if (player.item) {
    drawItemIcon(ctx, player.item, 64, ib - 74, 50);
    ctx.fillStyle = ITEM_KINDS[player.item].color;
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText(ITEM_KINDS[player.item].short, 64, ib - 30);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText('no item', 64, ib - 74);
    ctx.fillText('drive a crate', 64, ib - 30);
  }

  // Rut meter and drift charge.
  drawTrailMeter(ctx, player, W / 2, H - 64 - STRIP);

  drawMinimap(ctx, race, W - 236, H - 176 - STRIP, 220, 160, ui && ui.painter);
  if (race.phase === 'racing') drawChoice(ctx, readChoice(race, 0), W - 336, 180, 320);
  drawTotals(ctx, W, H);

  if (ui && ui.flash && ui.flash.t > 0) {
    ctx.textAlign = 'center';
    ctx.font = `800 34px ${FONT}`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(ui.flash.text, W / 2, 190);
    ctx.fillStyle = ui.flash.color || '#ffffff';
    ctx.fillText(ui.flash.text, W / 2, 190);
  }
}

function drawTrailMeter(ctx, kart, cx, cy) {
  const w = 340;
  panel(ctx, cx - w / 2, cy - 40, w, 82);
  const groomedPace = snowSpeedFactor(SNOW.groomed);
  const pace = kart.ploughT > 0 ? 1.12 : snowSpeedFactor(kart.depth);
  const gain = Math.round((pace / groomedPace - 1) * 100);
  let label;
  let color;
  if (kart.ploughT > 0) {
    label = 'PLOUGHING';
    color = '#ff7a3d';
  } else if (kart.onIce) {
    label = 'ON ICE · NO GRIP';
    color = '#8fe3ff';
  } else if (kart.trail === 'rut') {
    label = 'RIDING THE RUT';
    color = '#69c8ff';
  } else if (kart.trail === 'breaking') {
    label = 'BREAKING TRAIL';
    color = PALETTE.amber;
  } else if (kart.trail === 'powder') {
    label = 'DEEP POWDER';
    color = '#ff8a8a';
  } else {
    label = 'GROOMED SNOW';
    color = '#d7defa';
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.font = `800 19px ${FONT}`;
  ctx.fillText(label, cx - w / 2 + 16, cy - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`${gain >= 0 ? '+' : ''}${gain}% pace`, cx + w / 2 - 16, cy - 20);

  // Drift charge, three tiers.
  const bx = cx - w / 2 + 16;
  const bw = w - 32;
  const by = cy + 4;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(bx, by, bw, 14);
  const tiers = [0.75, 1.55, 2.5];
  const charge = kart.drift.active ? kart.drift.charge : 0;
  const frac = Math.min(1, charge / tiers[2]);
  const tier = kart.drift.active ? kart.drift.tier : 0;
  ctx.fillStyle = tier > 0 ? PALETTE.tierColors[tier - 1] : '#8ea0d8';
  ctx.fillRect(bx, by, bw * frac, 14);
  if (kart.boostT > 0) {
    ctx.fillStyle = kart.boostTier >= 3 ? '#ff4fd0' : '#ffb21e';
    ctx.fillRect(bx, by, bw * Math.min(1, kart.boostT / 1.5), 14);
  }
  ctx.fillStyle = '#ffffff';
  for (const t of tiers) ctx.fillRect(bx + (bw * t) / tiers[2] - 1, by - 3, 2, 20);
  ctx.textAlign = 'center';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = '#c9d2f2';
  ctx.fillText(kart.boostT > 0 ? 'BOOST' : kart.drift.active ? 'DRIFT CHARGE · release to boost' : 'hold SPACE in a turn to drift', cx, by + 29);
}

function drawMinimap(ctx, race, x, y, w, h, painter) {
  panel(ctx, x, y, w, h, 0.7);
  const track = race.track;
  const main = track.main;
  if (!track.bounds) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < main.count; i += 1) {
      x0 = Math.min(x0, main.x[i] - main.w[i]);
      y0 = Math.min(y0, main.y[i] - main.w[i]);
      x1 = Math.max(x1, main.x[i] + main.w[i]);
      y1 = Math.max(y1, main.y[i] + main.w[i]);
    }
    track.bounds = { x0, y0, w: x1 - x0, h: y1 - y0 };
  }
  const bd = track.bounds;
  const s = Math.min((w - 24) / bd.w, (h - 24) / bd.h);
  const ox = x + (w - bd.w * s) / 2 - bd.x0 * s;
  const oy = y + (h - bd.h * s) / 2 - bd.y0 * s;
  if (painter) {
    // The top-down snow drawing itself, so the ruts and every ploughed cut show from above. A
    // band of rows is repainted each frame; the first call paints the whole field.
    const snow = race.snow;
    const cell = snow.cell;
    const band = Math.ceil(snow.rows / 24);
    painter.band = ((painter.band || 0) + 1) % 24;
    const r0 = painter.band * band;
    paintSnow(painter, snow, painter.painted === -1 ? null : { x0: 0, y0: r0 * cell, x1: snow.cols * cell, y1: (r0 + band) * cell });
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 8);
    ctx.clip();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(painter.canvas, bd.x0 / cell, bd.y0 / cell, bd.w / cell, bd.h / cell, ox + bd.x0 * s, oy + bd.y0 * s, bd.w * s, bd.h * s);
    ctx.restore();
  }
  ctx.strokeStyle = painter ? 'rgba(16, 25, 58, 0.35)' : '#d7defa';
  ctx.lineWidth = painter ? 1.5 : 4;
  ctx.beginPath();
  for (let i = 0; i <= main.count; i += 4) {
    const k = i % main.count;
    if (i === 0) ctx.moveTo(ox + main.x[k] * s, oy + main.y[k] * s);
    else ctx.lineTo(ox + main.x[k] * s, oy + main.y[k] * s);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(143, 211, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 3]);
  for (const cut of track.shortcuts) {
    ctx.beginPath();
    for (let i = 0; i < cut.path.count; i += 3) {
      if (i === 0) ctx.moveTo(ox + cut.path.x[i] * s, oy + cut.path.y[i] * s);
      else ctx.lineTo(ox + cut.path.x[i] * s, oy + cut.path.y[i] * s);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const k of [...race.karts].reverse()) {
    ctx.fillStyle = k.color;
    ctx.strokeStyle = k.isPlayer ? '#fff' : PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox + k.x * s, oy + k.y * s, k.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** Countdown numbers and the lap count over the grid. */
export function drawCountdown(ctx, race, view) {
  const W = view.w;
  const H = view.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const n = Math.ceil(race.countdown - 0.2);
  const text = n > 0 ? String(Math.min(3, n)) : 'GO!';
  const top = Math.max(120, H * 0.19);
  ctx.font = `900 150px ${FONT}`;
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeText(text, W / 2, top);
  ctx.fillStyle = n > 0 ? '#ffffff' : PALETTE.amber;
  ctx.fillText(text, W / 2, top);
  ctx.font = `900 48px ${FONT}`;
  ctx.lineWidth = 9;
  ctx.strokeText(`LAP 1 OF ${race.laps}`, W / 2, top + 100);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`LAP 1 OF ${race.laps}`, W / 2, top + 100);
  ctx.font = `800 20px ${FONT}`;
  ctx.lineWidth = 5;
  const tip = 'hit the throttle on "1" for a launch boost';
  ctx.strokeText(tip, W / 2, top + 142);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(tip, W / 2, top + 142);
}
