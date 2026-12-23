/**
 * The vector math of the ant the player walks (M9-02), on three floats at an offset of a longer
 * array: nothing is allocated.
 */

export function dotAt(a: Float32Array, ao: number, b: Float32Array, bo: number): number {
  return (
    (a[ao] ?? 0) * (b[bo] ?? 0) +
    (a[ao + 1] ?? 0) * (b[bo + 1] ?? 0) +
    (a[ao + 2] ?? 0) * (b[bo + 2] ?? 0)
  );
}

/** Makes the vector at `v[o]` square to the unit `up`, and unit; leaves a vanishing one. */
export function squareTo(v: Float32Array, o: number, up: Float32Array, uo: number): void {
  const along = dotAt(v, o, up, uo);
  const x = (v[o] ?? 0) - along * (up[uo] ?? 0);
  const y = (v[o + 1] ?? 0) - along * (up[uo + 1] ?? 0);
  const z = (v[o + 2] ?? 0) - along * (up[uo + 2] ?? 0);
  const length = Math.hypot(x, y, z);
  if (length < 1e-6) return;
  v[o] = x / length;
  v[o + 1] = y / length;
  v[o + 2] = z / length;
}

/**
 * Carries the direction at `v[o]` along as the up turns from `from` to `to` (both unit), by the
 * shortest turn: walking up a wall, what was ahead is now up the wall.
 */
export function carryOver(
  v: Float32Array,
  o: number,
  from: Float32Array,
  fo: number,
  to: Float32Array,
  t: number,
): void {
  const cos = dotAt(from, fo, to, t);
  // Turned right over: no turn is the shortest, and the direction holds as it is.
  if (cos > -0.999) {
    // v − (v·(from + to)) / (1 + from·to) × from-to terms: Rodrigues' turn without angles.
    const vf = dotAt(v, o, from, fo);
    const vt = dotAt(v, o, to, t);
    const k = 1 / (1 + cos);
    const a = -k * (vf + vt);
    const b = k * ((1 + 2 * cos) * vf - vt);
    for (let i = 0; i < 3; i++) {
      v[o + i] = (v[o + i] ?? 0) + a * (from[fo + i] ?? 0) + b * (to[t + i] ?? 0);
    }
  }
  squareTo(v, o, to, t);
}

/** The direction at `v[o]` turned about the unit `up` by `angle` (radians), into `out[at]`. */
export function turned(
  v: Float32Array,
  o: number,
  up: Float32Array,
  uo: number,
  angle: number,
  out: Float32Array,
  at: number,
): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const [x, y, z] = [v[o] ?? 0, v[o + 1] ?? 0, v[o + 2] ?? 0];
  const [ux, uy, uz] = [up[uo] ?? 0, up[uo + 1] ?? 1, up[uo + 2] ?? 0];
  out[at] = x * c + (uy * z - uz * y) * s;
  out[at + 1] = y * c + (uz * x - ux * z) * s;
  out[at + 2] = z * c + (ux * y - uy * x) * s;
}
