// Everything that stands up from the snow, built once per track into one mesh: snow-laden pines,
// orange and black marker poles along both road edges, blue wands and snow cairns at every
// shortcut mouth, the red start gate with its lanterns, and timber huts by the start. Item crates
// and slide pucks move, so they are small models drawn one by one. All share one lit program.

import { compileProgram, createMeshBuilder, hexColor, uploadMesh } from './glKit.js';
import { SNOW_LIFT } from './snowSurface.js';

const VERTEX = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
uniform mat4 uVP;
uniform mat4 uModel;
uniform vec3 uEye;
out vec3 vNormal;
out vec3 vColor;
out float vDist;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  vDist = distance(w.xyz, uEye);
  gl_Position = uVP * w;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vColor;
in float vDist;
uniform vec3 uSun;
uniform vec3 uFog;
uniform vec2 uFogRange;
uniform vec3 uTint;
uniform float uNearCut;
out vec4 outColor;
void main() {
  // Scenery right in front of the lens is left out, so a pole never fills the frame.
  if (vDist < uNearCut) discard;
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  float sun = max(dot(n, uSun), 0.0);
  float sky = 0.5 + 0.5 * n.y;
  vec3 col = vColor * (vec3(0.42, 0.48, 0.70) + vec3(0.30, 0.34, 0.42) * sky + vec3(1.0, 0.92, 0.78) * sun * 0.78) + uTint;
  float f = smoothstep(uFogRange.x, uFogRange.y, vDist);
  outColor = vec4(mix(col, uFog, f), 1.0);
}`;

export function createObjectProgram(gl) {
  return compileProgram(gl, VERTEX, FRAGMENT);
}

/** Depth of the untouched snow at a point, for standing scenery on it. */
function baseHeight(snow, x, y) {
  const c = Math.max(0, Math.min(snow.cols - 1, Math.floor(x / snow.cell)));
  const r = Math.max(0, Math.min(snow.rows - 1, Math.floor(y / snow.cell)));
  return snow.base[r * snow.cols + c] * SNOW_LIFT;
}

const PINE = hexColor('#1d4a3a');
const PINE_DARK = hexColor('#123326');
const SNOWY = [0.93, 0.96, 1.0];
const BARK = hexColor('#5a3b28');
const ORANGE = hexColor('#ff6a1a');
const INK = hexColor('#1b1d2a');
const RED = hexColor('#e8323c');
const WHITE = [0.97, 0.97, 1.0];
const BLUE = hexColor('#2f7de1');
const AMBER = hexColor('#ffb21e');
const TIMBER = hexColor('#8a5634');

function pine(b, x, y, h, r, snowy, phase) {
  b.box(x - r * 0.14, h - 6, y - r * 0.14, x + r * 0.14, h + r * 0.9, y + r * 0.14, BARK);
  for (let i = 0; i < 3; i += 1) {
    const y0 = h + r * (0.55 + i * 1.0);
    const rad = r * (1.3 - i * 0.32);
    b.cone(x, y, y0, y0 + r * 1.9, rad, 0, 7, i === 0 ? PINE_DARK : PINE, snowy ? SNOWY : PINE, phase + i * 0.5);
    // A rim of caught snow on each tier.
    b.cone(x, y, y0 + r * 0.02, y0 + r * 0.42, rad * 0.98, rad * 0.72, 7, SNOWY, SNOWY, phase + i * 0.5);
  }
  b.cone(x, y, h + r * 3.0, h + r * 3.75, r * 0.34, 0, 6, SNOWY, SNOWY, phase);
}

function pole(b, x, y, h, top, stripeFirst) {
  const s = 1.3;
  for (let i = 0; i < 4; i += 1) {
    const c = (i + stripeFirst) % 2 ? ORANGE : INK;
    b.box(x - s, h + (top / 4) * i - 2, y - s, x + s, h + (top / 4) * (i + 1) - 2, y + s, c);
  }
}

function hut(b, x, y, h, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const P = (u, v, z) => [x + c * u - s * v, h + z, y + s * u + c * v];
  const w = 34;
  const d = 26;
  const wall = 26;
  const q = (a, bb, cc, dd, col) => b.quad(P(...a), P(...bb), P(...cc), P(...dd), col);
  q([-w, -d, -4], [w, -d, -4], [w, -d, wall], [-w, -d, wall], TIMBER);
  q([-w, d, -4], [w, d, -4], [w, d, wall], [-w, d, wall], TIMBER);
  q([-w, -d, -4], [-w, d, -4], [-w, d, wall], [-w, -d, wall], TIMBER);
  q([w, -d, -4], [w, d, -4], [w, d, wall], [w, -d, wall], TIMBER);
  b.tri(P(-w, -d, wall), P(-w, d, wall), P(-w, 0, wall + 18), TIMBER);
  b.tri(P(w, -d, wall), P(w, d, wall), P(w, 0, wall + 18), TIMBER);
  q([-w - 5, -d - 6, wall - 2], [w + 5, -d - 6, wall - 2], [w + 5, 0, wall + 19], [-w - 5, 0, wall + 19], SNOWY);
  q([-w - 5, d + 6, wall - 2], [w + 5, d + 6, wall - 2], [w + 5, 0, wall + 19], [-w - 5, 0, wall + 19], SNOWY);
  // Lit windows on the side that faces the road.
  for (const u of [-18, 6]) q([u, -d - 0.5, 8], [u + 10, -d - 0.5, 8], [u + 10, -d - 0.5, 17], [u, -d - 0.5, 17], AMBER);
}

export function buildSceneryMesh(gl, track, snow) {
  const b = createMeshBuilder();
  for (const t of track.trees) {
    // Trees deep in the forest are drawn simpler: they mostly sit in the fog.
    pine(b, t.x, t.y, baseHeight(snow, t.x, t.y), t.r * 1.15, t.kind === 1, t.x * 0.013);
  }
  const main = track.main;
  for (let i = 0; i < main.count; i += 9) {
    const nx = -main.ty[i];
    const ny = main.tx[i];
    const off = main.w[i] + 9;
    for (const side of [-1, 1]) {
      const x = main.x[i] + nx * off * side;
      const y = main.y[i] + ny * off * side;
      pole(b, x, y, baseHeight(snow, x, y), 22, (i / 9 + (side > 0 ? 0 : 1)) % 2);
    }
  }
  // Each shortcut mouth: tall blue wands, a pennant, and a cairn of packed snow either side.
  for (const cut of track.shortcuts) {
    const p = cut.path;
    for (const i of [2, p.count - 3]) {
      const nx = -p.ty[i];
      const ny = p.tx[i];
      for (const side of [-1, 1]) {
        const x = p.x[i] + nx * (p.w[i] + 10) * side;
        const y = p.y[i] + ny * (p.w[i] + 10) * side;
        const h = baseHeight(snow, x, y);
        for (let k = 0; k < 5; k += 1) b.box(x - 1.5, h + k * 9, y - 1.5, x + 1.5, h + (k + 1) * 9, y + 1.5, k % 2 ? WHITE : BLUE);
        b.tri([x, h + 45, y], [x, h + 36, y], [x + p.tx[i] * 14, h + 41, y + p.ty[i] * 14], BLUE);
        b.cone(x + nx * 10 * side, y + ny * 10 * side, h - 4, h + 14, 11, 0, 6, SNOWY, [0.82, 0.87, 0.98], 0.3);
      }
    }
  }
  // The start gate: two posts, a red banner chequered in white, lanterns on top.
  const g = { x: main.x[0], y: main.y[0], nx: -main.ty[0], ny: main.tx[0], w: main.w[0] + 18 };
  const ax = g.x + g.nx * g.w;
  const ay = g.y + g.ny * g.w;
  const bx = g.x - g.nx * g.w;
  const by = g.y - g.ny * g.w;
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    const h = baseHeight(snow, x, y);
    b.box(x - 4, h - 4, y - 4, x + 4, h + 66, y + 4, INK);
    b.box(x - 5, h + 66, y - 5, x + 5, h + 74, y + 5, AMBER);
  }
  const cells = 14;
  for (let i = 0; i < cells; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const t0 = i / cells;
      const t1 = (i + 1) / cells;
      const x0 = ax + (bx - ax) * t0;
      const y0 = ay + (by - ay) * t0;
      const x1 = ax + (bx - ax) * t1;
      const y1 = ay + (by - ay) * t1;
      const z0 = 50 + j * 8;
      const col = (i + j) % 2 ? WHITE : RED;
      b.quad([x0, z0, y0], [x1, z0, y1], [x1, z0 + 8, y1], [x0, z0 + 8, y0], col);
    }
  }
  // Timber huts back from the start straight, windows to the road.
  const ang = Math.atan2(main.ty[0], main.tx[0]);
  for (const [s, side] of [[-150, 1], [-60, -1], [90, 1]]) {
    const i = (Math.round((s / main.length) * main.count) + main.count) % main.count;
    const off = (main.w[i] + 120) * side;
    const x = main.x[i] - main.ty[i] * off;
    const y = main.y[i] + main.tx[i] * off;
    if (track.trees.some((t) => (t.x - x) ** 2 + (t.y - y) ** 2 < 60 * 60)) continue;
    hut(b, x, y, baseHeight(snow, x, y), ang + (side > 0 ? Math.PI : 0));
  }
  return uploadMesh(gl, b);
}

/** An item crate: an amber lantern box with a glowing core and a snow lid. */
export function buildCrateMesh(gl) {
  const b = createMeshBuilder();
  b.box(-7, -7, -7, 7, 7, 7, AMBER);
  b.box(-7.6, 7, -7.6, 7.6, 9.5, 7.6, SNOWY);
  b.box(-3, -3, -7.4, 3, 3, 7.4, [1.0, 0.97, 0.85]);
  b.box(-7.4, -3, -3, 7.4, 3, 3, [1.0, 0.97, 0.85]);
  return uploadMesh(gl, b);
}

/** A unit snowball with a few blue-shadowed clumps, so its roll shows. */
export function buildBallMesh(gl) {
  const b = createMeshBuilder();
  b.sphere(0, 0, 0, 1, SNOWY, [0.78, 0.84, 0.97], 1, 2);
  b.sphere(0.55, 0.5, 0.3, 0.35, [0.85, 0.9, 1.0]);
  b.sphere(-0.5, -0.4, -0.4, 0.3, [0.85, 0.9, 1.0]);
  return uploadMesh(gl, b);
}

export function buildPuckMesh(gl) {
  const b = createMeshBuilder();
  b.cone(0, 0, 0, 3, 7, 7, 12, INK);
  b.cone(0, 0, 3, 4.5, 7.5, 5, 12, AMBER);
  return uploadMesh(gl, b);
}
