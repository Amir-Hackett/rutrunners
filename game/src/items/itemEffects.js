// What each item does when used, and the slide pucks in flight. A puck carves a thin line in the
// snow as it goes, so you can see where it is heading before it reaches you.

import { ITEMS } from '../core/tuning.js';
import { heapDisc, packDisc } from '../snow/snowField.js';
import { spinKart } from '../kart/spinOut.js';

export function useItem(race, kart) {
  const kind = kart.item;
  if (!kind || kart.spinT > 0) return false;
  kart.item = null;
  kart.stats.items += 1;
  const fx = Math.cos(kart.heading);
  const fy = Math.sin(kart.heading);
  // Pucks leave from just ahead of the nose and heaps land just behind the tail, clear of the
  // kart that used them.
  if (kind === 'puck') {
    const speed = Math.max(ITEMS.puckSpeed, kart.speed + 260);
    race.pucks.push({ x: kart.x + fx * 22, y: kart.y + fy * 22, vx: fx * speed, vy: fy * speed, life: ITEMS.puckLife, owner: kart.id, age: 0, bounces: 0 });
  } else if (kind === 'heap') {
    const x = kart.x - fx * 36;
    const y = kart.y - fy * 36;
    heapDisc(race.snow, x, y, ITEMS.heapRadius, ITEMS.heapDepth);
    race.bursts.push({ kind: 'heap', x, y, t: 0 });
  } else if (kind === 'plough') {
    kart.ploughT = ITEMS.ploughTime;
    race.bursts.push({ kind: 'plough', x: kart.x, y: kart.y, t: 0 });
  } else if (kind === 'squall') {
    for (const other of race.karts) {
      if (other === kart || other.place >= kart.place || other.finished) continue;
      const ox = Math.cos(other.heading);
      const oy = Math.sin(other.heading);
      heapDisc(race.snow, other.x + ox * 30, other.y + oy * 30, ITEMS.squallRadius, ITEMS.squallDepth);
      heapDisc(race.snow, other.x + ox * 90, other.y + oy * 90, ITEMS.squallRadius, ITEMS.squallDepth * 0.8);
      race.bursts.push({ kind: 'squall', x: other.x, y: other.y, t: 0 });
      other.buriedT = 1.2;
    }
  }
  race.log('use', kart, { item: kind });
  return true;
}

export function updatePucks(race, dt) {
  const trees = race.track.trees;
  for (const puck of race.pucks) {
    puck.age += dt;
    puck.life -= dt;
    puck.x += puck.vx * dt;
    puck.y += puck.vy * dt;
    packDisc(race.snow, puck.x, puck.y, 3, 0.75);
    for (const tree of trees) {
      const dx = puck.x - tree.x;
      const dy = puck.y - tree.y;
      const min = tree.r * 0.55 + ITEMS.puckRadius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1;
      const nx = dx / d;
      const ny = dy / d;
      const into = puck.vx * nx + puck.vy * ny;
      puck.vx -= 2 * into * nx;
      puck.vy -= 2 * into * ny;
      puck.x = tree.x + nx * min;
      puck.y = tree.y + ny * min;
      puck.bounces += 1;
      if (puck.bounces > 2) puck.life = 0;
    }
    if (puck.x < 0 || puck.y < 0 || puck.x > race.track.world.w || puck.y > race.track.world.h) puck.life = 0;
    for (const kart of race.karts) {
      if (puck.life <= 0) break;
      if (kart.id === puck.owner && puck.age < 0.4) continue;
      const dx = kart.x - puck.x;
      const dy = kart.y - puck.y;
      const min = ITEMS.puckRadius + 12;
      if (dx * dx + dy * dy > min * min) continue;
      puck.life = 0;
      race.bursts.push({ kind: 'hit', x: kart.x, y: kart.y, t: 0 });
      const owner = race.karts[puck.owner];
      if (spinKart(kart, { by: puck.owner, item: 'puck' })) race.onHit(owner, kart, 'puck');
    }
  }
  race.pucks = race.pucks.filter((p) => p.life > 0);
}
