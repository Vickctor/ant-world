import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { Colony } from '../colony/Colony';
import type { StoreRoom } from '../colony/StoreRoom';
import type { Resource, Stores } from '../colony/Stores';
import { UNSKILLED } from '../projects/antSkills';
import { atLevel } from '../projects/Upgrade';
import type { Squads } from '../squad/Squads';
import type { Season } from '../time/Season';
import type { AphidBalance, AphidColonies, AphidColony } from '../world/AphidColony';
import { LEAST_EGG } from '../world/AphidColony';
import { type EggWay, eggWay } from '../world/AphidEggMove';
import { type FoodItem, type FoodKind, isMaterialKind } from '../world/FoodItem';
import type { CarryMode } from '../world/FoodSpawner';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { AphidPrey, EatChoice } from './AphidPrey';
import type { Job, JobBoard } from './JobBoard';
import type { PlantPlace } from './laborWorld';
import type { FoodNature } from './WorldOps';

/** What an ant carries and how many fit around a piece of food (content/balance/labor.ts). */
export interface HaulBalance {
  readonly carry: { readonly biteMg: number; readonly cropMg: number };
  /** Cutting off a bite, drinking a crop full (ms). */
  readonly work: { readonly biteMs: number; readonly drinkMs: number };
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
 * to dig next to a hollow: a place per voxel of that front, up to the limit. Food the store
 * chambers have no room for waits (M3-02c): its job stays on the board without places.
 */
export class DemandPlanner {
  readonly #natures: Readonly<Record<FoodKind, FoodNature>>;
  readonly #balance: HaulBalance;
  readonly #aphids: AphidBalance;
  readonly #plants: readonly PlantPlace[];
  readonly #midden: MiddenPlace | null;
  readonly #room: StoreRoom | null;
  readonly #prey: AphidPrey | null;
  #stores: Stores | null = null;
  #colony: Colony | null = null;
  #choice: EatChoice | null = null;
  #recruit = 1;
  /** Which way the aphids' eggs are carried now (M10-01). */
  #eggWay: EggWay | null = null;
  /** How much more a crop and a bite hold by the upgrades (M5-04: full crop, cutting). */
  #crop = 1;
  #bite = 1;
  /** The ants' own skills (M5-04b): how much water a crop brings, how little husk a bite. */
  #skills = UNSKILLED;

  constructor(
    natures: Readonly<Record<FoodKind, FoodNature>>,
    balance: HaulBalance,
    aphids: AphidBalance,
    plants: readonly PlantPlace[] = [],
    midden: MiddenPlace | null = null,
    room: StoreRoom | null = null,
    prey: AphidPrey | null = null,
  ) {
    this.#natures = natures;
    this.#balance = balance;
    this.#aphids = aphids;
    this.#plants = plants;
    this.#midden = midden;
    this.#room = room;
    this.#prey = prey;
  }

  /** The tenders' aphid eating (M5-02h); null where it is not played. */
  get prey(): AphidPrey | null {
    return this.#prey;
  }

  /**
   * Looks at the colony the work is for; live and away call it before their work. How many
   * ants a piece of food calls follows its upgrades (M2-08: the stronger recruitment raises the
   * limit), and its stores tell what still fits in the store chambers (M3-02c).
   */
  lookAt(colony: Colony, choice: EatChoice | null = null, season: Season | null = null): void {
    this.#eggWay = eggWay(season);
    this.#stores = colony.stores;
    this.#colony = colony;
    this.#choice = choice;
    const { projects } = colony;
    this.#skills = projects.skills;
    const { strongRecruit, fullCrop, cutting } = UPGRADE_BALANCE.upgrades;
    this.#recruit = atLevel(strongRecruit.haulBoost, projects.level('strongRecruit'), 1);
    this.#crop = 1 + atLevel(fullCrop.cropGain, projects.level('fullCrop'), 0);
    this.#bite = 1 + atLevel(cutting.biteGain, projects.level('cutting'), 0);
  }

  /**
   * `litterMg`: what lies in the nest to carry out, its waste and its dead (mg; M2-03).
   * `digFront`: the soil voxels the diggers can reach now at the first marked place (M3-01).
   * `squads`: the player's, which want more ants at their food (MS-05b).
   */
  update(
    jobs: JobBoard,
    food: SurfaceFood,
    aphids: AphidColonies | null,
    marks: MarkRegistry | null = null,
    litterMg = 0,
    digFront = 0,
    squads: Squads | null = null,
  ): void {
    const list = jobs.jobs;
    for (let j = list.length - 1; j >= 0; j--) {
      const job = list[j];
      if (!job || job.kind === 'build') continue;
      const slots =
        this.#nestSlots(job, litterMg, marks, digFront) ??
        this.#gardenSlots(job, food, aphids, marks, squads);
      if (slots === 0) jobs.cancel(job.id);
      else this.#offer(job, this.#waits(job, food, aphids) ? 0 : slots);
    }
    this.#post(jobs, litterMg, digFront, marks);
  }

  /** The builders' job (M8-02): posted while there is something to build and soil for it. */
  planBuilding(jobs: JobBoard, slots: number): void {
    const job = jobs.find('build', 0);
    if (job && slots === 0) jobs.cancel(job.id);
    else if (job) this.#offer(job, slots);
    else if (slots > 0) jobs.post('build', 0, slots);
  }

  #offer(job: Job, slots: number): void {
    if (slots !== job.slots) job.resize(slots);
  }

  /** Posts the nest's own jobs: cleaning it, and digging. */
  #post(jobs: JobBoard, litterMg: number, digFront: number, marks: MarkRegistry | null): void {
    if (litterMg >= this.#balance.clean.postAboveMg) {
      const slots = this.cleanSlotsFor(litterMg, marks);
      if (slots > 0 && !jobs.find('cleanNest', 0)) jobs.post('cleanNest', 0, slots);
    }
    const digSlots = this.digSlotsFor(digFront);
    if (digSlots > 0 && !jobs.find('dig', 0)) jobs.post('dig', 0, digSlots);
  }

  /** Whether the store chambers are full of what `job` brings home (M3-02c). */
  #waits(job: Job, food: SurfaceFood, aphids: AphidColonies | null): boolean {
    if (job.kind === 'tendAphids') {
      const herd = aphids?.byPlant(job.target);
      return this.#closed('sugar') && !(this.spareAphids(herd) >= 1) && !this.#eggsDue(herd);
    }
    const item = job.kind === 'haul' ? food.byId(job.target) : null;
    if (item && isMaterialKind(item.kind)) return !(this.treasuryRoomMg() > 0);
    return item !== null && this.#closed(mainOf(item));
  }

  /** Whether `herd` has eggs to be carried: that goes on with the sugar full. */
  #eggsDue(herd: AphidColony | null | undefined): boolean {
    const way = this.#eggWay;
    if (way === null || !herd) return false;
    return (way === 'in' ? herd.eggs : herd.stored) >= LEAST_EGG;
  }

  /** The rare materials (mg) the treasuries still have room for (M5-05a): 0 without one. */
  treasuryRoomMg(): number {
    const colony = this.#colony;
    if (!colony || !this.#room) return 0;
    return Math.max(0, this.#room.treasuryCapacity() - colony.treasury.totalMg);
  }

  /**
   * How many aphids the tenders may take from `herd` home as protein now (M5-02h): with them
   * to take, its tending stays open though the sugar is full.
   */
  spareAphids(herd: AphidColony | null | undefined): number {
    const colony = this.#colony;
    if (!this.#prey || !colony || !herd) return 0;
    return this.#prey.spare(colony, this.#choice, herd);
  }

  #closed(resource: Resource): boolean {
    return (this.#stores && this.#room?.closed(this.#stores, resource)) ?? false;
  }

  /** The mass of `item` (mg) whose food the store chambers still have room for (M3-02c). */
  freshRoomMg(item: FoodItem): number {
    if (isMaterialKind(item.kind)) return this.treasuryRoomMg() / this.#natures[item.kind].density;
    const main = mainOf(item);
    const amount =
      main === 'water' ? item.waterMg : main === 'sugar' ? item.sugarMg : item.proteinMg;
    const share = item.leftMg > 0 ? amount / item.leftMg : 1;
    return this.#roomFor(main) / (share * this.#natures[item.kind].density);
  }

  /** The honeydew (mg) whose sugar the store chambers still have room for (M3-02c). */
  honeydewRoomMg(): number {
    return this.#roomFor('sugar') / this.#natures.honeydew.density;
  }

  #roomFor(resource: Resource): number {
    if (!this.#stores || !this.#room) return Number.POSITIVE_INFINITY;
    return this.#room.roomFor(this.#stores, resource);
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
    squads: Squads | null,
  ): number {
    return job.kind === 'tendAphids'
      ? this.#tendSlots(job, aphids, marks)
      : this.#haulSlots(job, food, marks, squads);
  }

  /** Places at a plant's aphids now; 0: the job goes (unknown, or marked to be avoided). */
  #tendSlots(job: Job, aphids: AphidColonies | null, marks: MarkRegistry | null): number {
    const colony = aphids?.byPlant(job.target) ?? null;
    const plant = this.#plants[job.target];
    if (!colony?.known || (plant && marks?.covers('avoid', plant.x, plant.z))) return 0;
    return this.tendSlotsFor(colony);
  }

  /** Places on a piece of food's job now; 0: the job goes (spoiled, eaten, gone, avoided). */
  #haulSlots(
    job: Job,
    food: SurfaceFood,
    marks: MarkRegistry | null,
    squads: Squads | null,
  ): number {
    const item = food.byId(job.target);
    if (!item || item.spoiled || item.eaten || marks?.covers('avoid', item.x, item.z)) return 0;
    return this.slotsFor(item, squads?.wants(item.id) ?? false);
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
    return Math.max(
      1,
      Math.min(maxSlots, Math.ceil(litterMg / (loadMg * this.#skills.cleanLoad) - 1e-9)),
    );
  }

  /**
   * The inedible part (mg) of a bite of `kind` that brings `foodMg` of food home: the husk,
   * the shell, the crumbs that go to waste in the nest (M1-10). Liquid food leaves none.
   */
  wasteOf(kind: FoodKind, foodMg: number): number {
    const nature = this.#natures[kind];
    if (nature.carry !== 'bite' || !(nature.density > 0) || foodMg <= 0) return 0;
    return (this.#skills.husk * foodMg * (1 - Math.min(1, nature.density))) / nature.density;
  }

  /** Places at a plant's aphids: as many tenders as they want, up to the plant's limit. */
  tendSlotsFor(colony: AphidColony): number {
    return Math.max(1, Math.min(this.#balance.tend.maxSlots, colony.tendersWanted(this.#aphids)));
  }

  /**
   * Places on a piece of food's job: the ants that fit around it, the trips left in it. For a
   * squad (`rallied`, MS-05) as many as fit, however few the colony would send by itself.
   */
  slotsFor(item: FoodItem, rallied = false): number {
    const { reachMm, rimMmPerAnt, maxSlots } = this.#balance;
    const radius = this.radiusOf(item);
    const rim = Math.floor((2 * Math.PI * (radius + reachMm)) / rimMmPerAnt);
    const trips = Math.ceil(item.leftMg / this.tripMg(item.kind) - 1e-9);
    const most = rallied ? rim : Math.round(maxSlots * this.#recruit);
    return Math.max(1, Math.min(most, rim, trips));
  }

  /** The food (mg of sugar and protein) one trip brings home of `kind`. */
  tripMg(kind: FoodKind): number {
    const nature = this.#natures[kind];
    return this.freshLoadMg(kind) * nature.density;
  }

  /** The mass one ant takes of `kind` in one go: a bite, or a crop full. */
  freshLoadMg(kind: FoodKind): number {
    if (this.#natures[kind].carry === 'bite') return this.biteMg();
    const water = kind === 'water' || kind === 'puddle';
    return water ? this.cropMg() * this.#skills.waterLoad : this.cropMg();
  }

  /** What a crop holds (mg), with the full crop upgrade (M5-04). */
  cropMg(): number {
    return this.#balance.carry.cropMg * this.#crop;
  }

  /** What a bite weighs (mg), with the cutting upgrade (M5-04). */
  biteMg(): number {
    return this.#balance.carry.biteMg * this.#bite;
  }

  /** How long an ant takes over it at the food (ms): a crop full longer than a bite. */
  takeMs(kind: FoodKind): number {
    const { biteMs, drinkMs } = this.#balance.work;
    const { biteTime, drinkTime } = this.#skills;
    return this.carryOf(kind) === 'crop' ? drinkMs * drinkTime : biteMs * biteTime;
  }

  carryOf(kind: FoodKind): CarryMode {
    return this.#natures[kind].carry;
  }

  radiusOf(item: FoodItem): number {
    return this.#natures[item.kind].radiusMm * item.scale;
  }
}

/** What `item` mostly is: the food whose room decides whether it is brought home (M3-02c). */
export function mainOf(item: Pick<FoodItem, 'sugarMg' | 'proteinMg' | 'waterMg'>): Resource {
  if (item.waterMg > item.sugarMg && item.waterMg > item.proteinMg) return 'water';
  return item.sugarMg >= item.proteinMg ? 'sugar' : 'protein';
}
