import type { Hashable, StateHasher } from '../core/StateHasher';
import { Brood } from './Brood';
import type { Population } from './Population';
import { Queen } from './Queen';
import { Stores } from './Stores';
import { Waste } from './Waste';

/**
 * The player's colony (docs/ARCHITECTURE.md "Kolónia"): its queen, its ants, its food stores,
 * its waste and its young (M2-01). Statistics join it later.
 */
export class Colony implements Hashable {
  readonly population: Population;
  /** The food in the nest (M1-04). */
  readonly stores: Stores;
  /** What is left of the food, in the nest and on the midden (M1-10). */
  readonly waste: Waste;
  /** The young: eggs, larvae and pupae, in cohorts (M2-01). */
  readonly brood: Brood;

  constructor(
    population: Population,
    stores: Stores = new Stores({ sugar: 0, protein: 0, water: 0 }),
    waste: Waste = new Waste(),
    brood: Brood = new Brood(),
  ) {
    let queens = 0;
    for (const ant of population.agents) {
      if (ant.caste === 'queen') {
        if (!(ant instanceof Queen)) {
          throw new TypeError(`Ant ${ant.id} is a queen without a Queen`);
        }
        queens++;
      }
    }
    if (queens > 1) throw new RangeError('A colony has one queen at most');
    this.population = population;
    this.stores = stores;
    this.waste = waste;
    this.brood = brood;
  }

  /** Null once she is gone (and before a founding queen arrives, M4). */
  get queen(): Queen | null {
    for (const ant of this.population.agents) {
      if (ant instanceof Queen) return ant;
    }
    return null;
  }

  hashInto(hasher: StateHasher): void {
    hasher.add(this.population).add(this.stores).add(this.waste).add(this.brood);
  }
}
