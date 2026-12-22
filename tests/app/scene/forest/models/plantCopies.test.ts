import { FOREST_MODELS } from '@app/scene/forest/models/ForestModels';
import { nearPlants } from '@app/scene/forest/models/NearPlantsView';
import { bearsIn, bushCopy, saplingCopy } from '@app/scene/forest/models/plantCopies';
import { FOOD_BALANCE } from '@content/balance/food';
import { FOREST } from '@content/blueprints/forest';
import { SEASONS } from '@domain/time/Season';
import {
  BUSH_SPECIES,
  type BushSpecies,
  FRUIT_OF,
  SAPLING_SPECIES,
} from '@domain/world/forestSpecies';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

const bush = (species: BushSpecies) => ({ x: 1, z: 2, radiusMm: 50, seed: 7, species });

describe('the forest’s bushes and young trees (M7-03b)', () => {
  it('gives each of the nine species a model of its own', () => {
    const ids = [
      ...BUSH_SPECIES.map((species) => bushCopy(bush(species), null).id),
      ...SAPLING_SPECIES.map(
        (species) => saplingCopy({ ...bush('hazel'), heightMm: 300, species }, null).id,
      ),
    ];
    expect(new Set(ids).size).toBe(9);
    for (const id of ids) expect(FOREST_MODELS).toContain(id);
  });

  it('sizes a plant by its place, about as tall as its species', () => {
    const [x, y, z] = bushCopy({ ...bush('sloe'), radiusMm: 25 }, null).scale;
    expect([x, z]).toEqual([0.5, 0.5]);
    expect(Math.abs(y - 0.5)).toBeLessThanOrEqual(0.05);
  });

  it('shows fruit only in a season in which it also falls, and never beyond the 2 m forest', () => {
    for (const species of [...BUSH_SPECIES, ...SAPLING_SPECIES]) {
      const bearing = SEASONS.filter((season) => bearsIn(species, season));
      if (species === 'pine') {
        expect(bearing).toEqual([]);
        continue;
      }
      expect(bearing.length).toBeGreaterThan(0);
      const falls = FOOD_BALANCE.fruit.seasons[FRUIT_OF[species]];
      for (const season of bearing) expect(falls[season]).toBeGreaterThan(0);
    }
    expect(bushCopy(bush('raspberry'), 'summer').bare).toBe(false);
    expect(bushCopy(bush('raspberry'), 'winter').bare).toBe(true);
    expect(bushCopy(bush('raspberry'), null).bare).toBe(true);
  });

  it('stands every bush and young tree of the forest where it stood', () => {
    const { forest } = new GardenGround(FOREST);
    if (!forest) throw new Error('no forest');
    const at = (things: readonly { x: number; z: number }[]) => things.map(({ x, z }) => [x, z]);
    expect(at(nearPlants(forest, 'summer'))).toEqual(at([...forest.saplings, ...forest.bushes]));
  });
});
