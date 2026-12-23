// The race itself: the countdown, the field driving step by step, items and pucks, real laps,
// positions, the finish and the record the results screen tells its story from. Everything here
// runs at a fixed step from a seed, with no browser needed, so a test can replay a race exactly.

import { STEP, COUNTDOWN, LAPS, LAUNCH } from '../core/tuning.js';
import { giveBoost } from '../kart/boost.js';
import { createRandom } from '../core/seededRandom.js';
import { createSnowField, refillSnow } from '../snow/snowField.js';
import { collideKarts, createKart, stepKart } from '../kart/kartPhysics.js';
import { createCaches, updateCaches } from '../items/itemCaches.js';
import { updatePucks, useItem } from '../items/itemEffects.js';
import { DRIVERS } from '../rivals/driverRoster.js';
import { buildRacingLine } from '../rivals/racingLine.js';
import { createRivalBrain, driveRival } from '../rivals/rivalDriver.js';
import { createLapTracker, towKart, updateLapTracker } from './lapTracker.js';
import { gridSlots } from './startingGrid.js';

const IDLE = { throttle: 0, brake: 0, steer: 0, drift: false, useItem: false };

export function createRace(track, options = {}) {
  const seed = options.seed ?? 1;
  const rng = createRandom(seed);
  const laps = options.laps ?? LAPS;
  const slots = gridSlots(track, DRIVERS.length);
  // Player at the back of the grid; rivals fill the slots ahead in roster order.
  const order = [...DRIVERS.keys()].slice(1).concat(0);
  const karts = [];
  const trackers = [];
  const brains = [];
  DRIVERS.forEach((driver, id) => {
    const slot = slots[order.indexOf(id)];
    karts.push(createKart(id, driver, slot.x, slot.y, slot.heading));
    trackers.push(createLapTracker(track, slot.s));
    brains.push(createRivalBrain(driver.profile, createRandom(seed * 131 + id * 7919)));
  });
  const race = {
    track,
    seed,
    laps,
    rng,
    snow: createSnowField(track),
    line: buildRacingLine(track.main),
    karts,
    trackers,
    brains,
    caches: createCaches(track),
    pucks: [],
    glazes: [],
    bursts: [],
    phase: 'countdown',
    countdown: COUNTDOWN,
    frame: 0,
    t: 0,
    finishOrder: [],
    events: [],
    history: [],
    autopilot: !!options.autopilot,
    untilAllFinish: !!options.untilAllFinish,
    resultsAt: null,
  };
  race.log = (type, kart, extra = {}) => race.events.push({ t: race.t, type, kart: kart.id, lap: trackers[kart.id].laps + 1, place: kart.place, ...extra });
  race.onHit = (by, victim, item) => {
    if (by) by.stats.hitsLanded += 1;
    race.log('hit', victim, { by: by ? by.id : -1, item });
  };
  updatePlaces(race);
  return race;
}

function updatePlaces(race) {
  const ranked = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishRank - b.finishRank;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return race.trackers[b.id].progress - race.trackers[a.id].progress;
  });
  ranked.forEach((kart, i) => {
    if (kart.place !== undefined && kart.place !== i + 1 && race.phase === 'racing' && i === 0) race.log('lead', kart);
    kart.place = i + 1;
  });
  return ranked;
}

/** One fixed step of the race. `playerInput` drives kart 0 unless the race runs on autopilot. */
export function stepRace(race, playerInput = IDLE) {
  const dt = STEP;
  race.frame += 1;
  for (const burst of race.bursts) burst.t += dt;
  race.bursts = race.bursts.filter((b) => b.t < 1.2);
  if (race.phase === 'countdown') {
    const player = race.karts[0];
    if (!race.autopilot) {
      if (playerInput.throttle && player.launchPress === undefined) player.launchPress = race.countdown;
      if (!playerInput.throttle && race.countdown > LAUNCH.window) player.launchPress = undefined;
    }
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.countdown = 0;
      launchField(race);
    }
    return;
  }
  if (race.phase === 'results') return;
  race.t += dt;

  for (const kart of race.karts) {
    const tracker = race.trackers[kart.id];
    const brain = race.brains[kart.id];
    let input;
    if (kart.isPlayer && !race.autopilot && !kart.finished) input = playerInput;
    else input = driveRival(brain, kart, tracker, race, dt);
    if (kart.finished) input = { ...input, throttle: 0.5, useItem: false, drift: false };
    if (kart.towFlashT > 0) {
      kart.towFlashT -= dt;
      input = IDLE;
    }
    if (kart.buriedT > 0) kart.buriedT -= dt;
    if (input.useItem && kart.item) useItem(race, kart);
    if (kart.drift.active && kart.drift.charge > kart.stats.bestDrift) kart.stats.bestDrift = kart.drift.charge;
    stepKart(kart, input, race, dt);
  }
  collideKarts(race.karts, race);
  updatePucks(race, dt);
  updateCaches(race, dt);
  refillSnow(race.snow, dt);

  for (const kart of race.karts) {
    const tracker = race.trackers[kart.id];
    const what = updateLapTracker(tracker, race.track, kart, race.t, race.laps, dt);
    if (what === 'tow') {
      towKart(tracker, race.track, kart);
      race.log('tow', kart);
    } else if (what === 'lap') race.log('lap', kart);
    else if (what === 'finish' && !kart.finished) {
      kart.finished = true;
      kart.finishTime = race.t;
      kart.finishRank = race.finishOrder.length;
      race.finishOrder.push(kart.id);
      race.log('finish', kart);
    }
  }
  updatePlaces(race);
  if (race.frame % 15 === 0) race.history.push({ t: race.t, places: race.karts.map((k) => k.place), laps: race.trackers.map((tr) => tr.laps) });

  const player = race.karts[0];
  // After the player's finish the field races on to the line; stragglers get a projected time.
  if (player.finished && race.resultsAt === null && !race.untilAllFinish) race.resultsAt = race.t + 20;
  const allDone = race.karts.every((k) => k.finished);
  if ((race.resultsAt !== null && race.t >= race.resultsAt) || allDone || race.t > 60 * 8) finishRace(race);
}

/**
 * The launch: throttle pressed inside the last LAUNCH.window seconds of the countdown gives a
 * boost off the line; pressed and held from too early bogs the engine down for a moment.
 * Rivals launch well as often as their skill allows.
 */
function launchField(race) {
  for (const kart of race.karts) {
    let press;
    if (kart.isPlayer && !race.autopilot) press = kart.launchPress;
    else {
      const brain = race.brains[kart.id];
      press = brain.rng.next() < 0.25 + 0.5 * brain.profile.skill ? LAUNCH.window * 0.5 : 1;
    }
    if (press !== undefined && press <= LAUNCH.window) {
      giveBoost(kart, LAUNCH.boost, 1);
      kart.launch = 'good';
    } else if (press !== undefined && press > LAUNCH.bogAfter) {
      kart.towFlashT = LAUNCH.bog;
      kart.launch = 'bog';
    }
  }
}

/** Close the race: karts still running get a time from their pace so the table is complete. */
export function finishRace(race) {
  const L = race.track.main.length;
  const runners = race.karts.filter((k) => !k.finished).sort((a, b) => race.trackers[b.id].progress - race.trackers[a.id].progress);
  for (const kart of runners) {
    const tr = race.trackers[kart.id];
    const left = race.laps * L - tr.progress;
    const pace = Math.max(120, tr.progress / Math.max(1, race.t));
    kart.finished = true;
    kart.projected = true;
    kart.finishTime = race.t + left / pace;
    kart.finishRank = race.finishOrder.length;
    race.finishOrder.push(kart.id);
  }
  updatePlaces(race);
  race.phase = 'results';
}

export function runSteps(race, steps, input = IDLE) {
  for (let i = 0; i < steps; i += 1) stepRace(race, input);
}
