// The screens around the race: the title with the controls, the pause card, and the results,
// which tell this race's own story (who led, who broke trail, the swing, the shortcut) beside the
// finishing order and a chart of every driver's position through the race.

import { ITEM_KINDS } from '../items/itemTable.js';
import { drawItemIcon } from './hudRenderer.js';
import { FONT, PALETTE, formatTime, ordinal } from './palette.js';

function card(ctx, x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(16, 25, 58, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
}

export function drawTitle(ctx, view, state) {
  const W = view.w;
  const H = view.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(16, 25, 58, 0.35)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.min(96, W * 0.08)}px ${FONT}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeText('RUTRUNNERS', W / 2, H * 0.17);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('RUTRUNNERS', W / 2, H * 0.17);
  ctx.font = `700 20px ${FONT}`;
  ctx.lineWidth = 5;
  const sub = 'Every kart carves the snow. Lead and you break trail. Follow and you ride the ruts.';
  ctx.strokeText(sub, W / 2, H * 0.17 + 62);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(sub, W / 2, H * 0.17 + 62);

  const cw = Math.min(760, W - 40);
  const cx = W / 2 - cw / 2;
  const cy = H * 0.17 + 96;
  card(ctx, cx, cy, cw, 300);
  ctx.textAlign = 'left';
  const rows = [
    ['W / ↑', 'accelerate'],
    ['S / ↓', 'brake, reverse'],
    ['A D / ← →', 'steer'],
    ['SPACE (hold)', 'drift; let go to boost'],
    ['E / SHIFT / click', 'use item'],
    ['P / ESC', 'pause'],
    ['M', 'sound on / off'],
  ];
  rows.forEach(([key, what], i) => {
    const y = cy + 30 + i * 30;
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(key, cx + 24, y);
    ctx.fillStyle = '#e7ecff';
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(what, cx + 200, y);
  });
  const ix = cx + cw - 250;
  ctx.fillStyle = '#c9d2f2';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('ITEMS FROM THE AMBER CRATES', ix, cy + 30);
  Object.entries(ITEM_KINDS).forEach(([kind, def], i) => {
    const y = cy + 70 + i * 52;
    drawItemIcon(ctx, kind, ix + 18, y, 34);
    ctx.fillStyle = def.color;
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(def.name, ix + 44, y - 9);
    ctx.fillStyle = '#c9d2f2';
    ctx.font = `500 12px ${FONT}`;
    wrapText(ctx, def.hint, ix + 44, y + 9, 196, 14);
  });
  ctx.textAlign = 'center';
  ctx.font = `800 24px ${FONT}`;
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(255, 255, 255, ${blink})`;
  ctx.lineWidth = 5;
  ctx.strokeText(`PRESS ENTER OR CLICK TO RACE  ·  ${state.trackName.toUpperCase()}  ·  ${state.laps} LAPS`, W / 2, cy + 336);
  ctx.fillText(`PRESS ENTER OR CLICK TO RACE  ·  ${state.trackName.toUpperCase()}  ·  ${state.laps} LAPS`, W / 2, cy + 336);
  if (state.trackCount > 1) {
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.strokeText('T: next track', W / 2, cy + 368);
    ctx.fillText('T: next track', W / 2, cy + 368);
  }
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = w;
      yy += lineH;
    } else line = test;
  }
  ctx.fillText(line, x, yy);
}

export function drawPause(ctx, view) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(16, 25, 58, 0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillText('PAUSED', view.w / 2, view.h / 2 - 30);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('P / ESC to resume  ·  R to restart  ·  Q to quit to title', view.w / 2, view.h / 2 + 30);
}

export function drawResults(ctx, race, story, view, time) {
  const W = view.w;
  const H = view.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(16, 25, 58, 0.3)';
  ctx.fillRect(0, 0, W, H);
  const player = race.karts[0];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 54px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = PALETTE.ink;
  const head = player.place === 1 ? 'YOU WIN!' : `YOU FINISH ${ordinal(player.place).toUpperCase()}`;
  ctx.strokeText(head, W / 2, 84);
  ctx.fillStyle = player.place === 1 ? PALETTE.amber : '#ffffff';
  ctx.fillText(head, W / 2, 84);

  const tw = Math.min(560, W * 0.46);
  const tx = W / 2 - tw - 10;
  const ty = 128;
  card(ctx, tx, ty, tw, 64 + race.karts.length * 44);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c9d2f2';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('FINISH', tx + 20, ty + 26);
  ctx.fillText(race.track.name.toUpperCase(), tx + 110, ty + 26);
  const order = race.finishOrder.map((id) => race.karts[id]);
  const winTime = order[0].finishTime;
  order.forEach((k, i) => {
    const y = ty + 62 + i * 44;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255, 178, 30, 0.18)';
      ctx.fillRect(tx + 8, y - 20, tw - 16, 40);
    }
    ctx.fillStyle = i === 0 ? PALETTE.amber : '#ffffff';
    ctx.font = `900 24px ${FONT}`;
    ctx.fillText(String(i + 1), tx + 22, y);
    ctx.fillStyle = k.color;
    ctx.fillRect(tx + 52, y - 11, 22, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = `${k.isPlayer ? 900 : 700} 20px ${FONT}`;
    ctx.fillText(k.isPlayer ? 'YOU' : k.name, tx + 86, y - 7);
    ctx.fillStyle = '#aab6e4';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(story.notes[k.id], tx + 86, y + 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText(i === 0 ? formatTime(k.finishTime) : `+${(k.finishTime - winTime).toFixed(2)}${k.projected ? '*' : ''}`, tx + tw - 20, y);
    ctx.textAlign = 'left';
  });

  const sx = W / 2 + 10;
  const sw = Math.min(560, W * 0.46);
  card(ctx, sx, ty, sw, 64 + race.karts.length * 44);
  ctx.fillStyle = '#c9d2f2';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('HOW THIS RACE WENT', sx + 20, ty + 26);
  drawPlaceChart(ctx, race, sx + 20, ty + 46, sw - 40, 120);
  ctx.font = `600 16px ${FONT}`;
  let y = ty + 190;
  for (const line of story.lines) {
    ctx.fillStyle = '#ffffff';
    y = wrapLines(ctx, line, sx + 20, y, sw - 40, 21) + 8;
  }
  ctx.textAlign = 'center';
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * Math.sin(time * 4)})`;
  ctx.lineWidth = 5;
  ctx.strokeText('ENTER: race again  ·  T: next track  ·  Q: title', W / 2, H - 34);
  ctx.fillText('ENTER: race again  ·  T: next track  ·  Q: title', W / 2, H - 34);
}

function wrapLines(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = w;
      y += lineH;
    } else line = test;
  }
  ctx.fillText(line, x, y);
  return y + lineH;
}

/** One line per driver: their place (1 at the top) through the race. */
function drawPlaceChart(ctx, race, x, y, w, h) {
  const hist = race.history;
  if (hist.length < 2) return;
  const n = race.karts.length;
  const tMax = hist[hist.length - 1].t;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  for (let p = 1; p <= n; p += 1) {
    const yy = y + ((p - 1) / (n - 1)) * h;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy);
    ctx.stroke();
  }
  // Lap marks from the leader's laps.
  ctx.fillStyle = '#aab6e4';
  ctx.font = `700 11px ${FONT}`;
  let lastLap = 0;
  for (const h2 of hist) {
    const lap = Math.max(...h2.laps);
    if (lap > lastLap && lap < race.laps) {
      lastLap = lap;
      const xx = x + (h2.t / tMax) * w;
      ctx.fillRect(xx, y - 4, 1, h + 8);
      ctx.fillText(`L${lap + 1}`, xx + 3, y - 2);
    }
  }
  for (const k of [...race.karts].reverse()) {
    ctx.strokeStyle = k.color;
    ctx.lineWidth = k.isPlayer ? 5 : 3;
    ctx.beginPath();
    hist.forEach((h2, i) => {
      const xx = x + (h2.t / tMax) * w;
      const yy = y + ((h2.places[k.id] - 1) / (n - 1)) * h;
      if (i === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    });
    ctx.stroke();
  }
}
