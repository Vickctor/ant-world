import type { GroundObstacle } from './SurfaceNav';

/** A shallow pool that never dries (M9-01e): water stands below `levelMm` within `radiusMm`. */
export interface Pool {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** The height of its surface (mm), on the ground's own scale. */
  readonly levelMm: number;
}

/** The ground's height (mm) at (x, z). */
type HeightAt = (x: number, z: number) => number;

/** The circles a pool is covered with stand this far apart, and reach over each other (mm). */
const STEP_MM = 6;
const REACH_MM = 4.5;
/** The muddy bank: this high over the water, and this far past the pool's circle (mm). */
const BANK_HIGH_MM = 5;
const BANK_PAST_MM = 24;
/** Anything moved out of the water is looked for a dry place in rings this far apart (mm). */
const RING_MM = 2.5;
const RINGS = 60;
const RING_PLACES = 24;

/** How deep the water is at (x, z) (mm); 0 on dry ground. */
export function waterDepth(
  pools: readonly Pool[],
  heightAt: HeightAt,
  x: number,
  z: number,
): number {
  let depth = 0;
  for (const pool of pools) {
    if (Math.hypot(x - pool.x, z - pool.z) >= pool.radiusMm) continue;
    depth = Math.max(depth, pool.levelMm - heightAt(x, z));
  }
  return depth;
}

/** How near the shore (x, z) is, by its height over the water: 1 at it and in it, 0 dry. */
export function bankShare(
  pools: readonly Pool[],
  heightAt: HeightAt,
  x: number,
  z: number,
): number {
  let share = 0;
  for (const pool of pools) {
    const past = (Math.hypot(x - pool.x, z - pool.z) - pool.radiusMm) / BANK_PAST_MM;
    if (past >= 1) continue;
    const over = (heightAt(x, z) - pool.levelMm) / BANK_HIGH_MM;
    share = Math.max(share, Math.min(1, 1 - over) * Math.min(1, 1 - past));
  }
  return share;
}

/** The water as circles the ants walk round, along its real shore. */
export function poolCircles(pools: readonly Pool[], heightAt: HeightAt): GroundObstacle[] {
  const circles: GroundObstacle[] = [];
  for (const pool of pools) {
    const reach = Math.ceil(pool.radiusMm / STEP_MM);
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const [x, z] = [pool.x + i * STEP_MM, pool.z + j * STEP_MM];
        if (waterDepth([pool], heightAt, x, z) > 0) circles.push({ x, z, radius: REACH_MM });
      }
    }
  }
  return circles;
}

/** Whether (x, z) is in the water, or nearer to it than `roomMm`. */
export function inWater(
  water: readonly GroundObstacle[],
  x: number,
  z: number,
  roomMm = 0,
): boolean {
  for (const o of water) {
    if (Math.hypot(x - o.x, z - o.z) < o.radius + roomMm) return true;
  }
  return false;
}

/** The place itself when it is dry, or the nearest one `roomMm` clear of the water. */
export function ashore(
  water: readonly GroundObstacle[],
  x: number,
  z: number,
  roomMm: number,
): { readonly x: number; readonly z: number } {
  if (!inWater(water, x, z, roomMm)) return { x, z };
  for (let ring = 1; ring <= RINGS; ring++) {
    for (let k = 0; k < RING_PLACES; k++) {
      const angle = (k / RING_PLACES) * Math.PI * 2;
      const [px, pz] = [x + Math.cos(angle) * ring * RING_MM, z + Math.sin(angle) * ring * RING_MM];
      if (!inWater(water, px, pz, roomMm)) return { x: px, z: pz };
    }
  }
  return { x, z };
}
