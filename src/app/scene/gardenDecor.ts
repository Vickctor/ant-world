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
/** Leaves lie this far above the ground, clear of the grain. */
const LEAF_LIFT_MM = 0.3;
/** How far a leaf's or plant's footprint is sampled for the lowest ground under it. */
const FOOTPRINT_SAMPLES = 8;

/**
 * Where the garden's still props stand (ADR-0019): the blueprint's stones, fallen leaves and
 * plants, as models on the ground. Stones are scaled to their footprint, which is also what
 * the ants walk around; leaves and plants keep the modelled size, times the leaf's scale.
 */
export function gardenDecor(ground: GardenGround): DecorPlacement[] {
  const { stones, leaves, plants } = ground.blueprint;
  const height = (x: number, z: number) => ground.terrain.heightAt(x, z);
  const placements: DecorPlacement[] = [];
  for (const stone of stones) {
    const width = stone.radiusMm * 2;
    placements.push({
      id: pick(STONE_MODELS, stone.variant),
      x: stone.x,
      y: lowest(height, stone.x, stone.z, stone.radiusMm) - width * STONE_SINK,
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
      y: height(leaf.x, leaf.z) + LEAF_LIFT_MM,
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
      y: lowest(height, plant.x, plant.z, plant.radiusMm * 0.5),
      z: plant.z,
      yaw: plant.yaw,
      widthMm: null,
      scale: 1,
    });
  }
  return placements;
}

function pick<T>(models: readonly [T, ...T[]], variant: number): T {
  return models[Math.abs(Math.trunc(variant)) % models.length] ?? models[0];
}

/** The lowest ground at the centre and around a circle of `radius`. */
function lowest(height: (x: number, z: number) => number, x: number, z: number, radius: number) {
  let low = height(x, z);
  for (let i = 0; i < FOOTPRINT_SAMPLES; i++) {
    const angle = (i / FOOTPRINT_SAMPLES) * Math.PI * 2;
    low = Math.min(low, height(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius));
  }
  return low;
}
