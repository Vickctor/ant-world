import type { GardenGround } from '@domain/world/GardenGround';
import type { AssetId } from '@view3d/assets/AssetLoader';
import type { DecorPlacement } from '@view3d/garden/GardenDecorView';

/** Blueprint variants → models (docs/ASSETS.md "Növények, kövek, levelek"). */
const STONE_MODELS = [
  'stone_round',
  'stone_flat',
  'stone_mossy',
] as const satisfies readonly AssetId<'prop'>[];
const LEAF_MODELS = [
  'leaf_oak',
  'leaf_birch',
  'leaf_maple',
] as const satisfies readonly AssetId<'prop'>[];
const PLANT_MODELS = { dandelion: 'dandelion' } as const satisfies Record<string, AssetId<'prop'>>;

/** Stones sink this share of their footprint into the ground, so slopes show no gap. */
const STONE_SINK = 0.08;
/** How high each of the stone models is, times its width. */
const STONE_HIGH = [0.556, 0.354, 0.547] as const;
/** Leaves lie this far above the ground, clear of the grain. */
const LEAF_LIFT_MM = 0.3;

/**
 * Where the garden's still props stand (ADR-0019): the blueprint's stones, fallen leaves and
 * plants, as models on the ground. Stones are scaled to their footprint, which is also what
 * the ants walk around; leaves and plants keep the modelled size, times the leaf's scale.
 */
export function gardenDecor(ground: GardenGround): DecorPlacement[] {
  const { stones, leaves, plants } = ground.blueprint;
  const placements: DecorPlacement[] = [];
  for (const stone of stones) {
    const width = stone.radiusMm * 2;
    placements.push({
      id: pick(STONE_MODELS, stone.variant),
      x: stone.x,
      y: ground.lowestUnder(stone.x, stone.z, stone.radiusMm) - width * STONE_SINK,
      z: stone.z,
      yaw: stone.yaw,
      widthMm: width,
      scale: 1,
    });
  }
  for (const leaf of leaves) {
    placements.push({
      id: pick(LEAF_MODELS, leaf.variant),
      x: leaf.x,
      y: ground.terrain.heightAt(leaf.x, leaf.z) + LEAF_LIFT_MM,
      z: leaf.z,
      yaw: leaf.yaw,
      widthMm: null,
      scale: leaf.scale,
    });
  }
  for (const plant of plants) {
    placements.push({
      id: PLANT_MODELS[plant.kind],
      x: plant.x,
      // The same height the ants climb it at (PlantStem).
      y: ground.plantBase(plant),
      z: plant.z,
      yaw: plant.yaw,
      widthMm: null,
      scale: 1,
    });
  }
  return placements;
}

/** The height of a stone's top as it is drawn (mm). */
export function stoneTopMm(
  ground: Pick<GardenGround, 'lowestUnder'>,
  { x, z, radiusMm, variant }: GardenGround['blueprint']['stones'][number],
): number {
  const foot = ground.lowestUnder(x, z, radiusMm);
  return foot + 2 * radiusMm * (pick(STONE_HIGH, variant) - STONE_SINK);
}

function pick<T>(models: readonly [T, ...T[]], variant: number): T {
  return models[Math.abs(Math.trunc(variant)) % models.length] ?? models[0];
}
