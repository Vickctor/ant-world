import { SeededRng } from '@domain/core/SeededRng';
import type { GardenGround } from '@domain/world/GardenGround';
import { GrassField } from '@view3d/garden/GrassField';
import { GRASS_DENSITY_PER_DM2, type GrassLevel } from '@view3d/garden/grassLod';
import { grassTufts } from '@view3d/garden/grassTuft';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { GrassParting } from '@view3d/gfx/GrassParting';
import type { SeasonLook } from '@view3d/gfx/SeasonLook';
import { placeGrassTufts } from './grassPlacement';

/**
 * Grass grows beyond the patch edge and thins out until here, so the lawn has no hard edge;
 * round the forest's clearing (M7-02) it reaches as far as the clearing's widest bay.
 */
const GRASS_EXTENT_MM = 420;

/**
 * The lawn's tufts, scattered the same way in every game (the blueprint's seed). `old`, the lawn
 * before the ground changed, takes them up when they fit in it: its materials stay compiled.
 */
export function buildLawn(
  ground: GardenGround,
  level: GrassLevel,
  veil: GroundVeil,
  look: SeasonLook,
  parting: GrassParting,
  old: GrassField | null = null,
): GrassField | null {
  const density = GRASS_DENSITY_PER_DM2[level];
  if (density <= 0) {
    return null;
  }
  const tufts = placeGrassTufts(
    ground,
    ground.obstacles,
    density,
    GRASS_EXTENT_MM,
    new SeededRng(ground.blueprint.grassSeed),
  );
  const fits = old !== null && tufts.count <= old.capacity;
  const grass = fits ? old : new GrassField(grassTufts(), tufts.count, veil, look, parting);
  grass.setTufts(tufts.data, tufts.rank, tufts.count);
  return grass;
}
