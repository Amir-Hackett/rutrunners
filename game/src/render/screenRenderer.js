// The screens around the race: the title with the controls, the cup and the seven items, the
// pause card, the finish (a huge place, four tiles from this race and one line of its story) and
// the cup standings after each race.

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

  const cw = Math.min(940, W - 40);
  const cx = W / 2 - cw / 2;
  const cy = H * 0.17 + 96;
  card(ctx, cx, cy, cw, 330);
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
  const ix = cx + cw - 470;
  ctx.fillStyle = '#c9d2f2';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('SEVEN ITEMS, ALL MADE OF SNOW', ix, cy + 30);
  Object.entries(ITEM_KINDS).forEach(([kind, def], i) => {
    const y = cy + 66 + i * 38;
    drawItemIcon(ctx, kind, ix + 16, y, 28);
    ctx.fillStyle = def.color;
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText(def.name, ix + 40, y - 8);
    ctx.fillStyle = '#c9d2f2';
    ctx.font = `500 12px ${FONT}`;
    ctx.fillText(def.hint, ix + 40, y + 9);
  });
  ctx.textAlign = 'center';
  ctx.font = `800 24px ${FONT}`;
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(255, 255, 255, ${blink})`;
  ctx.lineWidth = 5;
  const go = `PRESS ENTER OR CLICK TO RACE THE ${state.cupName.toUpperCase()}  ·  ${state.cupTracks.length} TRACKS  ·  ${state.laps} LAPS EACH`;
  ctx.strokeText(go, W / 2, cy + 364);
  ctx.fillText(go, W / 2, cy + 364);
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  const sub2 = `${state.cupTracks.join(' → ')}   ·   C: next cup (${state.cupCount} cups)  ·  T: next track behind`;
  ctx.strokeText(sub2, W / 2, cy + 396);
  ctx.fillText(sub2, W / 2, cy + 396);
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

/**
 * The finish, read in a glance: a huge place, four big tiles from this race (time, time in the
 * lead, trail broken, the biggest swing) and one line of the race's story. The finishing order
 * waits for the cup standings.
 */
export function drawFinish(ctx, race, story, view, time, next) {
  const W = view.w;
  const H = view.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const p = race.karts[0];
  const shade = ctx.createLinearGradient(0, H * 0.45, 0, H);
  shade.addColorStop(0, 'rgba(16, 25, 58, 0)');
  shade.addColorStop(1, 'rgba(16, 25, 58, 0.75)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, H * 0.45, W, H * 0.55);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const u = H / 720;
  const big = ordinal(p.place);
  ctx.font = `900 ${Math.round(190 * u)}px ${FONT}`;
  ctx.lineWidth = 16 * u;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineJoin = 'round';
  const bx = 40 * u;
  const by = 250 * u;
  ctx.strokeText(big, bx, by);
  ctx.fillStyle = p.place === 1 ? PALETTE.amber : '#ffffff';
  ctx.fillText(big, bx, by);
  ctx.font = `900 ${Math.round(30 * u)}px ${FONT}`;
  ctx.lineWidth = 8 * u;
  const sub = p.place === 1 ? 'FIRST THROUGH THE GATE' : 'ACROSS THE LINE';
  ctx.fillStyle = '#ffffff';
  [sub, race.track.name.toUpperCase()].forEach((text, i) => {
    ctx.strokeText(text, bx + 8 * u, by + (42 + i * 36) * u);
    ctx.fillText(text, bx + 8 * u, by + (42 + i * 36) * u);
  });

  const climb = story.climb;
  const tiles = [
    ['RACE TIME', formatTime(p.finishTime || race.t), '#ffffff'],
    ['LED FOR', `${Math.round(story.ledFor[0])} s`, PALETTE.amber],
    ['TRAIL BROKEN', `${Math.round(story.shares[0] * 100)}%`, '#8fd3ff'],
    ['BIGGEST SWING', climb.gain > 0 ? `+${climb.gain} places` : 'held on', '#ff9a6a'],
  ];
  const gap = 14 * u;
  const tw = (W - 80 * u - gap * 3) / 4;
  const th = 118 * u;
  const ty = H - th - 92 * u;
  tiles.forEach(([label, value, color], i) => {
    const tx = 40 * u + i * (tw + gap);
    card(ctx, tx, ty, tw, th, 0.9);
    ctx.fillStyle = color;
    ctx.fillRect(tx, ty, tw, 6 * u);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c9d2f2';
    ctx.font = `800 ${Math.round(20 * u)}px ${FONT}`;
    ctx.fillText(label, tx + 18 * u, ty + 38 * u);
    ctx.fillStyle = color;
    ctx.font = `900 ${Math.round(54 * u)}px ${FONT}`;
    ctx.fillText(value, tx + 16 * u, ty + 98 * u);
  });
  // One line of the story: the swing if there was one, else who led.
  const line = story.lines[2] && story.lines[2].startsWith('Biggest') ? story.lines[2] : story.lines[0];
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(24 * u)}px ${FONT}`;
  ctx.lineWidth = 6 * u;
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeText(line, W / 2, H - 52 * u);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, W / 2, H - 52 * u);
  ctx.font = `800 ${Math.round(17 * u)}px ${FONT}`;
  ctx.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * Math.sin(time * 4)})`;
  ctx.fillText(next, W / 2, H - 20 * u);
  ctx.textBaseline = 'middle';
}

/** The cup table after a race: points so far, this race's place and points, and what is next. */
export function drawStandings(ctx, cup, table, won, race, view, time, next) {
  const W = view.w;
  const H = view.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(16, 25, 58, 0.55)';
  ctx.fillRect(0, 0, W, H);
  const u = H / 720;
  const cw = Math.min(W - 40 * u, 760 * u);
  const rowH = 48 * u;
  const ch = 130 * u + table.length * rowH;
  const cx = W / 2 - cw / 2;
  const cy = Math.max(44 * u, (H - ch) / 2 - 20 * u);
  card(ctx, cx, cy, cw, ch, 0.92);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 ${Math.round(38 * u)}px ${FONT}`;
  ctx.fillText(cup.name.toUpperCase(), cx + 28 * u, cy + 42 * u);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#c9d2f2';
  ctx.font = `800 ${Math.round(20 * u)}px ${FONT}`;
  ctx.fillText(`AFTER RACE ${cup.round} OF ${cup.tracks.length} · ${race.track.name.toUpperCase()}`, cx + cw - 28 * u, cy + 44 * u);
  ctx.font = `700 ${Math.round(15 * u)}px ${FONT}`;
  ctx.fillText('THIS RACE', cx + cw - 150 * u, cy + 88 * u);
  ctx.fillText('POINTS', cx + cw - 28 * u, cy + 88 * u);
  table.forEach((row, i) => {
    const k = race.karts[row.id];
    const y = cy + 122 * u + i * rowH;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255, 178, 30, 0.22)';
      ctx.fillRect(cx + 12 * u, y - rowH / 2 + 3, cw - 24 * u, rowH - 6);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? PALETTE.amber : '#ffffff';
    ctx.font = `900 ${Math.round(28 * u)}px ${FONT}`;
    ctx.fillText(String(i + 1), cx + 28 * u, y);
    ctx.fillStyle = k.color;
    ctx.fillRect(cx + 70 * u, y - 13 * u, 26 * u, 26 * u);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 70 * u, y - 13 * u, 26 * u, 26 * u);
    ctx.fillStyle = '#ffffff';
    ctx.font = `${k.isPlayer ? 900 : 700} ${Math.round(24 * u)}px ${FONT}`;
    ctx.fillText(k.isPlayer ? 'YOU' : k.name, cx + 112 * u, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#aab6e4';
    ctx.font = `700 ${Math.round(20 * u)}px ${FONT}`;
    ctx.fillText(`${ordinal(k.place)}  +${won[row.id]}`, cx + cw - 150 * u, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(28 * u)}px ${FONT}`;
    ctx.fillText(String(row.points), cx + cw - 28 * u, y);
  });
  ctx.textAlign = 'center';
  ctx.font = `800 ${Math.round(20 * u)}px ${FONT}`;
  ctx.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * Math.sin(time * 4)})`;
  ctx.fillText(next, W / 2, cy + ch + 30 * u);
}

