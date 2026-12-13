import { STARTING_COLONY } from '@content/balance/colony';
import { ANT_NAMES_HU } from '@content/names/antNames';
import type { Colony } from '@domain/colony/Colony';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { startingColony } from '@domain/colony/startingColony';
import { SeededRng } from '@domain/core/SeededRng';
import { bioMs } from '@domain/core/units';

/** The starting colony of the game, its queen in chamber `chamber`. */
export function testColony(seed = 1, chamber = 1): Colony {
  const rng = new SeededRng(seed);
  return startingColony(
    STARTING_COLONY,
    chamber,
    bioMs(0),
    new NameGenerator(ANT_NAMES_HU, rng.fork('names')),
    rng.fork('colony'),
  );
}
