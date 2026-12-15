import type { Ant } from '../../colony/Ant';
import type { Colony } from '../../colony/Colony';

/**
 * The colony's workers in the order the allocator ranks them (M2-05, ADR-0037): the oldest
 * first, as the species' age curves send the oldest out and keep the youngest nursing
 * (`LaborAllocator`, ADR-0032); ties go to the lower id. The time-away labour hands the outside
 * works out from the front and nursing from the back, so the same ants do the same work as
 * they would have walking.
 *
 * Sorted in place every step; the order grows only when the colony does, so it allocates
 * nothing after that.
 */
export class AwayCrew {
  #order: Ant[] = [];
  #count = 0;

  /** How many workers the colony has now. */
  get count(): number {
    return this.#count;
  }

  /** The `rank`-th oldest worker (0: the oldest). */
  at(rank: number): Ant | undefined {
    return rank < this.#count ? this.#order[rank] : undefined;
  }

  /** The `rank`-th youngest worker (0: the youngest). */
  fromYoungest(rank: number): Ant | undefined {
    return rank < this.#count ? this.#order[this.#count - 1 - rank] : undefined;
  }

  /** Ranks the colony's workers as they are now. */
  rank(colony: Colony): void {
    const ants = colony.population.agents;
    const order = this.#order;
    let n = 0;
    for (const ant of ants) {
      if (ant.caste !== 'worker') continue;
      if (n < order.length) order[n] = ant;
      else order.push(ant);
      n++;
    }
    this.#count = n;
    // Insertion sort: the population is nearly in age order already (hatchlings join at its end).
    for (let i = 1; i < n; i++) {
      const ant = order[i];
      if (!ant) continue;
      let j = i - 1;
      while (j >= 0 && before(ant, order[j])) {
        order[j + 1] = order[j] as Ant;
        j--;
      }
      order[j + 1] = ant;
    }
  }
}

/** Whether `a` ranks before `b`: older, or as old with a lower id. */
function before(a: Ant, b: Ant | undefined): boolean {
  if (!b) return false;
  return a.bornAt < b.bornAt || (a.bornAt === b.bornAt && a.id < b.id);
}
