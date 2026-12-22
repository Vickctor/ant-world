import { FOREST_DETAIL } from '@content/forestDetail';
import type { Season } from '@domain/time/Season';
import type { ForestBush, ForestSapling } from '@domain/world/ForestLayout';
import type { BushSpecies, SaplingSpecies } from '@domain/world/forestSpecies';
import type { ModelCopy } from './bakeModels';
import type { ForestModelId } from './ForestModels';
import { share } from './woodCopies';

/** The models' own sizes (assets-src/recipes/forest_bushes.py, forest_saplings.py). */
const BUSH_RADIUS = 50;
const SAPLING_HEIGHT = 300;
const SINK_MM = 1;
/** A plant is this much shorter or taller than its species, at the most. */
const UNEVEN = 0.1;
const TALL_SALT = 0x7a11;

/** A bush's height, in its radii, as its model stands (a click finds it by that too). */
export const BUSH_TALL = {
  raspberry: 2,
  blackberry: 1.1,
  bilberry: 0.95,
  hazel: 2.6,
  sloe: 2.2,
} as const satisfies Record<BushSpecies, number>;

/** A bush, turned and sized by its own seed and place; `season` null: it never shows its fruit. */
export function bushCopy(bush: ForestBush, season: Season | null): ModelCopy {
  return plantCopy(`bush_${bush.species}`, bush, bush.radiusMm / BUSH_RADIUS, season);
}

/** A young tree, likewise. */
export function saplingCopy(sapling: ForestSapling, season: Season | null): ModelCopy {
  return plantCopy(
    `sapling_${sapling.species}`,
    sapling,
    sapling.heightMm / SAPLING_HEIGHT,
    season,
  );
}

/** Whether `species` carries its fruit in `season`. */
export function bearsIn(species: BushSpecies | SaplingSpecies, season: Season): boolean {
  const seasons: readonly Season[] = FOREST_DETAIL.fruitSeasons[species];
  return seasons.includes(season);
}

function plantCopy(
  id: ForestModelId,
  plant: ForestBush | ForestSapling,
  size: number,
  season: Season | null,
): ModelCopy {
  const tall = size * (1 - UNEVEN + 2 * UNEVEN * share(plant.seed ^ TALL_SALT));
  return {
    id,
    x: plant.x,
    z: plant.z,
    yaw: share(plant.seed) * Math.PI * 2,
    scale: [size, tall, size],
    sinkMm: SINK_MM,
    bare: season === null || !bearsIn(plant.species, season),
  };
}
