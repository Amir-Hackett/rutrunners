// The karts as low-poly models: fat snow tyres, a tub and nose in the driver's colour, a seat,
// a driver in a suit of the trim colour under a helmet with a dark visor, an engine with twin
// pipes, a rear wing and a white number board. The plough blade is its own model, shown while a
// Plough Blade runs. Models face local +x with +z to the right, as the race's karts do.

import { createMeshBuilder, hexColor, uploadMesh } from './glKit.js';

const TYRE = [0.09, 0.09, 0.12];
const METAL = [0.38, 0.40, 0.46];
const DARK = [0.16, 0.17, 0.22];
const VISOR = [0.07, 0.1, 0.22];
const PLATE = [0.98, 0.98, 1.0];

export const KART_SCALE = 1.3;

export function buildKartMesh(gl, driver) {
  const b = createMeshBuilder();
  const body = hexColor(driver.color);
  const trim = hexColor(driver.trim);
  const shade = hexColor(driver.color, 0.7);
  b.box(-14, 2.5, -7, 15, 4, 7, DARK);
  b.box(-8, 3, -10, 8, 8, -6, body, 1, 0.5);
  b.box(-8, 3, 6, 8, 8, 10, body, 1, 0.5);
  b.box(-6, 3.5, -6.5, 12, 9, 6.5, body, 1, 0.5, shade);
  b.box(12, 3, -5.5, 19.5, 7.5, 5.5, body, 2.5, 1.2);
  b.box(18.5, 2, -8, 20.5, 5, 8, trim);
  b.box(4.5, 9.5, -2.5, 6, 12.5, 2.5, DARK);
  b.box(-10, 4, -5, -6, 15, 5, DARK);
  // The driver: suit, arms out to the wheel, helmet in the kart colour with a visor.
  b.box(-8, 8, -4.5, -1, 18, 4.5, trim, 1, 0.8);
  b.box(-3, 12, -6, 5.5, 14.5, -3.5, trim);
  b.box(-3, 12, 3.5, 5.5, 14.5, 6, trim);
  b.sphere(-4, 22, 0, 5, body, VISOR, 2, 3);
  b.box(-6, 26.4, -1.2, -1, 27.6, 1.2, trim);
  // Engine, pipes, wing and the number board the chasing kart sees.
  b.box(-15, 3, -5, -9, 10, 5, METAL);
  b.box(-18, 7, -4, -15, 9, -1.5, METAL);
  b.box(-18, 7, 1.5, -15, 9, 4, METAL);
  b.box(-14, 10, -1, -13, 16, 1, DARK);
  b.box(-17, 16, -10.5, -11, 17.8, 10.5, trim);
  b.box(-16.5, 16, -10.5, -11.5, 20, -9.5, body);
  b.box(-16.5, 16, 9.5, -11.5, 20, 10.5, body);
  b.box(-15.6, 10, -4, -15, 15.5, 4, PLATE);
  for (const [x, y, z, r, w] of [[-10, 5.2, -10, 5.2, 5], [-10, 5.2, 10, 5.2, 5], [11, 4.4, -9.5, 4.4, 4], [11, 4.4, 9.5, 4.4, 4]]) {
    b.wheel(x, y, z, r, w, TYRE, trim);
  }
  return uploadMesh(gl, b);
}

/** Snowshoes: two wide yellow boards under the wheels, curled up at the front. */
export function buildShoesMesh(gl) {
  const b = createMeshBuilder();
  const gold = hexColor('#ffd24a');
  const lace = hexColor('#8a5a14');
  for (const z of [-10, 10]) {
    b.box(-19, 0.2, z - 6, 16, 1.4, z + 6, gold);
    b.quad([16, 0.2, z - 6], [16, 0.2, z + 6], [22, 5, z + 5], [22, 5, z - 5], gold);
    for (const x of [-12, -2, 8]) b.box(x, 1.4, z - 6, x + 1.5, 2, z + 6, lace);
  }
  return uploadMesh(gl, b);
}

export function buildPloughMesh(gl) {
  const b = createMeshBuilder();
  const orange = hexColor('#ff7a3d');
  const edge = [0.95, 0.95, 1.0];
  b.box(19, 1, -3, 22, 6, 3, DARK);
  // Two blade halves swept back into a V, wider than the kart so the blade shows from behind.
  b.quad([29, 0, 0], [29, 13, 0], [19, 13, -24], [19, 0, -24], orange);
  b.quad([29, 0, 0], [29, 13, 0], [19, 13, 24], [19, 0, 24], orange);
  b.quad([29, 13, 0], [29, 15, 0], [19, 15, -24], [19, 13, -24], edge);
  b.quad([29, 13, 0], [29, 15, 0], [19, 15, 24], [19, 13, 24], edge);
  // White end plates at the blade tips.
  b.box(14, 0, -26, 20, 17, -22, edge);
  b.box(14, 0, 22, 20, 17, 26, edge);
  return uploadMesh(gl, b);
}
