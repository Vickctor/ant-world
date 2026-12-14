import type { Waste } from '../colony/Waste';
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
  /** Carrying the nest's waste out (M1-10). */
  readonly clean: {
    /** The cleaning job is posted once this much waste lies in the nest (mg)… */
    readonly postAboveMg: number;
    /** …a cleaner carries this much at a time (mg)… */
    readonly loadMg: number;
    /** …and at most this many go at once. */
    readonly maxSlots: number;
  };
}

/** Where the midden lies on the garden (mm). */
export interface MiddenPlace {
  readonly x: number;
  readonly z: number;
}

/**
 * What work the colony needs (docs/ARCHITECTURE.md "Munka: élőben és távollétben"): once a
 * second it looks over the jobs. A job whose food spoiled, was eaten up or went is taken off;
 * the others get as many places as ants fit around the food, but no more than the trips it
 * still has in it. A plant's aphids get as many tenders as their number wants (M1-07). A
 * job inside one of the player's avoid marks is taken off too (M1-08). Jobs are posted when
 * a scout brings news home (`NpcBrain`). The nest's waste has one job of its own (M1-10): posted
 * once enough lies there, with places for as many cleaners as loads, and taken off when the
 * nest is clean or the midden is marked to be avoided.
 */
export class DemandPlanner {
  readonly #natures: Readonly<Record<FoodKind, FoodNature>>;
  readonly #balance: HaulBalance;
  readonly #aphids: AphidBalance;
  readonly #plants: readonly PlantPlace[];
  readonly #midden: MiddenPlace | null;

  constructor(
    natures: Readonly<Record<FoodKind, FoodNature>>,
    balance: HaulBalance,
    aphids: AphidBalance,
    plants: readonly PlantPlace[] = [],
    midden: MiddenPlace | null = null,
  ) {
    this.#natures = natures;
    this.#balance = balance;
    this.#aphids = aphids;
    this.#plants = plants;
    this.#midden = midden;
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  update(
    jobs: JobBoard,
    food: SurfaceFood,
    aphids: AphidColonies | null,
    marks: MarkRegistry | null = null,
    waste: Waste | null = null,
  ): void {
    const list = jobs.jobs;
    for (let j = list.length - 1; j >= 0; j--) {
      const job = list[j];
      if (!job) continue;
      if (job.kind === 'cleanNest') {
        const slots = this.cleanSlotsFor(waste, marks);
        if (slots === 0) jobs.cancel(job.id);
        else if (slots !== job.slots) job.resize(slots);
        continue;
      }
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
    if (waste && waste.nestMg >= this.#balance.clean.postAboveMg) {
      const slots = this.cleanSlotsFor(waste, marks);
      if (slots > 0 && !jobs.find('cleanNest', 0)) jobs.post('cleanNest', 0, slots);
    }
  }

  /**
   * Places on the cleaning job: one per load of the nest's waste, up to the limit; none when
   * the nest is clean, without a midden, or with the midden marked to be avoided.
   */
  cleanSlotsFor(waste: Waste | null, marks: MarkRegistry | null = null): number {
    const midden = this.#midden;
    if (!waste || !midden || waste.nestMg <= 0) return 0;
    if (marks?.covers('avoid', midden.x, midden.z)) return 0;
    const { loadMg, maxSlots } = this.#balance.clean;
    return Math.max(1, Math.min(maxSlots, Math.ceil(waste.nestMg / loadMg - 1e-9)));
  }

  /**
   * The inedible part (mg) of a bite of `kind` that brings `foodMg` of food home: the husk,
   * the shell, the crumbs that go to waste in the nest (M1-10). Liquid food leaves none.
   */
  wasteOf(kind: FoodKind, foodMg: number): number {
    const nature = this.#natures[kind];
    if (nature.carry !== 'bite' || !(nature.density > 0) || foodMg <= 0) return 0;
    return (foodMg * (1 - Math.min(1, nature.density))) / nature.density;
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
