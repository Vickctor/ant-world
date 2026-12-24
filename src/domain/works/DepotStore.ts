import { MS_PER_HOUR } from '../core/units';
import type { JobBoard } from '../labor/JobBoard';
import { FoodItem, type FoodLoad, isMaterialKind } from '../world/FoodItem';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { Depot, Earthworks } from './Earthworks';

export interface DepotStoreParts {
  readonly works: Earthworks;
  readonly food: SurfaceFood;
  readonly jobs: JobBoard;
  /** The garden's time. */
  readonly clock: { readonly worldMs: number };
  /** Places for haulers at `item` (`DemandPlanner.slotsFor`). */
  readonly slotsFor: (item: FoodItem) => number;
}

/** The food lying in depot `slot`: ids below any time slot's (ADR-0023). */
export const depotFoodId = (slot: number): number => slot;

/**
 * The food in the depots (M8-03, ADR-0147): a piece of food like any other lying there, so the
 * haulers fetch it home, it spoils, and its card opens. Live and away put food in through it.
 */
export class DepotStore {
  readonly #parts: DepotStoreParts;

  constructor(parts: DepotStoreParts) {
    this.#parts = parts;
  }

  /** The depot a load from `item` goes to, or null: straight home. */
  taking(item: FoodItem): Depot | null {
    if (item.kind === 'depot' || isMaterialKind(item.kind)) return null;
    // A drop of water is drunk where it is wanted: at home.
    if (item.waterMg > item.sugarMg + item.proteinMg) return null;
    const { works, food } = this.#parts;
    const depot = works.depotFor(item);
    if (!depot) return null;
    const stock = food.byId(depotFoodId(depot.slot));
    if (!stock) return depot;
    return stock.spoiled || stock.leftMg >= works.rules.depots.capacityMg ? null : depot;
  }

  /** The standing depot at (x, z), where a hauler has come with its load; null: gone, or spoiled. */
  at(x: number, z: number): Depot | null {
    const { works, food } = this.#parts;
    for (const depot of works.depots) {
      const { ring } = depot;
      if (ring.done && Math.hypot(ring.x - x, ring.z - z) <= 2 * works.rules.depots.ringMm) {
        return food.byId(depotFoodId(depot.slot))?.spoiled ? null : depot;
      }
    }
    return null;
  }

  /** Puts `load` down in `depot`; the haulers have a job there from then on. */
  bring({ slot, ring }: Depot, load: FoodLoad): void {
    const { works, food, jobs, clock, slotsFor } = this.#parts;
    const { freshHours, lastsHours } = works.rules.depots;
    const id = depotFoodId(slot);
    const freshUntil = clock.worldMs + freshHours * MS_PER_HOUR;
    const goneAt = clock.worldMs + lastsHours * MS_PER_HOUR;
    let stock = food.byId(id);
    if (!stock) {
      stock = new FoodItem({
        ...{ id, kind: 'depot', scale: 1, x: ring.x, z: ring.z, yaw: 0 },
        ...{ appearedAt: clock.worldMs, freshUntil, goneAt, spoiled: false },
        ...{ sugarMg: 0, proteinMg: 0, waterMg: 0, takenMg: 0 },
      });
      food.add(stock);
    }
    stock.put(load, freshUntil, goneAt);
    food.touch();
    if (!jobs.find('haul', id)) jobs.post('haul', id, slotsFor(stock));
  }
}
