import type { Hashable, StateHasher } from '../core/StateHasher';
import type { Population } from './Population';
import { Queen } from './Queen';
import { Stores } from './Stores';
import { Waste } from './Waste';

/**
 * The player's colony (docs/ARCHITECTURE.md "Kolónia"): its queen, its ants, its food stores
 * and its waste. Brood and statistics join it in later steps (M2-01).
 */
export class Colony implements Hashable {
  readonly population: Population;
  /** The food in the nest (M1-04). */
  readonly stores: Stores;
  /** What is left of the food, in the nest and on the midden (M1-10). */
  readonly waste: Waste;

  constructor(
    population: Population,
    stores: Stores = new Stores({ sugar: 0, protein: 0, water: 0 }),
    waste: Waste = new Waste(),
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
  }

  /** Null once she is gone (and before a founding queen arrives, M4). */
  get queen(): Queen | null {
    for (const ant of this.population.agents) {
      if (ant instanceof Queen) return ant;
    }
    return null;
  }

  hashInto(hasher: StateHasher): void {
    hasher.add(this.population).add(this.stores).add(this.waste);
  }
}
