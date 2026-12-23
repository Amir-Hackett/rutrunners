// Every number that shapes how a race feels, in one place. World units are roughly screen pixels
// at zoom 1; time is in seconds. The simulation steps at a fixed STEP so a seed and an input
// sequence always give the same race.

export const STEP = 1 / 60;
export const LAPS = 3;
export const COUNTDOWN = 3.2;

// Throttle pressed within `window` seconds of GO: a launch boost. Held from before `bogAfter`: a bog.
export const LAUNCH = {
  window: 0.85,
  bogAfter: 1.7,
  boost: 0.8,
  bog: 0.6,
};

export const KART = {
  length: 30,
  width: 19,
  radius: 12,
  topSpeed: 330,
  accel: 260,
  brake: 520,
  reverseTop: 90,
  turnRate: 2.25,
  grip: 11,
  coastDrag: 0.35,
  overSpeedDrag: 2.6,
};

export const DRIFT = {
  minSpeed: 130,
  grip: 2.4,
  // Yaw while drifting: baseYaw when counter-steering, baseYaw + 2 * steerYaw when steering in.
  baseYaw: 0.5,
  steerYaw: 0.88,
  // Charge needed for each boost tier, and the boost each tier gives on release.
  tiers: [0.75, 1.55, 2.5],
  boosts: [0.55, 1.0, 1.5],
};

export const BOOST = {
  topMul: 1.32,
  accelMul: 2.4,
  maxTime: 2.6,
};

export const SPIN = {
  time: 0.9,
  shield: 1.1,
  keepSpeed: 0.35,
};

// The snow: depth 0 is packed ice-hard rut, 1 is knee-deep powder.
export const SNOW = {
  cell: 4,
  groomed: 0.2,
  powder: 0.78,
  bank: 1.0,
  deepBank: 1.35,
  ice: 0,
  // Speed cap multiplier is 1 - drag * depth (depth clamped to maxDrag depth).
  drag: 0.5,
  maxDragDepth: 1.6,
  // A tyre passing reduces depth by exp(-pack * distance) over the cells it touches.
  pack: 0.12,
  tyreOffset: 6.5,
  tyreRadius: 4.2,
  // Fresh snow drifts back in: depth relaxes toward its base at this rate per second.
  refill: 0.011,
  refillBands: 4,
};

export const ITEMS = {
  cacheRadius: 17,
  cacheRespawn: 3.5,
  puckSpeed: 560,
  puckLife: 2.7,
  puckRadius: 7,
  heapRadius: 30,
  heapDepth: 1.25,
  ploughTime: 3.2,
  ploughRadius: 17,
  ploughTopMul: 1.12,
  squallRadius: 46,
  squallDepth: 0.85,
  glazePatches: 5,
  glazeRadius: 24,
  glazeLife: 9,
  shoesTime: 3.4,
  ballSpeed: 400,
  ballLife: 3.2,
  ballRadius: [8, 24],
  ballGrow: 1.2,
  ballHeap: 0.9,
};

export const TOW = {
  offTrackLimit: 2.4,
  idleLimit: 4,
  penalty: 1.2,
};
