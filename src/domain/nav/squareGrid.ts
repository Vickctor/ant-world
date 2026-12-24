import { Adjacency } from './Adjacency';
import { STEP_DIAGONAL, STEP_STRAIGHT } from './NavGraph';

/**
 * What the square navigation grids share (the garden's, the 20 m forest's coarse and fine
 * ones): cells in rows of `side`, 8 neighbours each, `blocked` ones not 0. Where a cell lies
 * in the world is each grid's own business.
 */

/** The directions (x, z): the four straight ones first. */
// biome-ignore format: a table
const OFFSETS = Int8Array.of(1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1);

/** The adjacency of a `side` × `side` grid, no direction open yet (`openWays`). */
export function gridAdjacency(side: number): Adjacency {
  const deltas: number[] = [];
  const costs: number[] = [];
  for (let k = 0; k < 8; k++) {
    deltas.push((OFFSETS[k * 2] ?? 0) + side * (OFFSETS[k * 2 + 1] ?? 0));
    costs.push(k < 4 ? STEP_STRAIGHT : STEP_DIAGONAL);
  }
  return new Adjacency(side * side, deltas, costs);
}

/** Opens every free cell's directions to its free neighbours, and closes the others. */
export function openWays(adjacency: Adjacency, blocked: Uint8Array, side: number): void {
  const { masks } = adjacency;
  for (let j = 0, cell = 0; j < side; j++) {
    for (let i = 0; i < side; i++, cell++) {
      masks[cell] = blocked[cell] === 0 ? openMask(blocked, side, i, j) : 0;
    }
  }
}

/** Which of the 8 directions lead to a free neighbour, as bits. */
function openMask(blocked: Uint8Array, side: number, i: number, j: number): number {
  let mask = 0;
  for (let k = 0; k < 8; k++) {
    const ni = i + (OFFSETS[k * 2] ?? 0);
    const nj = j + (OFFSETS[k * 2 + 1] ?? 0);
    if (ni < 0 || nj < 0 || ni >= side || nj >= side) continue;
    if (blocked[ni + nj * side] !== 0) continue;
    // Diagonals only where both straight cells are free: no squeezing past a corner.
    if (k >= 4 && (blocked[ni + j * side] !== 0 || blocked[i + nj * side] !== 0)) continue;
    mask |= 1 << k;
  }
  return mask;
}

/** The free cell nearest to `home` within `radius` cells, or −1. */
export function nearestFree(
  blocked: Uint8Array,
  side: number,
  home: number,
  radius: number,
): number {
  const hi = home % side;
  const hj = Math.floor(home / side);
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let dj = -radius; dj <= radius; dj++) {
    for (let di = -radius; di <= radius; di++) {
      const i = hi + di;
      const j = hj + dj;
      if (i < 0 || j < 0 || i >= side || j >= side) continue;
      const cell = i + j * side;
      const distance = di * di + dj * dj;
      if (blocked[cell] === 0 && distance < bestDistance) {
        best = cell;
        bestDistance = distance;
      }
    }
  }
  return best;
}
