import { mix32 } from '../core/hash';
import type { Rng } from '../core/Rng';
import { SeededRng } from '../core/SeededRng';
import type { AreaPlant, ForestAreas } from './ForestAreas';
import {
  beyondClearing,
  type ForestClump,
  type ForestLayout,
  type ForestSpot,
} from './ForestLayout';
import type { ForestBlueprint } from './GardenBlueprint';

/** The seeds' salts: a plant's roll, and the draw of the new ones. */
const KEEP_SALT = 0x6b65_6570;
const GROW_SALT = 0x6772_6f77;
/** New plants keep this far from what stands there, and off the clearing (mm). */
const CLEAR_MM = 15;
/** They keep this far inside the ground's edge, as the layout's do. */
const EDGE_SHARE = 0.96;

/**
 * The 2 m forest's low plants by its areas (M7-04): the layout's own ferns, moss and mushrooms
 * thin out where their area has few of them, and more grow where it has many. Everything the
 * ants walk round, and the strawberries and flowers whose fruit and seeds they carry, stays
 * where it was; new flowers join them.
 */
export function growAreas(
  layout: ForestLayout,
  forest: ForestBlueprint,
  areas: ForestAreas,
  halfMm: number,
): ForestLayout {
  const area = (4 * halfMm * halfMm - Math.PI * forest.clearing.radiusMm ** 2) / 1e6;
  const kept = (plant: AreaPlant, spots: readonly ForestSpot[]) =>
    spots.filter(({ x, z, seed }) => {
      const roll = mix32((seed ^ KEEP_SALT) >>> 0) / 0x1_0000_0000;
      return roll < areas.blueprint.plants[areas.at(x, z)][plant];
    });
  const free = (x: number, z: number) =>
    beyondClearing(forest, x, z) > CLEAR_MM &&
    layout.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.radius + CLEAR_MM);
  const rng = new SeededRng((forest.layoutSeed ^ GROW_SALT) >>> 0);
  const more = (plant: AreaPlant, radiusMm: number) =>
    sprout(
      rng,
      areas,
      plant,
      Math.round(forest.perM2[plant] * area),
      halfMm * EDGE_SHARE,
      free,
    ).map((spot) => ({ ...spot, radiusMm }));
  const flowers: ForestClump[] = more('flowerClumps', 25).map((spot) => ({
    ...spot,
    species: 'flowers',
  }));
  return {
    ...layout,
    ferns: [...kept('ferns', layout.ferns), ...more('ferns', 60)],
    moss: [...kept('moss', layout.moss), ...more('moss', 30)],
    mushrooms: [...kept('mushrooms', layout.mushrooms), ...more('mushrooms', 15)],
    flowerClumps: [...layout.flowerClumps, ...flowers],
  };
}

/** What grows beyond the usual `count` where the area has more of `plant` than usual. */
function sprout(
  rng: Rng,
  areas: ForestAreas,
  plant: AreaPlant,
  count: number,
  extentMm: number,
  free: (x: number, z: number) => boolean,
): { x: number; z: number; seed: number }[] {
  const extra = areas.thickest(plant) - 1;
  const out: { x: number; z: number; seed: number }[] = [];
  for (let k = 0; k < count * extra; k++) {
    const x = (rng.float() * 2 - 1) * extentMm;
    const z = (rng.float() * 2 - 1) * extentMm;
    const roll = rng.float();
    const seed = rng.int(0x7fffffff);
    if (roll * extra < areas.blueprint.plants[areas.at(x, z)][plant] - 1 && free(x, z)) {
      out.push({ x, z, seed });
    }
  }
  return out;
}
