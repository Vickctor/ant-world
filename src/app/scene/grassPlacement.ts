import type { Rng } from '@domain/core/Rng';
import { beyondClearing } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';
import type { GroundObstacle } from '@domain/world/SurfaceNav';
import { GRASS_FLOATS_PER_TUFT } from '@view3d/garden/GrassField';
import { type ClumpSpot, gatherTuft } from '@view3d/garden/grassClumps';

/** Grass tufts in the layout of `GRASS_FLOATS_PER_TUFT`, plus a thinning rank per tuft. */
export interface GrassTufts {
  readonly count: number;
  readonly data: Float32Array;
  readonly rank: Float32Array;
}

const MM2_PER_DM2 = 10_000;
/** A tuft drawn in to its clump stands on at most this much of the mound. */
const MOST_MOUND = 0.3;
const MOST_GULLY = 0.15;

/**
 * How much of the lawn's grass grows at (x, z): all of it on the patch, thinning out beyond
 * its edge until `extentMm`; in a forest (M7-02) beyond the clearing's wavy edge instead, so
 * the forest floor stays litter and moss (and the grass costs no more than the old patch's).
 */
function edgeFade(ground: GardenGround, x: number, z: number, extentMm: number): number {
  const forest = ground.blueprint.forest;
  if (forest) return Math.max(0, 1 - beyondClearing(forest, x, z) / forest.clearing.blendMm);
  const outside = Math.max(Math.abs(x), Math.abs(z)) - ground.halfMm;
  return outside <= 0 ? 1 : Math.max(0, 1 - outside / (extentMm - ground.halfMm));
}

/**
 * Draws a tuft in to its clump (M9-01b); one that would end up on something keeps its place, so
 * the lawn has as much grass as an even one.
 */
function intoClump(
  ground: GardenGround,
  exclusions: readonly GroundObstacle[],
  extentMm: number,
  spot: ClumpSpot,
): void {
  const { x, z } = spot;
  gatherTuft(x, z, spot);
  const inside = Math.max(Math.abs(spot.x), Math.abs(spot.z)) <= extentMm;
  const bare = ground.lawn(spot.x, spot.z) <= 0 || isDug(ground, spot.x, spot.z);
  if (inside && !bare && !isTaken(exclusions, spot.x, spot.z)) return;
  spot.x = x;
  spot.z = z;
}

/** On the mound or in a gully. */
function isDug(ground: GardenGround, x: number, z: number): boolean {
  return ground.mound(x, z) > MOST_MOUND || ground.gully(x, z) > MOST_GULLY;
}

function isTaken(exclusions: readonly GroundObstacle[], x: number, z: number): boolean {
  return exclusions.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius);
}

/**
 * Scatters tufts over the lawn at `densityPerDm2`: none on bare soil, on the entrance mound
 * or under `exclusions` (stones, plants), gathered in clumps, thinning out between the patch edge and `extentMm`
 * so the lawn does not end in a straight line.
 */
export function placeGrassTufts(
  ground: GardenGround,
  exclusions: readonly GroundObstacle[],
  densityPerDm2: number,
  extentMm: number,
  rng: Rng,
): GrassTufts {
  const candidates = Math.round((densityPerDm2 * (2 * extentMm) ** 2) / MM2_PER_DM2);
  const data = new Float32Array(candidates * GRASS_FLOATS_PER_TUFT);
  const rank = new Float32Array(candidates);
  const spot: ClumpSpot = { x: 0, z: 0, height: 1 };
  let count = 0;

  for (let i = 0; i < candidates; i++) {
    const x = (rng.float() * 2 - 1) * extentMm;
    const z = (rng.float() * 2 - 1) * extentMm;
    const chance = rng.float();
    const lawn = ground.lawn(x, z);
    const probability =
      lawn * (1 - ground.mound(x, z)) * (1 - ground.gully(x, z)) * edgeFade(ground, x, z, extentMm);
    if (chance >= probability || isTaken(exclusions, x, z)) continue;
    spot.x = x;
    spot.z = z;
    intoClump(ground, exclusions, extentMm, spot);
    const o = count * GRASS_FLOATS_PER_TUFT;
    data[o] = spot.x;
    data[o + 1] = ground.terrain.heightAt(spot.x, spot.z);
    data[o + 2] = spot.z;
    data[o + 3] = rng.float() * Math.PI * 2;
    data[o + 4] = (0.75 + 0.5 * rng.float()) * (0.6 + 0.4 * lawn) * spot.height;
    data[o + 5] = 0.85 + 0.3 * rng.float();
    data[o + 6] = rng.float();
    data[o + 7] = rng.float() * Math.PI * 2;
    rank[count] = rng.float();
    count++;
  }
  return {
    count,
    data: data.slice(0, count * GRASS_FLOATS_PER_TUFT),
    rank: rank.slice(0, count),
  };
}
