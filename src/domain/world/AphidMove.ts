import type { ColonyProjects } from '../projects/ColonyProjects';
import { atLevel } from '../projects/Upgrade';
import type { AphidColonies } from './AphidColony';

/**
 * The new aphid colony's numbers (M2-08b, ADR-0051/0052): how many aphids the ants carry to the
 * empty plant, and how many stay on the first one at least.
 */
export interface AphidMoveBalance {
  /** The garden's plants with aphids, one count per level of the upgrade (M10-05). */
  readonly colonies: readonly number[];
  /** One count per level of the upgrade (M5-04). */
  readonly moveAphids: readonly number[];
  readonly keepAphids: number;
}

/** The plant the aphids come from: the garden's first colony. */
export const APHID_SOURCE = 0;

/**
 * The aphids the ants carry to a new plant (M2-08c, ADR-0052), one at a time, once the colony
 * has made its aphid colony upgrade: live a tender walks one over (`AphidCarrying`), away the
 * tenders' trips between the plants do it (`AwayWork`); both put it down through `carry`. The
 * ants carry until the new colony holds `moveAphids`, as long as the first keeps `keepAphids`.
 * Nothing about it is saved: the counts on the plants say where it stands.
 */
export class AphidMove {
  readonly #balance: AphidMoveBalance;

  constructor(balance: AphidMoveBalance) {
    this.#balance = balance;
  }

  /** How many aphids the new colony is to hold, by the upgrade's level (M5-04). */
  #moving(projects: ColonyProjects | null): number {
    return atLevel(this.#balance.moveAphids, projects?.level('aphidColony') ?? 0, 0);
  }

  /** The plant the ants carry aphids to now, or −1. */
  target(aphids: AphidColonies | null, projects: ColonyProjects | null): number {
    if (!aphids || !projects?.done('aphidColony')) return -1;
    const plants = atLevel(this.#balance.colonies, projects?.level('aphidColony') ?? 0, 0);
    const moveAphids = this.#moving(projects);
    for (let plant = 0; plant < plants; plant++) {
      if (plant === APHID_SOURCE) continue;
      if ((aphids.byPlant(plant)?.count ?? 0) < moveAphids) return plant;
    }
    return -1;
  }

  /** How many more aphids the ants are to carry now (0 when none). */
  wanted(aphids: AphidColonies | null, projects: ColonyProjects | null): number {
    const target = this.target(aphids, projects);
    const source = aphids?.byPlant(APHID_SOURCE);
    if (target < 0 || !source) return 0;
    const { keepAphids } = this.#balance;
    const moveAphids = this.#moving(projects);
    const missing = Math.ceil(moveAphids - (aphids?.byPlant(target)?.count ?? 0));
    return Math.max(0, Math.min(missing, Math.floor(source.count - keepAphids)));
  }

  /**
   * An ant puts down one aphid from the first plant on the target plant; false when none is
   * wanted any more (another ant was quicker, or the first plant has too few).
   */
  carry(aphids: AphidColonies | null, projects: ColonyProjects | null): boolean {
    if (!aphids || this.wanted(aphids, projects) < 1) return false;
    const target = this.target(aphids, projects);
    const source = aphids.byPlant(APHID_SOURCE);
    if (!source) return false;
    source.give(1);
    const there = aphids.byPlant(target);
    if (there) there.add(1);
    else aphids.settle(target, 1, source.worldMs);
    aphids.touch();
    return true;
  }
}
