// A small WebGL2 toolkit written for this game: 4x4 matrices, shader compiling, and a mesh
// builder for the low-poly models (boxes, tapered boxes, cones, wheels, spheres) with one colour
// per vertex. World ground (x, y) maps to GL (x, up, y), so a top-down map seen from above keeps
// its handedness. Matrices are column-major Float32Arrays, as uniformMatrix4fv expects.

export const mat4 = {
  identity() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  },
  multiply(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c += 1) {
      for (let r = 0; r < 4; r += 1) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  },
  perspective(fovY, aspect, near, far) {
    const f = 1 / Math.tan(fovY / 2);
    const m = new Float32Array(16);
    m[0] = f / aspect;
    m[5] = f;
    m[10] = (far + near) / (near - far);
    m[11] = -1;
    m[14] = (2 * far * near) / (near - far);
    return m;
  },
  lookAt(eye, at, up) {
    let zx = eye[0] - at[0];
    let zy = eye[1] - at[1];
    let zz = eye[2] - at[2];
    let l = Math.hypot(zx, zy, zz);
    zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz);
    xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    const m = new Float32Array(16);
    m[0] = xx; m[4] = xy; m[8] = xz;
    m[1] = yx; m[5] = yy; m[9] = yz;
    m[2] = zx; m[6] = zy; m[10] = zz;
    m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    m[15] = 1;
    return m;
  },
  /** Place a model: translate, turn about up (yaw), lean about its nose (roll), pitch, scale. */
  model(x, h, y, yaw, roll = 0, pitch = 0, s = 1) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    // R = Ry(yaw) * Rz(pitch) * Rx(roll): the nose runs along local +x.
    const rz = [cp, sp, 0, -sp, cp, 0, 0, 0, 1];
    const rx = [1, 0, 0, 0, cr, sr, 0, -sr, cr];
    const ry = [cy, 0, -sy, 0, 1, 0, sy, 0, cy];
    const mul3 = (a, b) => {
      const o = new Array(9);
      for (let c = 0; c < 3; c += 1) for (let r = 0; r < 3; r += 1) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
      return o;
    };
    const R = mul3(ry, mul3(rz, rx));
    const m = new Float32Array(16);
    m[0] = R[0] * s; m[1] = R[1] * s; m[2] = R[2] * s;
    m[4] = R[3] * s; m[5] = R[4] * s; m[6] = R[5] * s;
    m[8] = R[6] * s; m[9] = R[7] * s; m[10] = R[8] * s;
    m[12] = x; m[13] = h; m[14] = y; m[15] = 1;
    return m;
  },
};

export function compileProgram(gl, vertexSource, fragmentSource) {
  const make = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const uniforms = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i += 1) {
    const info = gl.getActiveUniform(p, i);
    uniforms[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name);
  }
  return { program: p, uniforms };
}

export function hexColor(hex, k = 1) {
  const v = parseInt(hex.slice(1), 16);
  return [(((v >> 16) & 255) / 255) * k, (((v >> 8) & 255) / 255) * k, ((v & 255) / 255) * k];
}

/** Collects flat-shaded triangles: position, normal and colour per vertex. */
export function createMeshBuilder() {
  const pos = [];
  const nrm = [];
  const col = [];
  const tri = (a, b, c, color) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) {
      pos.push(p[0], p[1], p[2]);
      nrm.push(nx, ny, nz);
      col.push(color[0], color[1], color[2]);
    }
  };
  const quad = (a, b, c, d, color) => {
    tri(a, b, c, color);
    tri(a, c, d, color);
  };
  const b = {
    tri,
    quad,
    /** Box from (x0,y0,z0) to (x1,y1,z1); `top` shrinks the top face (a tapered body). */
    box(x0, y0, z0, x1, y1, z1, color, topShrinkX = 0, topShrinkZ = 0, topColor = color) {
      const tx0 = x0 + topShrinkX, tx1 = x1 - topShrinkX, tz0 = z0 + topShrinkZ, tz1 = z1 - topShrinkZ;
      const p = [
        [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
        [tx0, y1, tz0], [tx1, y1, tz0], [tx1, y1, tz1], [tx0, y1, tz1],
      ];
      quad(p[4], p[7], p[6], p[5], topColor);
      quad(p[0], p[1], p[2], p[3], color);
      quad(p[0], p[4], p[5], p[1], color);
      quad(p[2], p[6], p[7], p[3], color);
      quad(p[1], p[5], p[6], p[2], color);
      quad(p[3], p[7], p[4], p[0], color);
    },
    /** Upright cone (or frustum when rTop > 0) around (x, z), from height y0 to y1. */
    cone(x, z, y0, y1, r0, rTop, sides, color, tipColor = color, phase = 0) {
      for (let i = 0; i < sides; i += 1) {
        const a0 = phase + (i / sides) * Math.PI * 2;
        const a1 = phase + ((i + 1) / sides) * Math.PI * 2;
        const b0 = [x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0];
        const b1 = [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0];
        if (rTop <= 0) tri(b0, [x, y1, z], b1, i % 2 ? color : tipColor);
        else quad(b0, [x + Math.cos(a0) * rTop, y1, z + Math.sin(a0) * rTop], [x + Math.cos(a1) * rTop, y1, z + Math.sin(a1) * rTop], b1, color);
      }
    },
    /** A wheel: a short cylinder lying along local z. */
    wheel(x, y, z, r, w, color, hub) {
      const sides = 10;
      for (let i = 0; i < sides; i += 1) {
        const a0 = (i / sides) * Math.PI * 2;
        const a1 = ((i + 1) / sides) * Math.PI * 2;
        const p0 = [x + Math.cos(a0) * r, y + Math.sin(a0) * r];
        const p1 = [x + Math.cos(a1) * r, y + Math.sin(a1) * r];
        quad([p0[0], p0[1], z - w / 2], [p0[0], p0[1], z + w / 2], [p1[0], p1[1], z + w / 2], [p1[0], p1[1], z - w / 2], color);
        tri([x, y, z + w / 2], [p1[0], p1[1], z + w / 2], [p0[0], p0[1], z + w / 2], hub);
        tri([x, y, z - w / 2], [p0[0], p0[1], z - w / 2], [p1[0], p1[1], z - w / 2], hub);
      }
    },
    sphere(x, y, z, r, color, bandColor = null, bandFrom = 99, bandTo = 99) {
      const rings = 6;
      const segs = 10;
      const at = (i, j) => {
        const t = (i / rings) * Math.PI;
        const a = (j / segs) * Math.PI * 2;
        return [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r];
      };
      for (let i = 0; i < rings; i += 1) {
        for (let j = 0; j < segs; j += 1) {
          // The band (a visor) covers the front half of the chosen rings.
          const front = j >= segs * 0.75 || j < segs * 0.25;
          const c = bandColor && i >= bandFrom && i <= bandTo && front ? bandColor : color;
          quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), c);
        }
      }
    },
    count: () => pos.length / 3,
    arrays: () => ({ pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col) }),
  };
  return b;
}

/** Upload a built mesh into a vertex array object for the lit-object program. */
export function uploadMesh(gl, builder) {
  const a = builder.arrays();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  [a.pos, a.nrm, a.col].forEach((data, loc) => {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
  });
  gl.bindVertexArray(null);
  return { vao, count: a.pos.length / 3 };
}
