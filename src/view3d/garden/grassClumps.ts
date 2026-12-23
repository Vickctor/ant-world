/**
 * How the grass stands in clumps with winding lanes of soil between them (M9-01b, ADR-0125):
 * every tuft of an even lawn is drawn in towards the middle of its clump, so there is as much
 * grass as before, and the bare lanes along the clumps' borders all join up. Pure functions of
 * the place, the same in every game and in both forests.
 */

/** The clumps' middles stand about this far apart (mm), off their grid by at most this share. */
const SPACING_MM = 74;
const JITTER = 0.31;
/** A clump keeps this share of its place, by the clump; the rest is lane. */
const KEEP = { from: 0.46, to: 0.66 } as const;
/** Its outline waves by this share, so the lanes wind. */
const WAVE = 0.13;
/** The clumps' height, and how much lower the tufts at the rim are. */
const HEIGHT = { from: 0.62, to: 1.42 } as const;
const RIM_DROOP = 0.42;
/** The lane's edge is this soft, as a share of the clump's place. */
const EDGE = 0.13;

/** A tuft's place in its clump. */
export interface ClumpSpot {
  x: number;
  z: number;
  /** Times the tuft's height. */
  height: number;
}

interface Nearest {
  x: number;
  z: number;
  hash: number;
  first: number;
  second: number;
}

const near: Nearest = { x: 0, z: 0, hash: 0, first: 0, second: 0 };

/** Where the tuft that an even lawn has at (x, z) stands, written to `out`. */
export function gatherTuft(x: number, z: number, out: ClumpSpot): void {
  findClump(x, z);
  const dx = x - near.x;
  const dz = z - near.z;
  const keep = keepOf(dx, dz);
  out.x = near.x + dx * keep;
  out.z = near.z + dz * keep;
  // 0 in the clump's middle, 1 at the border with the next one.
  const rim = (2 * near.first) / Math.max(1e-6, near.first + near.second);
  const tall = HEIGHT.from + (HEIGHT.to - HEIGHT.from) * fraction(near.hash * 7.13);
  out.height = tall * (1 - RIM_DROOP * rim * rim);
}

/** How much a clump covers (x, z): 1 inside, 0 in a lane. */
export function clumpCover(x: number, z: number): number {
  findClump(x, z);
  const lane = 1 - keepOf(x - near.x, z - near.z);
  const inside = (near.second - near.first) / Math.max(1e-6, near.second + near.first);
  const t = Math.max(0, Math.min(1, (inside - lane + EDGE) / (2 * EDGE)));
  return t * t * (3 - 2 * t);
}

function keepOf(dx: number, dz: number): number {
  const turn = Math.atan2(dz, dx);
  const wave = Math.sin(turn * 3 + near.hash * 40) + 0.6 * Math.sin(turn * 5 + near.hash * 90);
  return (KEEP.from + (KEEP.to - KEEP.from) * near.hash) * (1 + WAVE * wave * 0.7);
}

/** The clump whose place (x, z) is in, and how far the two nearest middles are, into `near`. */
function findClump(x: number, z: number): void {
  const col = Math.floor(x / SPACING_MM);
  const row = Math.floor(z / SPACING_MM);
  near.first = near.second = Number.POSITIVE_INFINITY;
  for (let j = row - 1; j <= row + 1; j++) {
    for (let i = col - 1; i <= col + 1; i++) {
      const hash = hashOf(i, j);
      const cx = (i + 0.5 + (hash * 2 - 1) * JITTER) * SPACING_MM;
      const cz = (j + 0.5 + (fraction(hash * 91.7) * 2 - 1) * JITTER) * SPACING_MM;
      const far = Math.hypot(x - cx, z - cz);
      if (far < near.first) {
        near.second = near.first;
        near.first = far;
        near.x = cx;
        near.z = cz;
        near.hash = hash;
      } else if (far < near.second) near.second = far;
    }
  }
}

function hashOf(i: number, j: number): number {
  return fraction(Math.sin(i * 127.1 + j * 311.7) * 43_758.5453);
}

function fraction(value: number): number {
  return value - Math.floor(value);
}
