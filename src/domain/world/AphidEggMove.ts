import type { EventSink } from '../core/DomainEvent';
import type { ColonyProjects } from '../projects/ColonyProjects';
import type { Season } from '../time/Season';
import { type AphidColonies, type AphidColony, LEAST_EGG } from './AphidColony';
import { springHatchFactor } from './aphidUpgrades';

/** Which way the tenders carry eggs: into the nest for the winter, or out again. */
export type EggWay = 'in' | 'out';

/** The way of each season: in while they are laid and through the winter, out after it. */
export function eggWay(season: Season | null): EggWay | null {
  if (season === null) return null;
  return season === 'autumn' || season === 'winter' ? 'in' : 'out';
}

/**
 * The aphids' eggs in the nest (M10-01): in the autumn the tenders carry them from the plant
 * into a chamber, one a trip, and from the spring on back to the plant, where the nymphs hatch;
 * more of them live than of those left out. Live (`EggCarrying`) and away (`AwayEggs`) both
 * move them through here. Nothing about it is saved: the counts on the colony say where it
 * stands.
 */
export class AphidEggMove {
  readonly #nestShare: number;

  /** `nestShare`: the share of the eggs kept in the nest that hatch. */
  constructor(nestShare: number) {
    if (!(nestShare > 0 && nestShare <= 1)) throw new RangeError(`Bad hatch share ${nestShare}`);
    this.#nestShare = nestShare;
  }

  /** How many trips are wanted for `herd`'s eggs going `way` (0 when none). */
  wanted(herd: AphidColony | null, way: EggWay | null): number {
    if (!herd || way === null) return 0;
    const eggs = way === 'in' ? herd.eggs : herd.stored;
    return eggs < LEAST_EGG ? 0 : Math.max(1, Math.round(eggs));
  }

  /**
   * An ant puts down one egg of plant `plant`'s at the end of its way `way`; false when there
   * is none to move any more.
   */
  carry(
    aphids: AphidColonies | null,
    plant: number,
    way: EggWay,
    projects: ColonyProjects | null,
    events: EventSink,
  ): boolean {
    const herd = aphids?.byPlant(plant) ?? null;
    if (!aphids || !herd || this.wanted(herd, way) < 1) return false;
    if (way === 'in') {
      const first = herd.stored === 0;
      herd.storeEgg();
      if (first) events.emit({ type: 'AphidEggsStored', plant });
    } else {
      // Tended through the winter, more of them hatch (M5-04).
      herd.bringOut(Math.min(1, this.#nestShare * springHatchFactor(projects)));
      if (this.wanted(herd, way) < 1) {
        events.emit({ type: 'AphidsHatched', plant, count: Math.round(herd.count) });
      }
    }
    aphids.touch();
    return true;
  }
}
