// The follow camera: it sits ahead of the kart it follows, in the direction it is moving, and
// pulls back a little at speed and further on boost, so a boost reads as a wider view.

export function createCamera() {
  return { x: 0, y: 0, zoom: 1.1, shake: 0 };
}

export function followKart(camera, kart, view, dt, snap = false) {
  const lead = 0.42;
  const tx = kart.x + kart.vx * lead;
  const ty = kart.y + kart.vy * lead;
  const base = Math.min(view.w / 1180, view.h / 700) * 1.34;
  const speedOut = Math.min(1, kart.speed / 330) * 0.1 + (kart.boostT > 0 ? 0.09 : 0);
  const zoom = base * (1 - speedOut);
  const k = snap ? 1 : Math.min(1, dt * 4.5);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
  camera.zoom += (zoom - camera.zoom) * (snap ? 1 : Math.min(1, dt * 2.5));
  if (camera.shake > 0) camera.shake = Math.max(0, camera.shake - dt * 2.5);
}

/** The grid camera for the countdown: the whole field and the gate ahead of it. */
export function frameGrid(camera, race, scenery, view, snap = false) {
  const g = scenery.gate;
  let x = g.x;
  let y = g.y;
  for (const k of race.karts) {
    x += k.x;
    y += k.y;
  }
  x /= race.karts.length + 1;
  y /= race.karts.length + 1;
  const zoom = Math.min(view.w / 1180, view.h / 700) * 1.5;
  const k = snap ? 1 : 0.08;
  // The field sits low in the frame, under the countdown.
  y -= (view.h * 0.14) / zoom;
  camera.x += (x - camera.x) * k;
  camera.y += (y - camera.y) * k;
  camera.zoom += (zoom - camera.zoom) * k;
}

/** The finish camera: hold on the start gate, set high in the frame above the results. */
export function parkAtFinish(camera, scenery, view, snap = false) {
  const g = scenery.gate;
  const zoom = Math.min(view.w / 1180, view.h / 700) * 1.25;
  const tx = g.x + g.tx * 40;
  const ty = g.y + g.ty * 40 + (view.h * 0.2) / zoom;
  const k = snap ? 1 : 0.06;
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
  camera.zoom += (zoom - camera.zoom) * k;
}

export function applyCamera(ctx, camera, view) {
  const jx = camera.shake > 0 ? Math.sin(camera.shake * 91) * camera.shake * 7 : 0;
  const jy = camera.shake > 0 ? Math.cos(camera.shake * 77) * camera.shake * 7 : 0;
  ctx.setTransform(camera.zoom, 0, 0, camera.zoom, view.w / 2 - camera.x * camera.zoom + jx, view.h / 2 - camera.y * camera.zoom + jy);
}

/** World rectangle the camera can see, with a margin. */
export function visibleBounds(camera, view, margin = 60) {
  const hw = view.w / 2 / camera.zoom + margin;
  const hh = view.h / 2 / camera.zoom + margin;
  return { x0: camera.x - hw, y0: camera.y - hh, x1: camera.x + hw, y1: camera.y + hh };
}
