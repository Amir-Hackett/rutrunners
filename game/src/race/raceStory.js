// Turns the race record into the story the results screen tells: who led and for how long, who
// broke the trail and who rode it, the hit that swung the race most, the shortcut that was
// ploughed open and by whom, and a note for every driver.

const KIND_NAMES = { puck: 'puck', plough: 'plough', heap: 'heap', squall: 'squall', snowball: 'snowball' };

/** The player's biggest climb inside any five seconds: places gained, and on which lap. */
function biggestClimb(race) {
  const h = race.history;
  let best = { gain: 0, lap: 1 };
  let j = 0;
  for (let i = 0; i < h.length; i += 1) {
    while (h[j].t < h[i].t - 5) j += 1;
    for (let k = j; k < i; k += 1) {
      const gain = h[k].places[0] - h[i].places[0];
      if (gain > best.gain) best = { gain, lap: h[i].laps[0] + 1, from: h[k].places[0], to: h[i].places[0] };
    }
  }
  return best;
}

function placeAt(race, id, t) {
  let place = null;
  for (const h of race.history) {
    if (h.t > t) break;
    place = h.places[id];
  }
  return place ?? race.karts[id].place;
}

export function trailShare(kart) {
  const total = kart.stats.trailBroken + kart.stats.rutRidden;
  return total > 0 ? kart.stats.trailBroken / total : 0;
}

export function tellRaceStory(race) {
  const karts = race.karts;
  const name = (id) => (id === 0 ? 'you' : karts[id].name.split(' ')[0]);
  const lines = [];

  // Lead time from the position history.
  const ledFor = karts.map(() => 0);
  let lastT = 0;
  for (const h of race.history) {
    const leader = h.places.indexOf(1);
    if (leader >= 0) ledFor[leader] += h.t - lastT;
    lastT = h.t;
  }
  const leadChanges = race.events.filter((e) => e.type === 'lead').length;
  const topLeader = ledFor.indexOf(Math.max(...ledFor));
  lines.push(`${name(topLeader)} led for ${Math.round(ledFor[topLeader])}s; the lead changed ${leadChanges} time${leadChanges === 1 ? '' : 's'}.`);

  // The trail-breaker: the one who carved the most fresh snow.
  const shares = karts.map(trailShare);
  const breaker = shares.indexOf(Math.max(...shares));
  const rider = shares.indexOf(Math.min(...shares));
  lines.push(`${name(breaker)} broke trail ${Math.round(shares[breaker] * 100)}% of the way; ${name(rider)} rode the ruts for all but ${Math.round(shares[rider] * 100)}%.`);

  // The hit that cost the most places.
  let swing = null;
  for (const e of race.events) {
    if (e.type !== 'hit') continue;
    const before = placeAt(race, e.kart, e.t - 0.3);
    const after = placeAt(race, e.kart, e.t + 4);
    const lost = after - before;
    if (!swing || lost > swing.lost) swing = { ...e, before, after, lost };
  }
  if (swing && swing.lost > 0) {
    const owner = swing.by === 0 ? 'your' : `${name(swing.by)}'s`;
    const by = swing.by >= 0 ? `${owner} ${KIND_NAMES[swing.item]}` : 'a pile-up';
    lines.push(`Biggest swing: ${by} spun ${name(swing.kart)} on lap ${swing.lap}, ${ordinalShort(swing.before)} to ${ordinalShort(swing.after)}.`);
  } else if (swing) {
    lines.push(`${race.events.filter((e) => e.type === 'hit').length} hits landed, and none cost a place.`);
  }

  // Shortcuts.
  const cutUses = race.track.shortcuts.map(() => 0);
  const firstThrough = race.track.shortcuts.map(() => null);
  race.trackers.forEach((tr, id) => {
    for (const key of tr.cutsTaken) {
      const c = Number(key.split(':')[1]);
      cutUses[c] += 1;
      const lap = Number(key.split(':')[0]);
      if (!firstThrough[c] || lap < firstThrough[c].lap) firstThrough[c] = { id, lap };
    }
  });
  const best = cutUses.indexOf(Math.max(...cutUses));
  if (cutUses[best] > 0) {
    lines.push(`${race.track.shortcuts[best].name} was taken ${cutUses[best]} times, first ploughed by ${name(firstThrough[best].id)} on lap ${firstThrough[best].lap + 1}.`);
  } else lines.push('Nobody dared the powder shortcuts.');

  const notes = karts.map((k) => {
    const bits = [];
    if (ledFor[k.id] > 3) bits.push(`led ${Math.round(ledFor[k.id])}s`);
    bits.push(`trail ${Math.round(shares[k.id] * 100)}%`);
    if (k.stats.driftBoosts > 0) bits.push(`${k.stats.driftBoosts} drift boost${k.stats.driftBoosts > 1 ? 's' : ''}`);
    if (k.stats.hitsLanded > 0) bits.push(`${k.stats.hitsLanded} hit${k.stats.hitsLanded > 1 ? 's' : ''}`);
    if (k.stats.spins > 0) bits.push(`spun ${k.stats.spins}`);
    return bits.join(' · ');
  });
  const capitalised = lines.map((line) => line.charAt(0).toUpperCase() + line.slice(1));
  return { lines: capitalised, notes, ledFor, shares, climb: biggestClimb(race) };
}

function ordinalShort(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}
