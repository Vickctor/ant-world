import { BROOD_STAGES } from '../../colony/Brood';
import type { Colony } from '../../colony/Colony';
import type { Rng } from '../../core/Rng';
import { mg } from '../../core/units';
import { REGION_NEST, REGION_SURFACE, type RegionId } from '../../world/Region';
import type { SurfaceFood } from '../../world/SurfaceFood';
import type { AgentLabor } from '../AgentLabor';
import {
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  CARRY_WASTE,
  CARRY_WATER,
  carriedFood,
  TASK_CLEAN,
} from '../AntAgents';
import type { DigSite } from '../brain/Digging';
import { type LaborPlaces, queenFloor, type SurfaceCells } from '../brain/LaborPlaces';
import type { ColonyLabor } from '../ColonyLabor';
import { depositRest } from '../carriedRest';
import type { Job } from '../JobBoard';
import type { NpcBrain } from '../NpcBrain';
import type { WorldOps } from '../WorldOps';
import type { AwayCrew } from './AwayCrew';
import type { AwayRoster } from './AwayRoster';
import type { Spot } from './AwayStep';

export interface ReseaterParts {
  readonly labor: ColonyLabor;
  /** The walking ants' work: it matches the slots to the colony's ants. */
  readonly live: Pick<AgentLabor, 'settle'>;
  readonly brain: NpcBrain;
  readonly ops: WorldOps;
  readonly places: LaborPlaces;
  readonly surface: SurfaceCells;
  readonly entrance: Spot;
  /** The game's `npc` stream: where on its way each ant stands. */
  readonly rng: Rng;
  /** Where the diggers dig (M3-03); null where nobody digs. */
  readonly dig?: DigSite | null;
}

/** The ants per work after a catch-up: the time-away labour's last step. */
export interface ReseatPlan {
  readonly crew: AwayCrew;
  readonly roster: AwayRoster;
}

/**
 * After a catch-up (M2-05, ADR-0037; the owner's choice of 2026-12-15): the walking ants are
 * put where their work had them. The slots follow the colony first, as live (the gone ones
 * freed, a body not yet carried out laid where its ant last stood; the hatched ones given
 * slots); what the ants still carried is handed over. Then the oldest go where the time-away labour last
 * sent them: the haulers somewhere on the way to their food, the tenders by their plant, the
 * cleaners on the way to the midden, the scouts at a waypoint; the youngest nurse by the
 * young, the rest rest in the chambers, the queen in hers. Each one decides afresh on its
 * next step, and the allocator sends it on.
 */
export class AgentReseater {
  readonly #parts: ReseaterParts;
  readonly #nursery: readonly number[];
  #rank = 0;

  constructor(parts: ReseaterParts) {
    this.#parts = parts;
    this.#nursery = nurseryCells(parts.places);
  }

  reseat(colony: Colony, food: SurfaceFood, plan: ReseatPlan): void {
    this.#parts.live.settle(colony);
    const { labor } = this.#parts;
    const { agents } = labor;
    for (let i = 0; i < agents.count; i++) this.#handOver(i);
    labor.jobs.recount(agents.job, agents.count);
    this.#rank = 0;
    this.#outside(food, plan);
    this.#inside(colony, plan);
  }

  /** What ant `i` carried arrives: food in the stores, a cleaner's load on the midden. */
  #handOver(i: number): void {
    const { labor, ops, brain } = this.#parts;
    const { agents } = labor;
    const at = i * CARRY_STRIDE;
    if (carriedFood(agents.carryKind[i] ?? 0)) {
      ops.depositToStore('sugar', mg(agents.carry[at + CARRY_SUGAR] ?? 0));
      ops.depositToStore('protein', mg(agents.carry[at + CARRY_PROTEIN] ?? 0));
      ops.depositToStore('water', mg(agents.carry[at + CARRY_WATER] ?? 0));
    }
    if (agents.task[i] === TASK_CLEAN) ops.dumpWaste(mg(agents.carry[at + CARRY_WASTE] ?? 0));
    else depositRest(ops, agents, i);
    agents.dropLoad(i);
    brain.release(i);
    agents.job[i] = -1;
    agents.item[i] = -1;
  }

  /** The workers the roster sent out, the oldest first, along their ways. */
  #outside(food: SurfaceFood, plan: ReseatPlan): void {
    const { roster } = plan;
    const jobs = this.#parts.labor.jobs.jobs;
    for (let j = 0; j < jobs.length; j++) {
      const job = jobs[j];
      const n = Math.round(roster.onJob(j));
      if (job?.kind === 'dig') {
        this.#digging(plan, n);
        continue;
      }
      const spot = job && n > 0 ? this.#spotOf(job, food) : null;
      // The tenders stand at their plant, the others anywhere on their way.
      if (spot) this.#along(plan, n, spot, job?.kind === 'tendAphids' ? 1 : 0);
    }
    const { patrol, near } = this.#parts.places;
    this.#looking(plan, roster.counts.scouts, patrol);
    this.#looking(plan, roster.counts.searchers, near?.cells ?? patrol);
  }

  /**
   * About `n` diggers at the front (M3-03), each by a voxel of it, best first, as the walking
   * ones take one each; they decide afresh, and dig on.
   */
  #digging(plan: ReseatPlan, n: number): void {
    const site = this.#parts.dig ?? null;
    const count = site ? site.frontCount : 0;
    if (!site || count === 0) return;
    for (let k = 0; k < n; k++) {
      const stand = site.stand(site.front(k % count));
      if (stand >= 0) this.#put(plan, REGION_NEST, stand);
    }
  }

  /** About `n` workers looking for food, each at one of the waypoints `cells`. */
  #looking(plan: ReseatPlan, n: number, cells: readonly number[]): void {
    for (let s = 0; s < Math.round(n) && cells.length > 0; s++) {
      this.#put(plan, REGION_SURFACE, cells[this.#parts.rng.int(cells.length)] ?? 0);
    }
  }

  /** Where `job` takes its ants: its food, its plant, or the midden. */
  #spotOf(job: Job, food: SurfaceFood): Spot | null {
    const { places } = this.#parts;
    if (job.kind === 'haul') return food.byId(job.target);
    // The builders by the mound they take their soil from (M8-02).
    if (job.kind === 'build') return this.#parts.entrance;
    if (job.kind === 'tendAphids') return places.plants[job.target] ?? null;
    return places.midden ?? null;
  }

  /** `n` workers somewhere between the entrance and `to` (from `from` of the way: 1, at it). */
  #along(plan: ReseatPlan, n: number, to: Spot, from: number): void {
    const { entrance, surface, rng, places } = this.#parts;
    const far = places.far;
    for (let k = 0; k < n; k++) {
      const f = from + (1 - from) * rng.float();
      const x = entrance.x + (to.x - entrance.x) * f;
      const z = entrance.z + (to.z - entrance.z) * f;
      // Out in the 20 m forest on the way to food there (M7-02c2b).
      if (far && Math.max(Math.abs(x), Math.abs(z)) >= far.innerHalfMm) {
        const cell = far.cells.nearestWalkable(x, z, 2);
        if (cell >= 0) this.#put(plan, far.region, cell);
        continue;
      }
      const cell = surface.nearestWalkable(x, z, 4);
      if (cell >= 0) this.#put(plan, REGION_SURFACE, cell);
    }
  }

  /**
   * The youngest nursing by the young (as many as the brood counts), the queen in her chamber,
   * everyone else resting in the chambers. Once, after a catch-up: it may allocate.
   */
  #inside(colony: Colony, plan: ReseatPlan): void {
    const { labor, places, rng } = this.#parts;
    const { agents } = labor;
    const placed = new Set<number>();
    for (let r = 0; r < this.#rank; r++) {
      const ant = plan.crew.at(r);
      if (ant) placed.add(ant.id);
    }
    this.#nurses(Math.round(colony.brood.nurses), plan, placed);
    for (let i = 0; i < agents.count; i++) {
      if (placed.has(agents.ids[i] ?? 0)) continue;
      const spots =
        agents.caste(i) === 'queen' ? queenFloor(places, colony.winterHome) : places.home;
      if (spots.length > 0) this.#place(i, REGION_NEST, spots[rng.int(spots.length)] ?? 0);
    }
  }

  /** The `n` youngest not yet placed, by the young. */
  #nurses(n: number, plan: ReseatPlan, placed: Set<number>): void {
    const nursery = this.#nursery;
    if (nursery.length === 0) return;
    const { labor, rng } = this.#parts;
    for (let r = 0; r < n; r++) {
      const ant = plan.crew.fromYoungest(r);
      if (!ant || placed.has(ant.id)) continue;
      const i = labor.agents.indexOf(ant.id);
      if (i >= 0) this.#place(i, REGION_NEST, nursery[rng.int(nursery.length)] ?? 0);
      placed.add(ant.id);
    }
  }

  /** The next oldest worker, at `cell` of `region`. */
  #put(plan: ReseatPlan, region: RegionId, cell: number): void {
    const ant = plan.crew.at(this.#rank++);
    const i = ant ? this.#parts.labor.agents.indexOf(ant.id) : -1;
    if (i >= 0) this.#place(i, region, cell);
  }

  #place(i: number, region: RegionId, cell: number): void {
    const { labor, brain, rng } = this.#parts;
    labor.moves.place(i, region, cell, rng.float() * Math.PI * 2);
    brain.start(i);
  }
}

/** Every brood chamber's floor cells, where the nurses stand by the young. */
function nurseryCells(places: LaborPlaces): number[] {
  const cells: number[] = [];
  for (const chamber of places.brood ?? []) {
    if (!chamber) continue;
    for (const stage of BROOD_STAGES) cells.push(...chamber.cells[stage]);
  }
  return cells;
}
