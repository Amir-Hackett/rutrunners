// The chase camera: behind and above the kart it follows, looking down the road. It swings
// round after the kart's heading with a little lag (more in a drift, so the slide shows), holds
// still through a spin, drops back and widens on a boost, and rises behind the grid for the
// countdown. It also projects any world point to the screen for the 2D layers drawn on top.

import { mat4 } from './glKit.js';

function wrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createChaseCamera() {
  return { yaw: 0, x: 0, y: 0, dist: 84, height: 36, fov: 1.0, shake: 0, mode: 'chase', vp: null, eye: [0, 0, 0], fwd: [1, 0] };
}

export function followFrom(camera, kart, dt, snap = false, mode = 'chase') {
  camera.mode = mode;
  let want = kart.heading;
  if (kart.spinT > 0) want = camera.yaw;
  else if (kart.drift.active) want = kart.heading - kart.drift.dir * 0.18;
  const turn = snap ? 1 : Math.min(1, dt * (kart.drift.active ? 3.2 : 4.6));
  camera.yaw = wrap(camera.yaw + wrap(want - camera.yaw) * turn);
  const boost = kart.boostT > 0 ? 1 : 0;
  const fast = Math.min(1, kart.speed / 330);
  let dist = 80 + fast * 10 + boost * 16;
  let height = 34 + fast * 3;
  let fov = 0.98 + fast * 0.06 + boost * 0.12;
  if (mode === 'grid') {
    // High enough behind the grid to see over the player's kart to the front row and the gate.
    dist = 150;
    height = 92;
    fov = 0.92;
  } else if (mode === 'finish') {
    dist = 125;
    height = 24;
    fov = 0.95;
  }
  const k = snap ? 1 : Math.min(1, dt * 3);
  camera.dist += (dist - camera.dist) * k;
  camera.height += (height - camera.height) * k;
  camera.fov += (fov - camera.fov) * k;
  const p = snap ? 1 : Math.min(1, dt * 12);
  camera.x += (kart.x - camera.x) * p;
  camera.y += (kart.y - camera.y) * p;
  if (camera.shake > 0) camera.shake = Math.max(0, camera.shake - dt * 2.5);
}

/** Work out this frame's matrices for a view of w x h pixels. */
export function aimCamera(camera, view, groundH = 0) {
  // At the finish the camera waits up the road and looks back at the kart, gate behind it.
  camera.look = camera.yaw + (camera.mode === 'finish' ? Math.PI : 0);
  const fx = Math.cos(camera.look);
  const fy = Math.sin(camera.look);
  const jx = camera.shake > 0 ? Math.sin(camera.shake * 91) * camera.shake * 3 : 0;
  const eye = [camera.x - fx * camera.dist + jx, groundH + camera.height, camera.y - fy * camera.dist];
  const ahead = camera.mode === 'grid' ? 150 : camera.mode === 'finish' ? 10 : 72;
  const at = [camera.x + fx * ahead, groundH + 8, camera.y + fy * ahead];
  const proj = mat4.perspective(camera.fov, view.w / view.h, 3, 5000);
  const look = mat4.lookAt(eye, at, [0, 1, 0]);
  camera.vp = mat4.multiply(proj, look);
  camera.eye = eye;
  camera.fwd = [fx, fy];
  camera.view = view;
  return camera;
}

/** Screen position of a world point (x, y on the ground, h up), with pixels per world unit there. */
export function project(camera, x, y, h) {
  const m = camera.vp;
  const cx = m[0] * x + m[4] * h + m[8] * y + m[12];
  const cy = m[1] * x + m[5] * h + m[9] * y + m[13];
  const cw = m[3] * x + m[7] * h + m[11] * y + m[15];
  if (cw < 4) return null;
  const v = camera.view;
  return {
    x: (cx / cw * 0.5 + 0.5) * v.w,
    y: (1 - (cy / cw * 0.5 + 0.5)) * v.h,
    scale: (v.h / 2) / (Math.tan(camera.fov / 2) * cw),
    dist: cw,
  };
}

/** Screen row of the horizon. */
export function horizonY(camera) {
  const p = project(camera, camera.eye[0] + camera.fwd[0] * 1e5, camera.eye[2] + camera.fwd[1] * 1e5, camera.eye[1]);
  return p ? p.y : 0;
}
