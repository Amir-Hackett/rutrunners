// The snow field seen from the driver's seat. A grid of vertices around the camera is lifted by
// the live snow depth, so ruts are real troughs and powder banks stand up. Each pixel is lit from
// the slope of the depth under it: packed ruts go blue-grey, groomed road lavender corduroy, deep
// powder bright white with blue shadow on the far side of each bank. Ice, crack lines and the long
// pine shadows come from a texture made once per track; kart shadows and the chequered start
// band are drawn in the same pass.

import { compileProgram } from './glKit.js';

export const SNOW_LIFT = 9;
const GRID = 480;
const SPACING = 4;

const VERTEX = `#version 300 es
layout(location = 0) in vec2 aGrid;
uniform mat4 uVP;
uniform vec2 uOrigin;
uniform vec2 uWorldTex;
uniform sampler2D uDepth;
uniform float uLift;
uniform vec3 uEye;
out vec2 vWorld;
out float vDist;
void main() {
  vec2 w = uOrigin + aGrid * ${SPACING.toFixed(1)};
  float d = textureLod(uDepth, w * uWorldTex, 0.0).r * 2.0;
  vec3 p = vec3(w.x, d * uLift, w.y);
  vWorld = w;
  vDist = distance(p, uEye);
  gl_Position = uVP * vec4(p, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vWorld;
in float vDist;
uniform sampler2D uDepth;
uniform sampler2D uStatic;
uniform vec2 uWorldTex;
uniform vec2 uTexel;
uniform float uLift;
uniform vec3 uSun;
uniform vec3 uFog;
uniform vec2 uFogRange;
uniform vec4 uKarts[10];
uniform int uKartCount;
uniform vec4 uGate;
uniform float uGateW;
uniform vec2 uShadowDir;
uniform vec4 uGlaze[16];
uniform int uGlazeCount;
out vec4 outColor;

float dep(vec2 uv) { return texture(uDepth, uv).r * 2.0; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 uv = vWorld * uWorldTex;
  float d = dep(uv);
  float gx = dep(uv + vec2(uTexel.x, 0.0)) - dep(uv - vec2(uTexel.x, 0.0));
  float gy = dep(uv + vec2(0.0, uTexel.y)) - dep(uv - vec2(0.0, uTexel.y));
  // Slopes exaggerated a little so a groove a few units deep still throws a shadow line.
  vec3 n = normalize(vec3(-gx * uLift * 0.45, 1.0, -gy * uLift * 0.45));
  float sun = max(dot(n, uSun), 0.0);

  vec3 rut = vec3(0.30, 0.38, 0.58);
  vec3 groomed = vec3(0.74, 0.78, 0.92);
  vec3 deep = vec3(0.98, 0.99, 1.0);
  vec3 base = mix(rut, groomed, smoothstep(0.02, 0.2, d));
  base = mix(base, deep, smoothstep(0.22, 0.7, d));
  float grain = hash(floor(vWorld * 1.3));
  base *= 0.965 + 0.05 * grain;

  vec4 st = texture(uStatic, uv);
  // Clear ice: sheen bands and cracks, blended out over the shore.
  if (st.r > 0.0) {
    float t = max(min(1.0, d / 0.12), 1.0 - st.r);
    float sheen = sin((vWorld.x + vWorld.y * 0.6) * 0.022) * 0.5 + 0.5;
    vec3 ice = vec3(0.40, 0.66, 0.84) + sheen * vec3(0.12, 0.10, 0.07);
    if (st.g > 0.5) ice = vec3(0.25, 0.48, 0.70);
    base = mix(ice, base, t);
  }

  // Glaze Pail ice: glassy blue patches, fading as they melt back into snow.
  for (int i = 0; i < 16; i++) {
    if (i >= uGlazeCount) break;
    float q = length(vWorld - uGlaze[i].xy) / uGlaze[i].z;
    if (q < 1.0) {
      float sheen = sin((vWorld.x - vWorld.y) * 0.09) * 0.5 + 0.5;
      base = mix(base, vec3(0.55, 0.85, 1.0) + sheen * 0.12, (1.0 - smoothstep(0.75, 1.0, q)) * uGlaze[i].w);
    }
  }
  vec3 ambient = vec3(0.60, 0.68, 0.92);
  vec3 warm = vec3(1.0, 0.93, 0.80);
  float shade = 1.0 - st.b * 0.42;
  for (int i = 0; i < 10; i++) {
    if (i >= uKartCount) break;
    vec2 q = vWorld - uKarts[i].xy - uShadowDir * 7.0;
    float r = uKarts[i].z;
    shade *= 1.0 - 0.45 * (1.0 - smoothstep(r * 0.45, r, length(q * vec2(1.0, 1.0))));
  }
  vec3 col = base * (ambient + warm * sun * 0.62 * shade);
  if (shade < 1.0) col = mix(col, col * vec3(0.78, 0.84, 1.08), 1.0 - shade);
  // Sparkle on fresh powder facing the sun.
  if (d > 0.45 && grain > 0.986) col += vec3(0.35) * sun;

  // The chequered start band, dyed into the snow across the road.
  vec2 g = vWorld - uGate.xy;
  float along = dot(g, uGate.zw);
  float across = dot(g, vec2(-uGate.w, uGate.z));
  if (abs(along) < 7.0 && abs(across) < uGateW + 4.0) {
    float c = mod(floor(across / 9.0) + floor((along + 7.0) / 7.0), 2.0);
    vec3 band = c > 0.5 ? vec3(0.90, 0.18, 0.22) : vec3(0.98, 0.98, 1.0);
    col = mix(col, band * (ambient + warm * sun * 0.6), 0.85);
  }
  float f = smoothstep(uFogRange.x, uFogRange.y, vDist);
  outColor = vec4(mix(col, uFog, f), 1.0);
}`;

export function createSnowSurface(gl, track, snow) {
  const prog = compileProgram(gl, VERTEX, FRAGMENT);
  // One vertex per grid point, indexed into triangles.
  const coords = new Float32Array(GRID * GRID * 2);
  for (let j = 0; j < GRID; j += 1) {
    for (let i = 0; i < GRID; i += 1) {
      coords[(j * GRID + i) * 2] = i;
      coords[(j * GRID + i) * 2 + 1] = j;
    }
  }
  const index = new Uint32Array((GRID - 1) * (GRID - 1) * 6);
  let o = 0;
  for (let j = 0; j < GRID - 1; j += 1) {
    for (let i = 0; i < GRID - 1; i += 1) {
      const a = j * GRID + i;
      index[o++] = a; index[o++] = a + 1; index[o++] = a + GRID;
      index[o++] = a + 1; index[o++] = a + GRID + 1; index[o++] = a + GRID;
    }
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, coords, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const texture = (filter) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const depthTex = texture(gl.LINEAR);
  const depthBytes = new Uint8Array(snow.cols * snow.rows);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, snow.cols, snow.rows, 0, gl.RED, gl.UNSIGNED_BYTE, depthBytes);
  const staticTex = texture(gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, snow.cols, snow.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, staticLayer(track, snow));
  return { prog, vao, count: index.length, depthTex, depthBytes, staticTex, cols: snow.cols, rows: snow.rows, cell: snow.cell, uploaded: -1 };
}

/** Ice shore, crack lines and pine shadows thrown away from the low sun, per snow cell. */
function staticLayer(track, snow) {
  const { cols, rows, cell } = snow;
  const out = new Uint8Array(cols * rows * 4);
  let seed = 4242;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let k = 0; k < cols * rows; k += 1) out[k * 4] = snow.ice[k] ? Math.max(1, Math.round(snow.shore[k] * 255)) : 0;
  for (let n = 0; n < 220; n += 1) {
    let c = Math.floor(rnd() * cols);
    let r = Math.floor(rnd() * rows);
    if (!snow.ice[r * cols + c]) continue;
    let a = rnd() * Math.PI * 2;
    for (let s = 0; s < 40; s += 1) {
      a += (rnd() - 0.5) * 0.9;
      c = Math.round(c + Math.cos(a));
      r = Math.round(r + Math.sin(a));
      if (c < 0 || r < 0 || c >= cols || r >= rows) break;
      out[(r * cols + c) * 4 + 1] = 255;
    }
  }
  const l = Math.hypot(track.sky.sunX, track.sky.sunY);
  const ax = -track.sky.sunX / l;
  const ay = -track.sky.sunY / l;
  for (const t of track.trees) {
    const len = t.r * 4.2;
    const wid = t.r * 1.1;
    const cx = t.x + ax * len * 0.55;
    const cy = t.y + ay * len * 0.55;
    const reach = len * 0.6 + wid;
    const c0 = Math.max(0, Math.floor((cx - reach) / cell));
    const c1 = Math.min(cols - 1, Math.ceil((cx + reach) / cell));
    const r0 = Math.max(0, Math.floor((cy - reach) / cell));
    const r1 = Math.min(rows - 1, Math.ceil((cy + reach) / cell));
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const dx = (c + 0.5) * cell - cx;
        const dy = (r + 0.5) * cell - cy;
        const u = (dx * ax + dy * ay) / (len * 0.55);
        const v = (-dx * ay + dy * ax) / (wid * (1 - 0.5 * Math.max(0, u)));
        const q = u * u + v * v;
        if (q >= 1) continue;
        const k = (r * cols + c) * 4 + 2;
        out[k] = Math.max(out[k], Math.round((1 - q) * 255));
      }
    }
  }
  return out;
}

/** Upload the live depths (stored halved, so 0..2 fits a byte) when they have changed. */
function uploadDepth(gl, surface, snow) {
  if (surface.uploaded === snow.version) return;
  surface.uploaded = snow.version;
  const src = snow.depth;
  const dst = surface.depthBytes;
  for (let i = 0; i < src.length; i += 1) {
    const v = src[i] * 127.5;
    dst[i] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  gl.bindTexture(gl.TEXTURE_2D, surface.depthTex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, surface.cols, surface.rows, gl.RED, gl.UNSIGNED_BYTE, dst);
}

export function drawSnowSurface(gl, surface, snow, cam, scene) {
  uploadDepth(gl, surface, snow);
  const { prog } = surface;
  gl.useProgram(prog.program);
  const u = prog.uniforms;
  // Centre the grid a little ahead of the camera, snapped to whole cells so it never swims.
  const half = (GRID * SPACING) / 2;
  const cx = cam.eye[0] + cam.fwd[0] * (half - 240);
  const cy = cam.eye[2] + cam.fwd[1] * (half - 240);
  gl.uniform2f(u.uOrigin, Math.round((cx - half) / SPACING) * SPACING, Math.round((cy - half) / SPACING) * SPACING);
  gl.uniformMatrix4fv(u.uVP, false, cam.vp);
  gl.uniform2f(u.uWorldTex, 1 / (surface.cols * surface.cell), 1 / (surface.rows * surface.cell));
  gl.uniform2f(u.uTexel, 1 / surface.cols, 1 / surface.rows);
  gl.uniform1f(u.uLift, SNOW_LIFT);
  gl.uniform3fv(u.uEye, cam.eye);
  gl.uniform3fv(u.uSun, scene.sun);
  gl.uniform3fv(u.uFog, scene.fog);
  gl.uniform2f(u.uFogRange, scene.fogNear, scene.fogFar);
  gl.uniform2f(u.uShadowDir, scene.shadowDir[0], scene.shadowDir[1]);
  gl.uniform4fv(u.uKarts, scene.kartShadows);
  gl.uniform1i(u.uKartCount, scene.kartShadows.length / 4);
  if (scene.glazes.length) gl.uniform4fv(u.uGlaze, scene.glazes);
  gl.uniform1i(u.uGlazeCount, scene.glazes.length / 4);
  gl.uniform4f(u.uGate, scene.gate.x, scene.gate.y, scene.gate.tx, scene.gate.ty);
  gl.uniform1f(u.uGateW, scene.gate.w);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, surface.depthTex);
  gl.uniform1i(u.uDepth, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, surface.staticTex);
  gl.uniform1i(u.uStatic, 1);
  gl.bindVertexArray(surface.vao);
  gl.drawElements(gl.TRIANGLES, surface.count, gl.UNSIGNED_INT, 0);
  gl.bindVertexArray(null);
}
