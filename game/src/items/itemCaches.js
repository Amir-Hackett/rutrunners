// Item caches: amber lantern crates set in rows across the road and in the middle of each
// shortcut. Drive through one with empty hands to draw an item; the crate relights a few
// seconds later.

import { ITEMS } from '../core/tuning.js';
import { rollItem } from './itemTable.js';

export function createCaches(track) {
  return track.caches.map((c, i) => ({ id: i, x: c.x, y: c.y, cooldown: 0, spin: i * 0.7 }));
}

export function updateCaches(race, dt) {
  const field = race.karts.length;
  // A little more generous than the crate's look, so a clipped crate still counts.
  const reachSq = ITEMS.cacheRadius * ITEMS.cacheRadius * 1.6;
  for (const cache of race.caches) {
    cache.spin += dt;
    if (cache.cooldown > 0) {
      cache.cooldown = Math.max(0, cache.cooldown - dt);
      continue;
    }
    for (const kart of race.karts) {
      if (kart.finished) continue;
      const dx = kart.x - cache.x;
      const dy = kart.y - cache.y;
      if (dx * dx + dy * dy > reachSq) continue;
      cache.cooldown = ITEMS.cacheRespawn;
      if (kart.item === null && kart.spinT <= 0) {
        kart.item = rollItem(race.rng, kart.place, field);
        kart.itemHeldT = 0;
        race.log('pickup', kart, { item: kart.item });
      }
      break;
    }
  }
}
