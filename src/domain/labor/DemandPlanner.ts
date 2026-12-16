import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { Colony } from '../colony/Colony';
import type { AphidBalance, AphidColonies, AphidColony } from '../world/AphidColony';
import type { FoodItem, FoodKind } from '../world/FoodItem';
import type { CarryMode } from '../world/FoodSpawner';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { Job, JobBoard } from './JobBoard';
import type { PlantPlace } from './laborWorld';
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
  /** Digging the player's marks (M3-01): at most this many dig at once. */
  readonly dig: { readonly maxSlots: number };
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
 * nest is clean or the midden is marked to be avoided. The nest's dead count with its waste
 * (M2-03). Digging has one job too (M3-01), while the first of the player's marks has soil
 * to dig next to a hollow: a place per voxel of that front, up to the limit.
 */
export class DemandPlanner {
  readonly #natures: Readonly<Record<FoodKind, FoodNature>>;
  readonly #balance: HaulBalance;
  readonly #aphids: AphidBalance;
  readonly #plants: readonly PlantPlace[];
  readonly #midden: MiddenPlace | null;
  #recruit = 1;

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

  /**
   * How many ants a piece of food calls, from the colony's upgrades (M2-08): the stronger
   * recruitment raises the limit. Live and away set it before their work.
   */
  recruitFor(colony: Colony): void {
    this.#recruit = colony.projects.done('strongRecruit')
      ? UPGRADE_BALANCE.upgrades.strongRecruit.haulBoost
      : 1;
  }

  /**
   * `litterMg`: what lies in the nest to carry out, its waste and its dead (mg; M2-03).
   * `digFront`: the soil voxels the diggers can reach now at the first marked place (M3-01).
   */
  update(
    jobs: JobBoard,
    food: SurfaceFood,
    aphids: AphidColonies | null,
    marks: MarkRegistry | null = null,
    litterMg = 0,
    digFront = 0,
  ): void {
    const list = jobs.jobs;
    for (let j = list.length - 1; j >= 0; j--) {
      const job = list[j];
      if (!job) continue;
      const slots =
        this.#nestSlots(job, litterMg, marks, digFront) ??
        this.#gardenSlots(job, food, aphids, marks);
      if (slots === 0) jobs.cancel(job.id);
      else if (slots !== job.slots) job.resize(slots);
    }
    if (litterMg >= this.#balance.clean.postAboveMg) {
      const slots = this.cleanSlotsFor(litterMg, marks);
      if (slots > 0 && !jobs.find('cleanNest', 0)) jobs.post('cleanNest', 0, slots);
    }
    const digSlots = this.digSlotsFor(digFront);
    if (digSlots > 0 && !jobs.find('dig', 0)) jobs.post('dig', 0, digSlots);
  }

  /** Places on the digging job: one per voxel of the front, up to the limit (M3-01). */
  digSlotsFor(digFront: number): number {
    return Math.min(this.#balance.dig.maxSlots, Math.max(0, Math.floor(digFront)));
  }

  /** Places on a job in the nest: cleaning it, or digging (M3-01); null for a garden job. */
  #nestSlots(
    job: Job,
    litterMg: number,
    marks: MarkRegistry | null,
    digFront: number,
  ): number | null {
    if (job.kind === 'cleanNest') return this.cleanSlotsFor(litterMg, marks);
    return job.kind === 'dig' ? this.digSlotsFor(digFront) : null;
  }

  /** Places on a garden job: at a plant's aphids, or round a piece of food. */
  #gardenSlots(
    job: Job,
    food: SurfaceFood,
    aphids: AphidColonies | null,
    marks: MarkRegistry | null,
  ): number {
    return job.kind === 'tendAphids'
      ? this.#tendSlots(job, aphids, marks)
      : this.#haulSlots(job, food, marks);
  }

  /** Places at a plant's aphids now; 0: the job goes (unknown, or marked to be avoided). */
  #tendSlots(job: Job, aphids: AphidColonies | null, marks: MarkRegistry | null): number {
    const colony = aphids?.byPlant(job.target) ?? null;
    const plant = this.#plants[job.target];
    if (!colony?.known || (plant && marks?.covers('avoid', plant.x, plant.z))) return 0;
    return this.tendSlotsFor(colony);
  }

  /** Places on a piece of food's job now; 0: the job goes (spoiled, eaten, gone, avoided). */
  #haulSlots(job: Job, food: SurfaceFood, marks: MarkRegistry | null): number {
    const item = food.byId(job.target);
    if (!item || item.spoiled || item.eaten || marks?.covers('avoid', item.x, item.z)) return 0;
    return this.slotsFor(item);
  }

  /**
   * Places on the cleaning job: one per load of what lies in the nest, up to the limit; none
   * when the nest is clean, without a midden, or with the midden marked to be avoided.
   */
  cleanSlotsFor(litterMg: number, marks: MarkRegistry | null = null): number {
    const midden = this.#midden;
    if (!midden || !(litterMg > 0)) return 0;
    if (marks?.covers('avoid', midden.x, midden.z)) return 0;
    const { loadMg, maxSlots } = this.#balance.clean;
    return Math.max(1, Math.min(maxSlots, Math.ceil(litterMg / loadMg - 1e-9)));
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
    return Math.max(1, Math.min(Math.round(maxSlots * this.#recruit), rim, trips));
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
