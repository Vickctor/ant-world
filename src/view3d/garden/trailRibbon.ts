/** A part of a line, from and to as shares of its length. */
export type Span = readonly [number, number];

/** A planned line's soft steps and the gaps between them (mm). */
const DASH_MM = 3;
const GAP_MM = 6;
/** Each piece melts into the ground over this much at its ends (mm), at most half of it. */
const FADE_MM = 6;
/** The band follows the ground in steps of at most this (mm). */
const STEP_MM = 5;

export interface Ribbon {
  readonly positions: Float32Array;
  /** White, opaque along the line and clear at the edges: r, g, b, a for each point. */
  readonly colors: Float32Array;
  readonly index: Uint32Array;
}

/** The points across the band (shares of half its width) and how much shows at each. */
const ACROSS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [-0.4, 0.75],
  [0, 1],
  [0.4, 0.75],
  [1, 0],
];

/**
 * A flat band `half` mm to either side of the line through `points` (x, z, x, z …), only over
 * `spans` of it, laid on the ground at `heightAt`; it melts into the ground at its edges and at
 * the ends of each span.
 */
export function trailRibbon(
  points: readonly number[],
  half: number,
  spans: readonly Span[],
  heightAt: (x: number, z: number) => number,
): Ribbon {
  const length = lengthOf(points);
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (const [from, to] of spans) {
    const spanMm = (to - from) * length;
    const steps = Math.max(2, Math.ceil(spanMm / STEP_MM));
    for (let k = 0; k <= steps; k++) {
      const ends = endFade((k / steps) * spanMm, spanMm);
      const { x, z, ux, uz } = pointAt(points, (from + ((to - from) * k) / steps) * length);
      const base = positions.length / 3;
      for (const [side, shown] of ACROSS) {
        const px = x - uz * side * half;
        const pz = z + ux * side * half;
        positions.push(px, heightAt(px, pz), pz);
        colors.push(1, 1, 1, shown * ends);
      }
      if (k > 0) joinRows(index, base - ACROSS.length, base);
    }
  }
  return {
    positions: Float32Array.from(positions),
    colors: Float32Array.from(colors),
    index: Uint32Array.from(index),
  };
}

/** How much shows `at` mm into a span `spanMm` long: rising smoothly from nothing at both ends. */
export function endFade(at: number, spanMm: number): number {
  const fade = Math.min(FADE_MM, spanMm / 2);
  if (fade <= 0) return 0;
  const t = Math.min(1, Math.min(at, spanMm - at) / fade);
  return t * t * (3 - 2 * t);
}

/** Two triangles between each two neighbours of the rows starting at `a` and `b`. */
function joinRows(index: number[], a: number, b: number): void {
  for (let k = 0; k + 1 < ACROSS.length; k++) {
    index.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k);
  }
}

/** A plan's line: whole as far as it is laid (a share), dashes after that. */
export function dashes(points: readonly number[], laid: number): Span[] {
  const length = lengthOf(points);
  const spans: Span[] = laid > 0 ? [[0, Math.min(1, laid)]] : [];
  for (let at = laid * length + (laid > 0 ? GAP_MM : 0); at < length; at += DASH_MM + GAP_MM) {
    spans.push([at / length, Math.min(1, (at + DASH_MM) / length)]);
  }
  return spans;
}

/** How long the line is (mm). */
export function lengthOf(points: readonly number[]): number {
  let length = 0;
  for (let k = 2; k < points.length; k += 2) length += segment(points, k).length;
  return length;
}

function segment(points: readonly number[], k: number) {
  const [x = 0, z = 0, toX = 0, toZ = 0] = points.slice(k - 2, k + 2);
  return { x, z, dx: toX - x, dz: toZ - z, length: Math.hypot(toX - x, toZ - z) };
}

/** The place `mm` along the line and the way it goes there, turning smoothly at the points. */
export function pointAt(points: readonly number[], mm: number) {
  let left = mm;
  for (let k = 2; k < points.length; k += 2) {
    const { x, z, dx, dz, length } = segment(points, k);
    const last = k + 2 >= points.length;
    if ((left > length && !last) || length === 0) {
      left -= length;
      continue;
    }
    const t = Math.min(1, left / length);
    return { x: x + dx * t, z: z + dz * t, ...wayAt(points, k, t) };
  }
  const [x = 0, z = 0] = points.slice(-2);
  return { x, z, ux: 1, uz: 0 };
}

/** The unit direction at share `t` of the segment ending at `k`, leaning to its neighbours'. */
function wayAt(points: readonly number[], k: number, t: number) {
  const here = segment(points, k);
  const near = t < 0.5 ? k - 2 : k + 2;
  const beside = near >= 2 && near < points.length ? segment(points, near) : here;
  const lean = beside.length > 0 ? Math.abs(t - 0.5) : 0;
  const ux = (here.dx / here.length) * (1 - lean) + (beside.dx / (beside.length || 1)) * lean;
  const uz = (here.dz / here.length) * (1 - lean) + (beside.dz / (beside.length || 1)) * lean;
  const size = Math.hypot(ux, uz) || 1;
  return { ux: ux / size, uz: uz / size };
}
