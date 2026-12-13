import type { AphidBalance, AphidColonies, AphidColony } from '../world/AphidColony';
import type { FoodItem, FoodKind } from '../world/FoodItem';
import type { CarryMode } from '../world/FoodSpawner';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { JobBoard } from './JobBoard';
import type { PlantPlace } from './LaborAllocator';
import type { FoodNature } from './WorldOps';

/** What an ant carries and how many fit around a piece of food (content/balance/labor.ts). */
export interface HaulBalance {
  readonly carry: { readonly biteMg: number; readonly cropMg: number };
  readonly reachMm: number;
  readonly rimMmPerAnt: number;
  readonly maxSlots: number;
  readonly tend: { readonly maxSlots: number };
}

/**
 * What work the colony needs (docs/ARCHITECTURE.md "Munka: élőben és távollétben"): once a
 * second it looks over the jobs. A job whose food spoiled, was eaten up or went is taken off;
 * the others get as many places as ants fit around the food, but no more than the trips it
 * still has in it. A plant's aphids get as many tenders as their number wants (M1-07). A
 * job inside one of the player's avoid marks is taken off too (M1-08). Jobs are posted when
 * a scout brings news home (`NpcBrain`).
 */
export class DemandPlanner {
  readonly #natures: Readonly<Record<FoodKind, FoodNature>>;
  readonly #balance: HaulBalance;
  readonly #aphids: AphidBalance;
  readonly #plants: readonly PlantPlace[];

  constructor(
    natures: Readonly<Record<FoodKind, FoodNature>>,
    balance: HaulBalance,
    aphids: AphidBalance,
    plants: readonly PlantPlace[] = [],
  ) {
    this.#natures = natures;
    this.#balance = balance;
    this.#aphids = aphids;
    this.#plants = plants;
  }

  update(
    jobs: JobBoard,
    food: SurfaceFood,
    aphids: AphidColonies | null,
    marks: MarkRegistry | null = null,
  ): void {
    const list = jobs.jobs;
    for (let j = list.length - 1; j >= 0; j--) {
      const job = list[j];
      if (!job) continue;
      if (job.kind === 'tendAphids') {
        const colony = aphids?.byPlant(job.target) ?? null;
        const plant = this.#plants[job.target];
        if (!colony?.known || (plant && marks?.covers('avoid', plant.x, plant.z))) {
          jobs.cancel(job.id);
          continue;
        }
        const slots = this.tendSlotsFor(colony);
        if (slots !== job.slots) job.resize(slots);
        continue;
      }
      const item = food.byId(job.target);
      if (!item || item.spoiled || item.eaten || marks?.covers('avoid', item.x, item.z)) {
        jobs.cancel(job.id);
        continue;
      }
      const slots = this.slotsFor(item);
      if (slots !== job.slots) job.resize(slots);
    }
  }

  /** Places at a plant's aphids: as many tenders as they want, up to the plant's limit. */
  tendSlotsFor(colony: AphidColony): number {
    return Math.max(1, Math.min(this.#balance.tend.maxSlots, colony.tendersWanted(this.#aphids)));
  }

  /** Places on a piece of food's job: the ants that fit around it, the trips left in it. */
  slotsFor(item: FoodItem): number {
    const { reachMm, rimMmPerAnt, maxSlots } = this.#balance;
    const radius = this.radiusOf(item);
    const rim = Math.floor((2 * Math.PI * (radius + reachMm)) / rimMmPerAnt);
    const trips = Math.ceil(item.leftMg / this.tripMg(item.kind) - 1e-9);
    return Math.max(1, Math.min(maxSlots, rim, trips));
  }

  /** The food (mg of sugar and protein) one trip brings home of `kind`. */
  tripMg(kind: FoodKind): number {
    const nature = this.#natures[kind];
    return this.freshLoadMg(kind) * nature.density;
  }

  /** The mass one ant takes of `kind` in one go: a bite, or a crop full. */
  freshLoadMg(kind: FoodKind): number {
    const { biteMg, cropMg } = this.#balance.carry;
    return this.#natures[kind].carry === 'bite' ? biteMg : cropMg;
  }

  carryOf(kind: FoodKind): CarryMode {
    return this.#natures[kind].carry;
  }

  radiusOf(item: FoodItem): number {
    return this.#natures[item.kind].radiusMm * item.scale;
  }
}
