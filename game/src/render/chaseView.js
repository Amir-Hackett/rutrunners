// One frame of the race from behind the player's kart. The sky and mountains are painted in 2D,
// the snow, scenery and karts in WebGL, and on top, projected with the same camera, everything
// that glows or flies: tyre spray, drift sparks, boost flames, shields, pucks, crate glow, the
// place tags over rivals and their number boards. Returns false when WebGL2 is not available, so
// the caller can fall back to the top-down drawing.

import { DRIVERS } from '../rivals/driverRoster.js';
import { depthAt } from '../snow/snowField.js';
import { mat4 } from './glKit.js';
import { SNOW_LIFT, createSnowSurface, drawSnowSurface } from './snowSurface.js';
import { buildBallMesh, buildCrateMesh, buildPuckMesh, buildSceneryMesh, createObjectProgram } from './sceneModels.js';
import { KART_SCALE, buildKartMesh, buildPloughMesh, buildShoesMesh } from './kartModels.js';
import { aimCamera, horizonY, project } from './chaseCamera.js';
import { driftSparkColor } from './kartRenderer.js';
import { FONT, PALETTE, ordinal } from './palette.js';

const SKY_TOP = [74, 116, 206];
const HORIZON = [222, 231, 250];
const FOG = HORIZON.map((v) => v / 255);

export function createChaseView() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  return { canvas, gl, objects: createObjectProgram(gl), crate: buildCrateMesh(gl), puck: buildPuckMesh(gl), plough: buildPloughMesh(gl), shoes: buildShoesMesh(gl), ball: buildBallMesh(gl), karts: DRIVERS.map((d) => buildKartMesh(gl, d)), track: null };
}

/** Build the per-track layers: the snow surface and the baked scenery. */
export function loadChaseTrack(cv, track, snow) {
  cv.track = track;
  cv.surface = createSnowSurface(cv.gl, track, snow);
  cv.scenery = buildSceneryMesh(cv.gl, track, snow);
  const l = Math.hypot(track.sky.sunX, track.sky.sunY);
  const sun = [track.sky.sunX / l, 0.42, track.sky.sunY / l];
  const n = Math.hypot(...sun);
  cv.sun = sun.map((v) => v / n);
  cv.shadowDir = [-track.sky.sunX / l, -track.sky.sunY / l];
}

export function kartHeight(race, kart) {
  return Math.min(kart.depth, 0.9) * SNOW_LIFT * 0.45 + (kart.hopT > 0 ? Math.sin((kart.hopT / 0.16) * Math.PI) * 4 : 0);
}

function drawSky(ctx, view, camera, track, time) {
  const hy = horizonY(camera);
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(10, hy));
  g.addColorStop(0, `rgb(${SKY_TOP})`);
  g.addColorStop(1, `rgb(${HORIZON})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  // The low sun, where its bearing falls in the view.
  const focal = view.h / 2 / Math.tan(camera.fov / 2);
  const sunBearing = Math.atan2(track.sky.sunY, track.sky.sunX);
  const rel = Math.atan2(Math.sin(sunBearing - camera.look), Math.cos(sunBearing - camera.look));
  if (Math.abs(rel) < 1.2) {
    const sx = view.w / 2 + Math.tan(rel) * focal;
    const sy = hy - view.h * 0.16;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, view.h * 0.4);
    glow.addColorStop(0, 'rgba(255, 246, 220, 0.95)');
    glow.addColorStop(0.08, 'rgba(255, 226, 170, 0.6)');
    glow.addColorStop(1, 'rgba(255, 210, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, view.w, hy + 40);
  }
  // Two ridges of mountains, then the dark forest line, all fixed to the compass.
  const ridge = (amp, base, freq, seed, fill, snowCap) => {
    ctx.beginPath();
    ctx.moveTo(0, hy + 4);
    for (let x = 0; x <= view.w; x += 6) {
      const a = camera.look + Math.atan((x - view.w / 2) / focal);
      const v = Math.sin(a * freq + seed) * 0.5 + Math.sin(a * freq * 2.3 + seed * 2) * 0.3 + Math.abs(Math.sin(a * freq * 5.1 + seed)) * 0.25;
      ctx.lineTo(x, hy - base - amp * v);
    }
    ctx.lineTo(view.w, hy + 4);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (snowCap) {
      ctx.save();
      ctx.clip();
      const sg = ctx.createLinearGradient(0, hy - base - amp, 0, hy);
      sg.addColorStop(0, 'rgba(255,255,255,0.85)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.1)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, hy - base - amp * 1.6, view.w, amp * 2);
      ctx.restore();
    }
  };
  const u = view.h / 720;
  ridge(70 * u, 58 * u, 3, 1.7, 'rgb(170, 184, 226)', true);
  ridge(44 * u, 26 * u, 5, 4.1, 'rgb(140, 158, 210)', true);
  ridge(7 * u, 6 * u, 40, 0.5, 'rgb(96, 122, 160)', false);
  void time;
}

/** A rival closer to the lens than the player's own kart would fill the frame: it is left out. */
function nearLens(camera, k) {
  if (k.isPlayer) return false;
  const p = project(camera, k.x, k.y, 10);
  return !p || p.dist < 82;
}

function drawGL(cv, race, view, camera) {
  const { gl, canvas } = cv;
  if (canvas.width !== view.w || canvas.height !== view.h) {
    canvas.width = view.w;
    canvas.height = view.h;
  }
  gl.viewport(0, 0, view.w, view.h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  const shadows = [];
  for (const k of race.karts) shadows.push(k.x, k.y, 17, 0);
  const g = { x: race.track.main.x[0], y: race.track.main.y[0], tx: race.track.main.tx[0], ty: race.track.main.ty[0], w: race.track.main.w[0] };
  const glazes = [];
  for (const gz of (race.glazes || []).slice(-16)) glazes.push(gz.x, gz.y, gz.r, Math.min(1, gz.life / 2));
  const scene = { sun: cv.sun, fog: FOG, fogNear: 700, fogFar: 1650, shadowDir: cv.shadowDir, kartShadows: new Float32Array(shadows.slice(0, 40)), gate: g, glazes: new Float32Array(glazes) };
  drawSnowSurface(gl, cv.surface, race.snow, camera, scene);

  const o = cv.objects;
  gl.useProgram(o.program);
  const u = o.uniforms;
  gl.uniformMatrix4fv(u.uVP, false, camera.vp);
  gl.uniform3fv(u.uEye, camera.eye);
  gl.uniform3fv(u.uSun, cv.sun);
  gl.uniform3fv(u.uFog, FOG);
  gl.uniform2f(u.uFogRange, scene.fogNear, scene.fogFar);
  const draw = (mesh, model, tint = [0, 0, 0]) => {
    gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniform3fv(u.uTint, tint);
    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  };
  gl.uniform1f(u.uNearCut, 55);
  draw(cv.scenery, mat4.identity());
  gl.uniform1f(u.uNearCut, 0);
  const t = race.t;
  for (const c of race.caches) {
    if (c.cooldown > 0) continue;
    const h = depthAt(race.snow, c.x, c.y) * SNOW_LIFT + 14 + Math.sin(t * 3 + c.x) * 2;
    draw(cv.crate, mat4.model(c.x, h, c.y, t * 1.6 + c.y, 0.3, 0.3, 1.1), [0.12, 0.08, 0]);
  }
  for (const p of race.pucks) {
    const ground = depthAt(race.snow, p.x, p.y) * SNOW_LIFT;
    if (p.kind === 'ball') draw(cv.ball, mat4.model(p.x, ground + p.r * 0.85, p.y, Math.atan2(-p.vy, p.vx), 0, -p.age * 9, p.r));
    else draw(cv.puck, mat4.model(p.x, ground + 1, p.y, p.age * 20, 0, 0, 1.2));
  }
  for (const k of race.karts) {
    // A rival right at the lens would fill the frame: leave it out until it pulls clear.
    if (nearLens(camera, k)) continue;
    const yaw = -(k.heading + (k.drift.active ? k.drift.dir * 0.32 : 0));
    const roll = k.drift.active ? -k.drift.dir * 0.07 : 0;
    const pitch = k.boostT > 0 ? 0.04 : 0;
    const m = mat4.model(k.x, kartHeight(race, k), k.y, yaw, roll, pitch, KART_SCALE);
    const flash = k.shieldT > 0 && k.spinT <= 0 && Math.sin(t * 40) > 0 ? [0.25, 0.25, 0.3] : [0, 0, 0];
    draw(cv.karts[k.id], m, flash);
    if (k.ploughT > 0) draw(cv.plough, m);
    if (k.shoesT > 0) draw(cv.shoes, m);
  }
  gl.bindVertexArray(null);
}

/** Everything bright or flying, drawn over the 3D view in screen space. */
function drawOverlays(ctx, race, camera, fx, time) {
  for (const p of fx.parts) {
    const s = project(camera, p.x, p.y, (p.z || 0) + depthAt(race.snow, p.x, p.y) * SNOW_LIFT * 0.6);
    if (!s || s.dist < 40) continue;
    const f = 1 - p.age / p.life;
    const r = Math.min(p.kind === 'powder' ? 7 : 4, Math.max(0.8, p.size * s.scale * (p.kind === 'powder' ? 1.0 - f * 0.3 : 0.6)));
    if (p.kind === 'powder') {
      ctx.fillStyle = `rgba(${p.color}, ${0.6 * f})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = f;
      ctx.fillStyle = p.color;
      ctx.fillRect(s.x - r / 2, s.y - r / 2, r, r);
      ctx.globalAlpha = 1;
    }
  }
  for (const puck of race.pucks) {
    const s = project(camera, puck.x, puck.y, depthAt(race.snow, puck.x, puck.y) * SNOW_LIFT + 4);
    if (!s) continue;
    // A streak back along its path, so a puck in flight reads as thrown, not as a crate.
    const sp = Math.hypot(puck.vx, puck.vy) || 1;
    const back = project(camera, puck.x - (puck.vx / sp) * 70, puck.y - (puck.vy / sp) * 70, depthAt(race.snow, puck.x, puck.y) * SNOW_LIFT + 4);
    const hot = puck.kind === 'ball' ? '255, 255, 255' : '255, 120, 40';
    if (back) {
      const g = ctx.createLinearGradient(back.x, back.y, s.x, s.y);
      g.addColorStop(0, `rgba(${hot}, 0)`);
      g.addColorStop(1, `rgba(${hot}, 0.85)`);
      ctx.strokeStyle = g;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(3, 9 * s.scale);
      ctx.beginPath();
      ctx.moveTo(back.x, back.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    ctx.fillStyle = puck.kind === 'ball' ? 'rgba(220, 235, 255, 0.45)' : 'rgba(255, 140, 40, 0.5)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 22 * s.scale + 3 * Math.sin(time * 40), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const c of race.caches) {
    if (c.cooldown > 0) continue;
    const s = project(camera, c.x, c.y, depthAt(race.snow, c.x, c.y) * SNOW_LIFT + 14);
    if (!s || s.dist > 1200) continue;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 26 * s.scale);
    g.addColorStop(0, 'rgba(255, 220, 120, 0.55)');
    g.addColorStop(1, 'rgba(255, 190, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - 26 * s.scale, s.y - 26 * s.scale, 52 * s.scale, 52 * s.scale);
  }
  const karts = [...race.karts].sort((a, b) => {
    const da = (a.x - camera.eye[0]) ** 2 + (a.y - camera.eye[2]) ** 2;
    const db = (b.x - camera.eye[0]) ** 2 + (b.y - camera.eye[2]) ** 2;
    return db - da;
  });
  const tags = [];
  for (const k of karts) drawKartOverlay(ctx, race, camera, k, time, tags);
  // Place tags last, nearest first, never two on top of each other.
  tags.sort((a, b) => a.dist - b.dist);
  const placed = [];
  for (const t of tags.slice(0, 5)) {
    if (placed.some((p) => Math.abs(p.x - t.x) < (p.w + t.w) / 2 + 4 && Math.abs(p.y - t.y) < (p.h + t.h) / 2 + 2)) continue;
    placed.push(t);
    ctx.font = t.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(16, 25, 58, 0.8)';
    ctx.beginPath();
    ctx.roundRect(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, 6);
    ctx.fill();
    ctx.fillStyle = t.color;
    ctx.fillRect(t.x - t.w / 2, t.y - t.h / 2, 5, t.h);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(t.text, t.x + 2, t.y + 1);
  }
}

function drawKartOverlay(ctx, race, camera, k, time, tags) {
  const h = kartHeight(race, k);
  const cos = Math.cos(k.heading);
  const sin = Math.sin(k.heading);
  const S = KART_SCALE;
  const centre = project(camera, k.x, k.y, h + 12 * S);
  if (!centre || centre.dist > 1500) return;
  if (nearLens(camera, k)) return;
  if (k.boostT > 0) {
    const flick = 0.75 + 0.25 * Math.sin(time * 60 + k.id);
    const len = (12 + k.boostTier * 5) * flick;
    for (const side of [-1, 1]) {
      const bx = k.x - cos * 18 * S - sin * 2.8 * side * S;
      const by = k.y - sin * 18 * S + cos * 2.8 * side * S;
      const a = project(camera, bx, by, h + 8 * S);
      const b = project(camera, bx - cos * len * S, by - sin * len * S, h + 8 * S);
      if (!a || !b) continue;
      const w = Math.min(7, 4.5 * a.scale * S);
      ctx.strokeStyle = k.boostTier >= 3 ? 'rgba(255, 80, 210, 0.85)' : 'rgba(255, 150, 30, 0.9)';
      ctx.lineCap = 'round';
      ctx.lineWidth = w * 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 210, 0.95)';
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  const spark = driftSparkColor(k);
  if (spark) {
    for (const side of [-1, 1]) {
      const w = project(camera, k.x - cos * 10 * S - sin * 10 * side * S, k.y - sin * 10 * S + cos * 10 * side * S, h + 1);
      if (!w) continue;
      ctx.fillStyle = spark;
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 50 + side);
      ctx.beginPath();
      ctx.arc(w.x, w.y, Math.min(7, 2.6 * w.scale * S), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  if (k.shieldT > 0 && k.spinT <= 0) {
    ctx.strokeStyle = `rgba(200, 235, 255, ${0.5 + 0.3 * Math.sin(time * 30)})`;
    ctx.fillStyle = 'rgba(200, 235, 255, 0.12)';
    ctx.lineWidth = Math.max(2, 2 * centre.scale);
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, 26 * S * centre.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // The number board on the back of the kart, when it faces the camera.
  const facing = (k.x - camera.eye[0]) * cos + (k.y - camera.eye[2]) * sin;
  const plate = project(camera, k.x - cos * 15.8 * S, k.y - sin * 15.8 * S, h + 12.7 * S);
  if (plate && facing > 0 && plate.scale * S > 0.35) {
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(7.5 * plate.scale * S)}px ${FONT}`;
    ctx.fillText(String(k.id + 1), plate.x, plate.y + 0.5);
  }
  if (!k.isPlayer && centre.dist < 800 && tags) {
    const top = project(camera, k.x, k.y, h + 34 * S);
    if (top) {
      const text = `${ordinal(k.place)} ${k.name.split(' ')[0].toUpperCase()}`;
      const size = Math.round(Math.max(13, Math.min(22, 15 * top.scale + 8)));
      const font = `800 ${size}px ${FONT}`;
      ctx.font = font;
      tags.push({ x: top.x, y: top.y, w: ctx.measureText(text).width + 16, h: size * 1.5, text, font, color: k.color, dist: centre.dist });
    }
  }
}

/** Draw the whole view; returns false if there is no 3D view to draw with. */
export function drawChaseView(ctx, cv, race, view, camera, fx, time) {
  if (!cv) return false;
  if (cv.track !== race.track) loadChaseTrack(cv, race.track, race.snow);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  aimCamera(camera, view, kartHeight(race, race.karts[0]));
  drawSky(ctx, view, camera, race.track, time);
  drawGL(cv, race, view, camera);
  ctx.drawImage(cv.canvas, 0, 0);
  drawOverlays(ctx, race, camera, fx, time);
  return true;
}
