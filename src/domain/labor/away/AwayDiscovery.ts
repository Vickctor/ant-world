import type { EventSink } from '../../core/DomainEvent';
import { mix32 } from '../../core/hash';
import type { ColonyProjects } from '../../projects/ColonyProjects';
import { searchMm } from '../../projects/upgradeEffects';
import type { AphidColonies } from '../../world/AphidColony';
import { isMaterialKind } from '../../world/FoodItem';
import type { MarkRegistry } from '../../world/MarkRegistry';
import type { SurfaceFood } from '../../world/SurfaceFood';
import type { DemandPlanner } from '../DemandPlanner';
import type { JobBoard } from '../JobBoard';

/** A garden plant's place, where scouts come upon its aphids. */
export interface PlantSpot {
  readonly x: number;
  readonly z: number;
}

/** How scouting goes while the colony is away (content/balance/away.ts `find`). */
export interface DiscoveryBalance {
  /** The mean search (ms × √scouts) it takes to come upon a thing near the nest. */
  readonly nearMs: number;
  /** Farther out it takes `nearMs × (1 + (d / farMm)^farPower)` (d: from the entrance, mm). */
  readonly farMm: number;
  readonly farPower: number;
  /** A gather mark draws the scouts' patrols (M1-08): things in one are found this much sooner. */
  readonly gatherBoost: number;
  /** How far from the entrance the idle gatherers look (mm, MS-04). */
  readonly nearMm: number;
  /**
   * Food in the 20 m forest (M7-02c2b): beyond `innerHalfMm` (the fine forest's half side) the
   * mean is `nearMs × (1 + (d / farMm)^farPower)` with these numbers instead; none without it.
   */
  readonly far?: FarFindBalance | null;
}

/** How the scouts come upon food in the 20 m forest while away (M7-02c2b). */
export interface FarFindBalance {
  readonly nearMs: number;
  readonly farMm: number;
  readonly farPower: number;
  readonly innerHalfMm: number;
}

/** Who looks: the scouts everywhere, the searching gatherers near the nest (MS-04) and in gather marks. */
export interface Searching {
  readonly scouts: number;
  readonly searchers: number;
}

/** What the scouts look through and post their news on. */
export interface DiscoveryWorld {
  /** Its upgrades: wider scouting sends the idle gatherers farther (M5-04). */
  readonly colony?: { readonly projects: ColonyProjects } | null;
  readonly food: SurfaceFood;
  readonly aphids: AphidColonies | null;
  readonly marks: MarkRegistry | null;
  readonly jobs: JobBoard;
  readonly events: EventSink;
}

/** Things followed at once; a garden holds far fewer pieces of food. */
const TRACKED = 64;
const UINT32 = 2 ** 32;
/** Keeps the plants' luck apart from the food's (ids from 0 too). */
const PLANT_SALT = 0x9e3779b9;

/**
 * Scouting while the colony is away (M2-05, ADR-0037). Walking scouts come upon food by chance
 * (Detrain et al. 2010); here every piece nobody fetches yet, and every plant whose aphids are
 * unknown, gathers the scouts' search (time × √scouts, more in a gather mark). Each needs its
 * own amount: the mean for its distance from the entrance, times its luck, an exponential draw
 * from its id (so the same piece is found as soon in every catch-up). Nothing is found in an
 * avoid mark, nor spoiled food. What is found in a step is there for the rest of
 * it (`shareLeft`); its finder brings a first bite home (the work's `firstLoad`), and then
 * calls the others if some is left (`announce`).
 *
 * The scouting time is the catch-up's own (not saved): it starts afresh with every catch-up.
 */
export class AwayDiscovery {
  readonly #balance: DiscoveryBalance;
  readonly #planner: DemandPlanner;
  readonly #plants: readonly PlantSpot[];
  readonly #entrance: PlantSpot;
  readonly #ids = new Float64Array(TRACKED);
  readonly #effort = new Float64Array(TRACKED);
  #tracked = 0;
  readonly #plantEffort: Float64Array;
  /** The food found in the last step, and when in it (0 … 1). */
  readonly #foundIds = new Float64Array(TRACKED);
  readonly #foundAt = new Float64Array(TRACKED);
  #found = 0;
  /** The step's search (ms × √ants) far from the nest and near it. */
  #far = 0;
  #near = 0;
  #nearMm = 0;
  /** When in the last step each plant's aphids were found; 0: known before it. */
  readonly #plantFoundAt: Float64Array;

  constructor(
    balance: DiscoveryBalance,
    planner: DemandPlanner,
    places: { readonly plants: readonly PlantSpot[]; readonly entrance: PlantSpot },
  ) {
    this.#balance = balance;
    this.#planner = planner;
    const plants = places.plants;
    this.#plants = plants;
    this.#entrance = places.entrance;
    this.#plantEffort = new Float64Array(plants.length);
    this.#plantFoundAt = new Float64Array(plants.length);
  }

  /** How many pieces of food the last step found, and which. */
  get foundCount(): number {
    return this.#found;
  }

  foundId(k: number): number {
    return this.#foundIds[k] ?? -1;
  }

  /** The share of the last step piece `id` was known for (1 when it was known before). */
  shareLeft(id: number): number {
    for (let k = 0; k < this.#found; k++) {
      if (this.#foundIds[k] === id) return 1 - (this.#foundAt[k] ?? 0);
    }
    return 1;
  }

  /** The share of the last step plant `plant`'s aphids were known for. */
  plantShareLeft(plant: number): number {
    return 1 - (this.#plantFoundAt[plant] ?? 0);
  }

  /** Starts afresh (a new catch-up). */
  reset(): void {
    this.#tracked = 0;
    this.#plantEffort.fill(0);
  }

  /**
   * `who` searched for `dtMs`: what they found (the aphids are told at once; the food when
   * the finders are home, `announce`).
   */
  search(world: DiscoveryWorld, { scouts, searchers }: Searching, dtMs: number): void {
    this.#forget(world.food);
    this.#found = 0;
    this.#plantFoundAt.fill(0);
    // Seeing farther, they search as much more ground in the same time (M5-04b).
    const sight = dtMs * (world.colony?.projects.skills.sight ?? 1);
    this.#far = sight * Math.sqrt(scouts);
    this.#near = sight * Math.sqrt(scouts + searchers);
    this.#nearMm = searchMm(world.colony?.projects, this.#balance.nearMm);
    if (!(this.#near > 0)) return;
    this.#searchFood(world);
    this.#searchAphids(world);
  }

  #searchFood(world: DiscoveryWorld): void {
    const { food, marks, jobs } = world;
    for (const item of food.items) {
      if (item.spoiled || item.eaten || jobs.find('haul', item.id)) continue;
      // A rare material is only fetched by a squad (M5-05a).
      if (isMaterialKind(item.kind)) continue;
      if (marks?.covers('avoid', item.x, item.z)) continue;
      const gained = this.#searched(item, marks);
      if (!(gained > 0)) continue;
      const effort = this.#gain(item.id, gained);
      const need = this.#need(item.x, item.z, mix32(item.id));
      if (effort < need) continue;
      if (this.#found >= TRACKED) break;
      this.#foundIds[this.#found] = item.id;
      this.#foundAt[this.#found] = this.#when(effort, gained, need);
      this.#found++;
    }
  }

  /**
   * The finders are home with their first bites (the work's `firstLoad`): where some of the
   * piece is left, they call the others (the job, `FoodFound`), as a walking scout does; a
   * piece taken whole in that bite is just eaten.
   */
  announce(world: DiscoveryWorld): void {
    const { food, jobs, events } = world;
    for (let k = 0; k < this.#found; k++) {
      const item = food.byId(this.#foundIds[k] ?? -1);
      if (!item || item.spoiled || item.eaten || jobs.find('haul', item.id)) continue;
      jobs.post('haul', item.id, this.#planner.slotsFor(item));
      events.emit({ type: 'FoodFound', id: item.id, kind: item.kind });
    }
  }

  #searchAphids(world: DiscoveryWorld): void {
    const { aphids, marks, jobs, events } = world;
    if (!aphids) return;
    for (let p = 0; p < this.#plants.length; p++) {
      const spot = this.#plants[p];
      const herd = aphids.byPlant(p);
      if (!spot || !herd || herd.known || marks?.covers('avoid', spot.x, spot.z)) continue;
      const gained = this.#searched(spot, marks);
      if (!(gained > 0)) continue;
      const effort = (this.#plantEffort[p] ?? 0) + gained;
      this.#plantEffort[p] = effort;
      const need = this.#need(spot.x, spot.z, mix32(p ^ PLANT_SALT));
      if (effort < need) continue;
      this.#plantFoundAt[p] = this.#when(effort, gained, need);
      herd.discover();
      if (!jobs.find('tendAphids', p)) jobs.post('tendAphids', p, this.#planner.tendSlotsFor(herd));
      events.emit({ type: 'AphidsFound', plant: p });
    }
  }

  /**
   * The search the place `at` got in this step: more near the nest and in a gather mark, where
   * the searching gatherers look too (as live, `Scouting`).
   */
  #searched(at: PlantSpot, marks: MarkRegistry | null): number {
    const d = Math.hypot(at.x - this.#entrance.x, at.z - this.#entrance.z);
    const marked = marks?.covers('gather', at.x, at.z) ?? false;
    const search = d <= this.#nearMm || marked ? this.#near : this.#far;
    return marked ? search * this.#balance.gatherBoost : search;
  }

  /**
   * The search a thing at (x, z) needs: the mean for its distance, times its luck. In the 20 m
   * forest the scouts walk the regions they know, so food there is found by its own, gentler
   * curve (M7-02c2b).
   */
  #need(x: number, z: number, hash: number): number {
    const far = this.#balance.far;
    const out = far && Math.max(Math.abs(x), Math.abs(z)) >= far.innerHalfMm;
    const b = out ? far : this.#balance;
    const d = Math.hypot(x - this.#entrance.x, z - this.#entrance.z);
    const mean = b.nearMs * (1 + (d / b.farMm) ** b.farPower);
    return mean * -Math.log((hash + 0.5) / UINT32);
  }

  /** When in the step the search reached `need`, 0 … 1. */
  #when(effort: number, gained: number, need: number): number {
    const before = effort - gained;
    return Math.max(0, Math.min(1, (need - before) / gained));
  }

  /** Adds scouting time to piece `id`; returns its total. */
  #gain(id: number, ms: number): number {
    for (let k = 0; k < this.#tracked; k++) {
      if (this.#ids[k] === id) {
        const effort = (this.#effort[k] ?? 0) + ms;
        this.#effort[k] = effort;
        return effort;
      }
    }
    if (this.#tracked >= TRACKED) return 0;
    this.#ids[this.#tracked] = id;
    this.#effort[this.#tracked] = ms;
    this.#tracked++;
    return ms;
  }

  /** Lets go of the pieces that left the garden. */
  #forget(food: SurfaceFood): void {
    let kept = 0;
    for (let k = 0; k < this.#tracked; k++) {
      const id = this.#ids[k] ?? -1;
      if (!food.byId(id)) continue;
      this.#ids[kept] = id;
      this.#effort[kept] = this.#effort[k] ?? 0;
      kept++;
    }
    this.#tracked = kept;
  }
}
