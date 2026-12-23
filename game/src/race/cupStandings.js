// Cups: three tracks raced in order, points for every finishing place, and the standings after
// each race. Ties go to the driver with the better finish in the latest race.

import { CUPS } from '../track/trackLayouts.js';

// One entry per finishing place, first to eighth.
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

export function createCup(index, drivers) {
  return { index, name: CUPS[index].name, tracks: CUPS[index].tracks, round: 0, points: drivers.map(() => 0), last: drivers.map(() => 0), results: [] };
}

/** Add one finished race to the cup; returns the points each driver took from it. */
export function recordRace(cup, race) {
  const won = race.karts.map((k) => POINTS[k.place - 1] ?? 0);
  won.forEach((p, id) => {
    cup.points[id] += p;
    cup.last[id] = race.karts[id].place;
  });
  cup.results.push({ track: race.track.index, places: race.karts.map((k) => k.place) });
  cup.round += 1;
  return won;
}

export function standings(cup) {
  return cup.points.map((points, id) => ({ id, points, last: cup.last[id] })).sort((a, b) => b.points - a.points || a.last - b.last);
}

export function cupOver(cup) {
  return cup.round >= cup.tracks.length;
}

export function nextTrack(cup) {
  return cupOver(cup) ? null : cup.tracks[cup.round];
}
