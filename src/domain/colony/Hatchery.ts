import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { EventSink } from '../core/DomainEvent';
import type { BioMs } from '../core/units';
import { atLevel } from '../projects/Upgrade';
import { Ant } from './Ant';
import type { Colony } from './Colony';
import type { NameGenerator } from './NameGenerator';

/** Where a finished pupa becomes a worker (M2-01). */
export interface Hatchery {
  /**
   * Makes up to `count` new workers, hatched at `bornAt`; returns how many there was room
   * for. The rest wait as pupae. `soldier`: they were raised as soldiers (M8-01b).
   */
  hatch(colony: Colony, count: number, bornAt: BioMs, events: EventSink, soldier?: boolean): number;
}

/**
 * New workers with a name each (M2-01): the colony's next ids, a free name from the seeded
 * name stream, an `AntHatched` event each. The colony holds at most `capacity` ants, the room
 * its ants' arrays were made with (COLONY_LIMITS); the work takes them up on its next step.
 */
export class ColonyHatchery implements Hatchery {
  readonly #names: NameGenerator;
  readonly #capacity: number;

  constructor(names: NameGenerator, capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1)
      throw new RangeError(`Bad capacity ${capacity}`);
    this.#names = names;
    this.#capacity = capacity;
  }

  hatch(colony: Colony, count: number, bornAt: BioMs, events: EventSink, soldier = false): number {
    const { population } = colony;
    const room = Math.max(0, Math.min(count, this.#capacity - population.size));
    // As big as the larvae were fed lately (M2-08: the well-fed larvae upgrade).
    const gain = atLevel(
      UPGRADE_BALANCE.upgrades.larvaFeast.sizeGain,
      colony.projects.level('larvaFeast'),
      0,
    );
    const size = (1 + gain * colony.projects.richness) * (soldier ? SOLDIER_BALANCE.carryGain : 1);
    for (let n = 0; n < room; n++) {
      const ant = new Ant(population.takeId(), 'worker', bornAt, this.#names.worker(population), {
        size,
        soldier,
      });
      population.add(ant);
      events.emit({ type: 'AntHatched', antId: ant.id });
    }
    const workers = room > 0 ? colony.workers : 0;
    for (let n = 1; n <= room; n++) colony.record.hatch(workers - room + n);
    return room;
  }
}
