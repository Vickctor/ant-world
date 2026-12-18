import type { Rng } from '@domain/core/Rng';
import { beyondClearing } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';
import type { GroundObstacle } from '@domain/world/SurfaceNav';
import { GRASS_FLOATS_PER_TUFT } from '@view3d/garden/GrassField';

/** Grass tufts in the layout of `GRASS_FLOATS_PER_TUFT`, plus a thinning rank per tuft. */
export interface GrassTufts {
  readonly count: number;
  readonly data: Float32Array;
  readonly rank: Float32Array;
}

const MM2_PER_DM2 = 10_000;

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
 * Scatters tufts over the lawn at `densityPerDm2`: none on bare soil, on the entrance mound
 * or under `exclusions` (stones, plants), thinning out between the patch edge and `extentMm`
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
  let count = 0;

  for (let i = 0; i < candidates; i++) {
    const x = (rng.float() * 2 - 1) * extentMm;
    const z = (rng.float() * 2 - 1) * extentMm;
    const chance = rng.float();
    const lawn = ground.lawn(x, z);
    const probability = lawn * (1 - ground.mound(x, z)) * edgeFade(ground, x, z, extentMm);
    if (chance >= probability || exclusions.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius)) {
      continue;
    }
    const o = count * GRASS_FLOATS_PER_TUFT;
    data[o] = x;
    data[o + 1] = ground.terrain.heightAt(x, z);
    data[o + 2] = z;
    data[o + 3] = rng.float() * Math.PI * 2;
    data[o + 4] = (0.75 + 0.5 * rng.float()) * (0.6 + 0.4 * lawn);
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
