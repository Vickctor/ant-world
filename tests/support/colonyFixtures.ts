import { STARTING_COLONY } from '@content/balance/colony';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import type { Colony } from '@domain/colony/Colony';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { startingColony } from '@domain/colony/startingColony';
import { SeededRng } from '@domain/core/SeededRng';
import { bioMs } from '@domain/core/units';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';

/** The starting colony of the game, its queen in chamber `chamber`; `workers` to grow it. */
export function testColony(
  seed = 1,
  chamber = 1,
  workers: number = STARTING_COLONY.workers,
): Colony {
  const rng = new SeededRng(seed);
  return startingColony(
    { ...STARTING_COLONY, workers },
    chamber,
    bioMs(0),
    new NameGenerator(ANT_NAMES_HU, rng.fork('names')),
    rng.fork('colony'),
    new SpeciesProfile(LASIUS_NIGER),
  );
}
