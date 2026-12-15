/**
 * The vector math of `Locomotion`'s per-tick steps, on its structure-of-arrays state: each
 * function reads and writes the three floats at `o` of the arrays it gets (and the anchor at `g`
 * of `goal`), so nothing is allocated.
 */

/**
 * Points `travel` at the goal anchor (when it is not already there) and returns the distance to
 * it (mm).
 */
export function aimTravel(
  pos: Float32Array,
  goal: Float32Array,
  travel: Float32Array,
  o: number,
  g: number,
): number {
  const dx = (goal[g] ?? 0) - (pos[o] ?? 0);
  const dy = (goal[g + 1] ?? 0) - (pos[o + 1] ?? 0);
  const dz = (goal[g + 2] ?? 0) - (pos[o + 2] ?? 0);
  const length = Math.hypot(dx, dy, dz);
  if (length > 1e-6) {
    travel[o] = dx / length;
    travel[o + 1] = dy / length;
    travel[o + 2] = dz / length;
  }
  return length;
}

/** Moves `pos` the share `t` of the way to the goal anchor. */
export function stepAlong(
  pos: Float32Array,
  goal: Float32Array,
  o: number,
  g: number,
  t: number,
): void {
  const dx = (goal[g] ?? 0) - (pos[o] ?? 0);
  const dy = (goal[g + 1] ?? 0) - (pos[o + 1] ?? 0);
  const dz = (goal[g + 2] ?? 0) - (pos[o + 2] ?? 0);
  pos[o] = (pos[o] ?? 0) + dx * t;
  pos[o + 1] = (pos[o + 1] ?? 0) + dy * t;
  pos[o + 2] = (pos[o + 2] ?? 0) + dz * t;
}

/** The distance (mm) from `pos` to the goal anchor. */
export function gapTo(pos: Float32Array, goal: Float32Array, o: number, g: number): number {
  return Math.hypot(
    (goal[g] ?? 0) - (pos[o] ?? 0),
    (goal[g + 1] ?? 0) - (pos[o + 1] ?? 0),
    (goal[g + 2] ?? 0) - (pos[o + 2] ?? 0),
  );
}

/** Turns `up` the share `t` of the way towards the goal anchor's up direction, kept unit. */
export function easeUp(
  up: Float32Array,
  goal: Float32Array,
  o: number,
  g: number,
  t: number,
): void {
  const ux = (up[o] ?? 0) + ((goal[g + 3] ?? 0) - (up[o] ?? 0)) * t;
  const uy = (up[o + 1] ?? 0) + ((goal[g + 4] ?? 0) - (up[o + 1] ?? 0)) * t;
  const uz = (up[o + 2] ?? 0) + ((goal[g + 5] ?? 0) - (up[o + 2] ?? 0)) * t;
  const length = Math.hypot(ux, uy, uz) || 1;
  up[o] = ux / length;
  up[o + 1] = uy / length;
  up[o + 2] = uz / length;
}

/**
 * Keeps `forward` in the plane across `up` and, when `moving`, turns it towards `travel` by at
 * most `step` radians about up.
 */
export function turnForward(
  forward: Float32Array,
  up: Float32Array,
  travel: Float32Array,
  o: number,
  step: number,
  moving: boolean,
): void {
  const ux = up[o] ?? 0;
  const uy = up[o + 1] ?? 1;
  const uz = up[o + 2] ?? 0;
  // Current forward, kept in the plane across up.
  let fx = forward[o] ?? 1;
  let fy = forward[o + 1] ?? 0;
  let fz = forward[o + 2] ?? 0;
  let along = fx * ux + fy * uy + fz * uz;
  fx -= along * ux;
  fy -= along * uy;
  fz -= along * uz;
  if (!moving) {
    setUnit(forward, o, fx, fy, fz);
    return;
  }
  let wx = travel[o] ?? 0;
  let wy = travel[o + 1] ?? 0;
  let wz = travel[o + 2] ?? 0;
  along = wx * ux + wy * uy + wz * uz;
  wx -= along * ux;
  wy -= along * uy;
  wz -= along * uz;
  const wanted = Math.hypot(wx, wy, wz);
  const current = Math.hypot(fx, fy, fz);
  if (!(wanted > 1e-6 && current > 1e-6)) {
    setUnit(forward, o, fx, fy, fz);
    return;
  }
  rotateForward(
    forward,
    o,
    ux,
    uy,
    uz,
    fx / current,
    fy / current,
    fz / current,
    wx / wanted,
    wy / wanted,
    wz / wanted,
    step,
  );
}

/**
 * Writes into `forward` the unit forward f turned towards the unit wanted direction w about up u
 * by `step` radians, or w itself when it is nearer than that.
 */
function rotateForward(
  forward: Float32Array,
  o: number,
  ux: number,
  uy: number,
  uz: number,
  fx: number,
  fy: number,
  fz: number,
  wx: number,
  wy: number,
  wz: number,
  step: number,
): void {
  const angle = Math.acos(Math.max(-1, Math.min(1, fx * wx + fy * wy + fz * wz)));
  if (angle <= step) {
    setUnit(forward, o, wx, wy, wz);
    return;
  }
  // Rotate towards the wanted direction about up by `step` (side = up × forward).
  const sx = uy * fz - uz * fy;
  const sy = uz * fx - ux * fz;
  const sz = ux * fy - uy * fx;
  const sign = sx * wx + sy * wy + sz * wz >= 0 ? 1 : -1;
  const c = Math.cos(step);
  const s = Math.sin(step) * sign;
  setUnit(forward, o, fx * c + sx * s, fy * c + sy * s, fz * c + sz * s);
}

/** Writes (x, y, z) made unit into `out[o..o+2]`; leaves it as it was when (x, y, z) is ~zero. */
export function setUnit(out: Float32Array, o: number, x: number, y: number, z: number): void {
  const length = Math.hypot(x, y, z);
  if (length < 1e-6) {
    return;
  }
  out[o] = x / length;
  out[o + 1] = y / length;
  out[o + 2] = z / length;
}
