// Small 3D vector and matrix helpers shared by flight, camera and rendering.
// World axes: x east, y up, z south, so heading 0 (north) faces -z.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const deg = (rad) => (rad * 180) / Math.PI;
export const rad = (degrees) => (degrees * Math.PI) / 180;

export const vec = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const add = (a, b) => vec(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a, b) => vec(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a, s) => vec(a.x * s, a.y * s, a.z * s);
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a, b) => vec(
  a.y * b.z - a.z * b.y,
  a.z * b.x - a.x * b.z,
  a.x * b.y - a.y * b.x,
);
export const length = (a) => Math.hypot(a.x, a.y, a.z);
export function normalize(a) {
  const n = length(a) || 1;
  return scale(a, 1 / n);
}
export const lerpVec = (a, b, t) => vec(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
export const distance = (a, b) => length(sub(a, b));

/**
 * Aircraft basis for yaw (heading, 0 north), pitch (nose up positive) and
 * roll (right wing down positive). Returns unit forward, right and up vectors.
 */
export function flightBasis(yaw, pitch, roll) {
  const cp = Math.cos(pitch);
  const forward = vec(Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  const rightFlat = normalize(cross(forward, vec(0, 1, 0)));
  const upFlat = cross(rightFlat, forward);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const right = add(scale(rightFlat, cr), scale(upFlat, -sr));
  const up = add(scale(rightFlat, sr), scale(upFlat, cr));
  return { forward, right, up };
}

/** Column-major 4x4 model matrix: local x right, y up, z toward the tail. */
export function modelMatrix(pos, basis, s = 1) {
  const { right, up, forward } = basis;
  return new Float32Array([
    right.x * s, right.y * s, right.z * s, 0,
    up.x * s, up.y * s, up.z * s, 0,
    -forward.x * s, -forward.y * s, -forward.z * s, 0,
    pos.x, pos.y, pos.z, 1,
  ]);
}

/** Column-major translation + uniform scale matrix, for props and crates. */
export function placeMatrix(x, y, z, s = 1, yaw = 0) {
  const c = Math.cos(yaw) * s;
  const sn = Math.sin(yaw) * s;
  return new Float32Array([
    c, 0, -sn, 0,
    0, s, 0, 0,
    sn, 0, c, 0,
    x, y, z, 1,
  ]);
}

/** Perspective projection, column-major, WebGL clip space. */
export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

/** View matrix looking from eye toward target with the given up hint. */
export function lookAt(eye, target, upHint) {
  const forward = normalize(sub(target, eye));
  const right = normalize(cross(forward, upHint));
  const up = cross(right, forward);
  return new Float32Array([
    right.x, up.x, -forward.x, 0,
    right.y, up.y, -forward.y, 0,
    right.z, up.z, -forward.z, 0,
    -dot(right, eye), -dot(up, eye), dot(forward, eye), 1,
  ]);
}

export function multiply(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

/** Project a world point to screen pixels; returns null when behind camera. */
export function projectToScreen(point, viewProj, width, height) {
  const x = point.x;
  const y = point.y;
  const z = point.z;
  const cx = viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12];
  const cy = viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13];
  const cw = viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15];
  if (cw <= 0.1) return null;
  return { x: ((cx / cw) * 0.5 + 0.5) * width, y: (0.5 - (cy / cw) * 0.5) * height, depth: cw };
}

/** Deterministic hash noise in [0,1) for scatter placement. */
export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  h -= Math.floor(h);
  return h;
}
