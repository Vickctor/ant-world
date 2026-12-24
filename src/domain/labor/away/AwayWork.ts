import { UNPLACED } from '../../colony/Corpses';
import { mg } from '../../core/units';
import type { DepotStore } from '../../works/DepotStore';
import type { Depot } from '../../works/Earthworks';
import { APHID_SOURCE, type AphidMove } from '../../world/AphidMove';
import { addBarnSoil, BARN_PLANT } from '../../world/aphidBarn';
import { type FoodItem, type FoodLoad, isMaterialKind } from '../../world/FoodItem';
import { REGION_NEST } from '../../world/Region';
import type { DemandPlanner } from '../DemandPlanner';
import type { JobKind } from '../WorkKind';
import type { WorldOps } from '../WorldOps';
import type { AwayBuilding } from './AwayBuilding';
import type { AwayDigging } from './AwayDigging';
import type { AwayEggs } from './AwayEggs';
import type { AwayRoster } from './AwayRoster';
import type { AwayStep, Spot } from './AwayStep';
import type { AwayTrips } from './AwayTrips';

/** What the time-away work achieves (content/balance/away.ts). */
export interface WorkBalance {
  /**
   * What the walking ants bring against this model, by job (tools/calibrate.ts): the waits at
   * a crowded piece, the turns a full place makes them take, the trips that come home empty.
   */
  readonly efficiency: Readonly<Record<JobKind, number>>;
  /** Share of a tender's trip spent at the aphids (`AphidTending`: they are tended then). */
  readonly tendStandShare: number;
  /**
   * Share of the first plant's tenders' time that goes into carrying aphids to the new plant
   * while some are wanted (M2-08c, calibrated against the walking ants).
   */
  readonly carryAphidShare: number;
  /**
   * The share of a full crop (the planner's, with its upgrades) a tender goes home with, and a
   * cleaner's load (mg).
   */
  readonly cropFullShare: number;
  readonly cleanLoadMg: number;
  /** A round of tending, and how long a tender's trip goes on before it goes home anyway (ms). */
  readonly tendRoundMs: number;
  readonly tendMaxTripMs: number;
}

/** How much of the step the things found in it were known for (`AwayDiscovery`). */
export interface KnownShares {
  shareLeft(id: number): number;
  plantShareLeft(plant: number): number;
}

/** The deeds of a step's work: loads, milkings and cleanings done (fractions), pellets dug. */
export interface WorkDone {
  loads: number;
  milkings: number;
  cleanings: number;
  pellets: number;
}

/**
 * The spatial works while the colony is away (M2-05, ADR-0033, ADR-0037): workers × load ÷ trip
 * time, through the same `WorldOps` as the walking ants. A piece of food gives what its haulers
 * bring in the step, up to what is left of it; the aphids give the honeydew waiting for their
 * tenders; the cleaners carry the dead out first, then the waste.
 */
export class AwayWork {
  readonly done: WorkDone = { loads: 0, milkings: 0, cleanings: 0, pellets: 0 };
  readonly #ops: WorldOps;
  readonly #planner: DemandPlanner;
  readonly #trips: AwayTrips;
  readonly #balance: WorkBalance;
  readonly #plants: readonly Spot[];
  readonly #midden: Spot | null;
  readonly #aphidMove: AphidMove;
  readonly #eggs: AwayEggs | null;
  readonly #digging: AwayDigging | null;
  readonly #building: AwayBuilding | null;
  readonly #depots: DepotStore | null;
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };
  /** Ants standing at each plant's aphids (for the aphids' own system, `AphidTending`). */
  readonly tenders: Float64Array;
  /** A cleaner's capacity left over for the next step (less than a body). */
  #cleanOwed = 0;
  /**
   * The share of an aphid the tenders have carried towards the new plant (M2-08c); kept from one
   * absence to the next, so short absences add up as one long one does.
   */
  #aphidOwed = 0;

  constructor(parts: {
    readonly ops: WorldOps;
    readonly planner: DemandPlanner;
    readonly trips: AwayTrips;
    readonly balance: WorkBalance;
    readonly plants: readonly Spot[];
    readonly midden: Spot | null;
    readonly aphidMove: AphidMove;
    /** The aphids' eggs carried (M10-01); null without them (tests). */
    readonly eggs?: AwayEggs | null;
    /** The nest's digging (M3-03); null where nobody digs (the measurement scene, tests). */
    readonly digging?: AwayDigging | null;
    /** The earthworks in the garden (M8-02); null where nobody builds. */
    readonly building?: AwayBuilding | null;
    /** The depots in the garden (M8-03). */
    readonly depots?: DepotStore | null;
  }) {
    this.#ops = parts.ops;
    this.#planner = parts.planner;
    this.#trips = parts.trips;
    this.#balance = parts.balance;
    this.#plants = parts.plants;
    this.#midden = parts.midden;
    this.#aphidMove = parts.aphidMove;
    this.#eggs = parts.eggs ?? null;
    this.#digging = parts.digging ?? null;
    this.#building = parts.building ?? null;
    this.#depots = parts.depots ?? null;
    this.tenders = new Float64Array(parts.plants.length);
  }

  /** A new step: nothing done yet (its first bites come before its work). */
  begin(): void {
    const done = this.done;
    done.loads = 0;
    done.milkings = 0;
    done.cleanings = 0;
    done.pellets = 0;
  }

  /** Starts afresh (a new catch-up). */
  reset(): void {
    this.tenders.fill(0);
    this.#cleanOwed = 0;
    this.#digging?.reset();
    this.#building?.reset();
  }

  /**
   * The scout that found piece `id` brings a first bite home, as the walking scouts do before
   * they tell of it.
   */
  firstLoad(step: AwayStep, id: number): void {
    const item = step.food.byId(id);
    if (!item || item.spoiled || item.eaten) return;
    this.#bring(step, id, this.#planner.freshLoadMg(item.kind));
  }

  /** Does the step's work on every job the roster put workers on. */
  work(step: AwayStep, roster: AwayRoster, known: KnownShares): void {
    this.tenders.fill(0);
    const jobs = step.jobs.jobs;
    let spare = 0;
    for (let j = 0; j < jobs.length; j++) {
      const job = jobs[j];
      const busy = roster.onJob(j);
      if (!job || !(busy > 0)) continue;
      if (job.kind === 'haul') spare += this.#haul(step, roster, job.target, busy, known);
      else if (job.kind === 'tendAphids') {
        this.#tend(step, roster, job.target, busy * known.plantShareLeft(job.target));
      } else if (job.kind === 'cleanNest') this.#clean(step, roster, busy);
      else this.#soil(step, job.kind, busy);
    }
    if (roster.counts.of('cleanNest') <= 0) this.#cleanOwed = 0;
    if (spare > 0) this.#topUp(step, roster, spare, known);
  }

  /** The diggers in the nest (M3-03), or building in the garden (M8-02). */
  #soil(step: AwayStep, kind: JobKind, busy: number): void {
    if (kind === 'build') this.#building?.build(step, busy);
    else this.done.pellets += this.#digging?.dig(step, busy) ?? 0;
  }

  /** The haulers whose food ran out early go on to the next food for the rest of the step. */
  #topUp(step: AwayStep, roster: AwayRoster, spare: number, known: KnownShares): void {
    roster.topUp(step, spare);
    const jobs = step.jobs.jobs;
    for (let j = 0; j < jobs.length; j++) {
      const job = jobs[j];
      const extra = roster.extraOn(j);
      if (job && extra > 0) this.#haul(step, roster, job.target, extra, known);
    }
  }

  /**
   * `busy` haulers on piece `id` for the step (the part of it the piece was known): what they
   * bring in, up to what is left. Returns the haulers' time left over (as workers for the
   * whole step) when the piece ran out.
   */
  #haul(step: AwayStep, roster: AwayRoster, id: number, busy: number, known: KnownShares): number {
    const item = step.food.byId(id);
    if (!item || item.spoiled || item.eaten || !(busy > 0)) return 0;
    const planner = this.#planner;
    const kind = item.kind;
    const depot = this.#depots?.taking(item) ?? null;
    const tripMs = roster.haulMs(item, step);
    const working = busy * known.shareLeft(id);
    // Bigger workers carry more (M2-08), as each live ant carries by its size.
    const trips =
      (working * step.dtMs * this.#balance.efficiency.haul * step.colony.workerSize) / tripMs;
    const wanted = trips * planner.tripMg(kind);
    const freshMg = trips * planner.freshLoadMg(kind);
    if (depot) return this.#putBy(step, item, depot, freshMg) ? 0 : working;
    const taken = this.#bring(step, id, freshMg);
    roster.tread(item, step, taken / planner.tripMg(kind));
    return wanted > 0 && taken < wanted ? working * (1 - taken / wanted) : 0;
  }

  /** `freshMg` of `item` into `depot` (M8-03), whose own job brings it home; false: nothing. */
  #putBy(step: AwayStep, item: FoodItem, depot: Depot, freshMg: number): boolean {
    const load = this.#load;
    const taken = this.#ops.takeFood(item.id, freshMg, load, step.events);
    if (!(taken > 0)) return false;
    this.#depots?.bring(depot, load);
    this.done.loads += taken / this.#planner.tripMg(item.kind);
    return true;
  }

  /**
   * `freshMg` taken from piece `id` and put in the stores, its husk in the nest's waste;
   * returns what was taken.
   */
  #bring(step: AwayStep, id: number, freshMg: number): number {
    const item = step.food.byId(id);
    if (!item) return 0;
    const planner = this.#planner;
    const kind = item.kind;
    const load = this.#load;
    // No more than the store chambers have room for (M3-02c).
    const fits = Math.min(freshMg, planner.freshRoomMg(item));
    const taken = this.#ops.takeFood(id, fits, load, step.events);
    if (!(taken > 0)) return 0;
    const ops = this.#ops;
    ops.depositToStore('sugar', mg(load.sugarMg));
    ops.depositToStore('protein', mg(load.proteinMg));
    ops.depositToStore('water', mg(load.waterMg));
    // A squad's rare material goes into the treasury (M5-05a).
    if (isMaterialKind(kind)) ops.depositMaterial(kind, mg(load.materialMg));
    else ops.depositWaste(mg(planner.wasteOf(kind, taken)));
    this.done.loads += taken / planner.tripMg(kind);
    return taken;
  }

  /** `busy` tenders at plant `plant`'s aphids: the honeydew waiting for them, as far as they carry. */
  #tend(step: AwayStep, roster: AwayRoster, plant: number, all: number): void {
    const spot = this.#plants[plant];
    if (!spot || !(all > 0)) return;
    const b = this.#balance;
    this.tenders[plant] = all * b.tendStandShare;
    if (plant === APHID_SOURCE) this.#carryAphids(step, all);
    const tripMs = this.#trips.tendMs(roster.reach(spot, step), step.outdoorPace);
    this.#eggs?.carry(step, plant, all, tripMs);
    // The trips that bring an aphid home go first (M5-02h); the rest of their time they milk.
    const busy = all * (1 - this.#eat(step, roster, plant, all, tripMs));
    if (!(busy > 0)) return;
    const full = this.#planner.cropMg() * b.cropFullShare;
    const want = (busy * step.dtMs * b.efficiency.tendAphids * full) / tripMs;
    const fits = Math.min(want, this.#planner.honeydewRoomMg());
    const got = this.#ops.milkAphids(plant, fits, this.#load);
    if (!(got > 0)) return;
    this.#ops.depositToStore('sugar', mg(got));
    // A tender stays by the aphids until its crop is full, or its trip (from setting out) has
    // gone on too long: where the aphids give little, its trips are long and bring little each.
    const fullSugar = this.#planner.tripMg('honeydew') * b.cropFullShare;
    const perMs = got / (busy * step.dtMs);
    const roundMs = b.tendRoundMs * step.colony.projects.skills.roundTime;
    const there = this.#trips.holdMs - roundMs;
    const outMs = Math.min(b.tendMaxTripMs, there + Math.max(roundMs, fullSugar / perMs));
    const trips = (busy * step.dtMs) / (outMs + tripMs - this.#trips.holdMs);
    this.done.milkings += trips;
    roster.tread(spot, step, trips);
    // Each trip out takes a pellet along for the barn (M3-02b).
    if (plant === BARN_PLANT) addBarnSoil(step.colony.projects, trips, step.events);
  }

  /**
   * While the colony eats aphids (M5-02h, ADR-0102), `busy` tenders at `plant` take its surplus
   * home, an aphid a trip, as the walking ones do; returns the share of their time it took.
   */
  #eat(step: AwayStep, roster: AwayRoster, plant: number, busy: number, tripMs: number): number {
    const planner = this.#planner;
    const prey = planner.prey;
    const herd = step.aphids?.byPlant(plant) ?? null;
    const spare = planner.spareAphids(herd);
    const spot = this.#plants[plant];
    if (!prey || !herd || !spot || !(spare > 0)) return 0;
    const trips = (busy * step.dtMs * this.#balance.efficiency.tendAphids) / tripMs;
    const eaten = Math.min(trips, spare);
    if (!(eaten > 0)) return 0;
    herd.give(eaten);
    step.aphids?.touch();
    this.#ops.depositToStore('protein', mg(eaten * prey.proteinMg));
    this.#ops.depositWaste(mg(eaten * prey.wasteMg));
    this.done.loads += eaten;
    roster.tread(spot, step, eaten);
    return eaten / trips;
  }

  /**
   * The new aphid colony (M2-08c, ADR-0052): while aphids are wanted on the new plant, the first
   * plant's tenders walk them over one at a time, a trip between the plants each, as the
   * walking tenders do; what is less than a whole aphid waits for the next step.
   */
  #carryAphids(step: AwayStep, busy: number): void {
    const move = this.#aphidMove;
    const projects = step.colony.projects;
    const target = move.target(step.aphids, projects);
    const from = this.#plants[APHID_SOURCE];
    const to = this.#plants[target];
    if (!from || !to || move.wanted(step.aphids, projects) < 1) {
      this.#aphidOwed = 0;
      return;
    }
    const b = this.#balance;
    const tripMs = this.#trips.tendMs(Math.hypot(to.x - from.x, to.z - from.z), step.outdoorPace);
    this.#aphidOwed += (busy * step.dtMs * b.carryAphidShare) / tripMs;
    while (this.#aphidOwed >= 1 && move.carry(step.aphids, projects)) this.#aphidOwed -= 1;
    if (move.wanted(step.aphids, projects) < 1) this.#aphidOwed = 0;
  }

  /** `busy` cleaners: the bodies in the nest go out first, then its waste, to the midden. */
  #clean(step: AwayStep, roster: AwayRoster, busy: number): void {
    const midden = this.#midden;
    if (!midden) return;
    const b = this.#balance;
    const loadMg = b.cleanLoadMg * step.colony.projects.skills.cleanLoad;
    const tripMs = this.#trips.cleanMs(roster.reach(midden, step), step.outdoorPace);
    let budget = this.#cleanOwed + (busy * step.dtMs * b.efficiency.cleanNest * loadMg) / tripMs;
    let carried = 0;
    const corpses = step.colony.corpses;
    for (let k = 0; k < corpses.items.length; ) {
      const body = corpses.items[k];
      if (!body || (body.region !== REGION_NEST && body.region !== UNPLACED)) {
        k++;
        continue;
      }
      if (body.massMg > budget) break;
      const mass = this.#ops.takeCorpse(body.id);
      this.#ops.dumpWaste(mg(mass));
      budget -= mass;
      carried += mass;
    }
    const waste = this.#ops.takeWaste(mg(Math.max(0, budget)));
    this.#ops.dumpWaste(mg(waste));
    budget -= waste;
    carried += waste;
    // Capacity a body was too heavy for waits for the next step, while there is more to carry.
    this.#cleanOwed = step.colony.litterMg > 0 ? Math.min(budget, loadMg) : 0;
    this.done.cleanings += carried / loadMg;
  }
}
