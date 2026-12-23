import type { Locomotion } from '../agents/Locomotion';
import type { RouteFollower } from '../agents/RouteFollower';
import type { Hashable, StateHasher } from '../core/StateHasher';
import { PlayerAnt } from '../player/PlayerAnt';
import type { FineForest, SavedFineSlot } from '../world/FineForest';
import type { RegionId } from '../world/Region';
import {
  AGENT_STATES,
  type AgentState,
  type AntAgents,
  CARRY_NOTHING,
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  CARRY_WASTE,
  CARRY_WATER,
  type CarryKind,
  carriedKind,
  carryCode,
  STEPS,
  type Step,
  TASKS,
  type Task,
} from './AntAgents';
import type { JobBoard, JobData } from './JobBoard';
import type { SavedTrips, TripStats } from './TripStats';

/** Where an ant walks to, as the save holds it. */
export interface SavedGoal {
  readonly region: number;
  readonly cell: number;
  /** The stop point (mm) and radius; radius 0: the goal cell itself. */
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly tieBreak: number;
}

/**
 * What an ant carries: a kind of food or the nest's waste, its food and water, and the waste
 * it carries (mg; water from schema 8, waste from schema 9).
 */
export interface SavedLoad {
  readonly kind: CarryKind;
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly waterMg: number;
  readonly wasteMg: number;
}

/** One ant at work, as the save holds it (schema 5). */
export interface SavedAgent {
  readonly id: number;
  readonly region: number;
  readonly cell: number;
  /** The cell it walks to, or −1. */
  readonly target: number;
  readonly speed: number;
  /** Position, up, forward, direction of travel and the point it walks to (POSE_STATE_FLOATS). */
  readonly pose: readonly number[];
  readonly goal: SavedGoal;
  readonly task: Task;
  readonly step: Step;
  readonly state: AgentState;
  readonly timerMs: number;
  readonly job: number | null;
  readonly item: number | null;
  readonly load: SavedLoad | null;
  readonly tripStartMs: number;
  readonly patrolLeft: number;
}

/** The colony's work as the save holds it (schema 5). */
export interface SavedLabor {
  readonly nextJobId: number;
  readonly jobs: readonly JobData[];
  readonly trips: SavedTrips;
  readonly ants: readonly SavedAgent[];
  /** The 20 m forest's regions lent a fine grid, by slot (schema 51, M7-02c2c2). */
  readonly fine: readonly SavedFineSlot[];
}

/** The parts of the colony's work that are model state. */
export interface LaborParts {
  readonly agents: AntAgents;
  readonly moves: Locomotion;
  readonly route: RouteFollower;
  readonly jobs: JobBoard;
  readonly trips: TripStats;
  /** The 20 m forest's fine grids (M7-02c2c2); null without the forest. */
  readonly fine?: FineForest | null;
}

/**
 * The colony's work as model state (M1-06, ADR-0024): where every ant is and what it is
 * doing, the job board and the trip times. Unlike the wandering of M1-02 (ADR-0020), it goes
 * into the save and the state hash, because the ants now change the world: a loaded game
 * goes on exactly as one that never stopped.
 */
export class ColonyLabor implements Hashable {
  readonly agents: AntAgents;
  readonly moves: Locomotion;
  readonly route: RouteFollower;
  readonly jobs: JobBoard;
  readonly trips: TripStats;
  readonly fine: FineForest | null;
  /** The ant the player is in (M9-02); not saved. */
  readonly player = new PlayerAnt();

  constructor(parts: LaborParts) {
    this.fine = parts.fine ?? null;
    this.agents = parts.agents;
    this.moves = parts.moves;
    this.route = parts.route;
    this.jobs = parts.jobs;
    this.trips = parts.trips;
  }

  /** How many of the colony's ants are in `region` (the garden, the nest). */
  countIn(region: RegionId): number {
    const { agents, moves } = this;
    let count = 0;
    for (let i = 0; i < agents.count; i++) if (moves.region[i] === region) count++;
    return count;
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  save(): SavedLabor {
    const { agents, moves, route, jobs, trips } = this;
    const ants: SavedAgent[] = [];
    for (let i = 0; i < agents.count; i++) {
      const kind = carriedKind(agents.carryKind[i] ?? CARRY_NOTHING);
      const job = agents.job[i] ?? -1;
      const item = agents.item[i] ?? -1;
      ants.push({
        id: agents.ids[i] ?? 0,
        region: moves.region[i] ?? 0,
        cell: moves.cell[i] ?? 0,
        target: moves.target[i] ?? -1,
        speed: moves.speed[i] ?? 0,
        pose: moves.poseState(i),
        goal: {
          region: route.goalRegion[i] ?? 0,
          cell: route.goalCell[i] ?? 0,
          x: route.stop[i * 3] ?? 0,
          z: route.stop[i * 3 + 1] ?? 0,
          radiusMm: route.stop[i * 3 + 2] ?? 0,
          tieBreak: route.tieBreak[i] ?? 0,
        },
        task: TASKS[agents.task[i] ?? 0] ?? 'nest',
        step: STEPS[agents.step[i] ?? 0] ?? 'wander',
        state: AGENT_STATES[agents.state[i] ?? 0] ?? 'idle',
        timerMs: agents.timerMs[i] ?? 0,
        job: job >= 0 ? job : null,
        item: item >= 0 ? item : null,
        load: kind
          ? {
              kind,
              sugarMg: agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] ?? 0,
              proteinMg: agents.carry[i * CARRY_STRIDE + CARRY_PROTEIN] ?? 0,
              waterMg: agents.carry[i * CARRY_STRIDE + CARRY_WATER] ?? 0,
              wasteMg: agents.carry[i * CARRY_STRIDE + CARRY_WASTE] ?? 0,
            }
          : null,
        tripStartMs: agents.tripStart[i] ?? 0,
        patrolLeft: agents.patrolLeft[i] ?? 0,
      });
    }
    return {
      nextJobId: jobs.nextId,
      jobs: jobs.jobs.map((job) => job.data()),
      trips: trips.save(),
      ants,
      fine: this.fine?.save() ?? [],
    };
  }

  /**
   * Puts the saved ants back where they were and as they were. An ant the save does not
   * know, or one standing on a cell the world no longer has, keeps the place it was given
   * (`placeNew`) and decides afresh. Returns how many were restored.
   */
  restore(saved: SavedLabor, placeNew: (i: number) => void): number {
    const { agents, moves, route } = this;
    // The fine grids first: the ants on them stand on their cells.
    this.fine?.restore(saved.fine);
    let restored = 0;
    for (let i = 0; i < agents.count; i++) {
      const ant = saved.ants.find((a) => a.id === agents.ids[i]);
      if (!ant || !this.#fits(ant)) {
        placeNew(i);
        continue;
      }
      moves.restore(i, ant.region as RegionId, ant.cell, ant.target, ant.speed, ant.pose);
      route.goalRegion[i] = ant.goal.region;
      route.goalCell[i] = ant.goal.cell;
      route.stop[i * 3] = ant.goal.x;
      route.stop[i * 3 + 1] = ant.goal.z;
      route.stop[i * 3 + 2] = ant.goal.radiusMm;
      route.tieBreak[i] = ant.goal.tieBreak;
      agents.task[i] = TASKS.indexOf(ant.task);
      agents.step[i] = STEPS.indexOf(ant.step);
      agents.state[i] = AGENT_STATES.indexOf(ant.state);
      agents.timerMs[i] = ant.timerMs;
      agents.job[i] = ant.job ?? -1;
      agents.item[i] = ant.item ?? -1;
      agents.carryKind[i] = ant.load ? carryCode(ant.load.kind) : CARRY_NOTHING;
      agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] = ant.load?.sugarMg ?? 0;
      agents.carry[i * CARRY_STRIDE + CARRY_PROTEIN] = ant.load?.proteinMg ?? 0;
      agents.carry[i * CARRY_STRIDE + CARRY_WATER] = ant.load?.waterMg ?? 0;
      agents.carry[i * CARRY_STRIDE + CARRY_WASTE] = ant.load?.wasteMg ?? 0;
      agents.tripStart[i] = ant.tripStartMs;
      agents.patrolLeft[i] = ant.patrolLeft;
      restored++;
    }
    this.jobs.recount(agents.job, agents.count);
    return restored;
  }

  hashInto(hasher: StateHasher): void {
    const { agents, moves, route } = this;
    hasher.add(this.jobs).add(this.trips).add(agents);
    if (this.fine) hasher.add(this.fine);
    for (let i = 0; i < agents.count; i++) {
      hasher
        .uint32(moves.region[i] ?? 0)
        .float64(moves.cell[i] ?? 0)
        .float64(moves.target[i] ?? 0)
        .float64(moves.speed[i] ?? 0)
        .uint32(route.goalRegion[i] ?? 0)
        .float64(route.goalCell[i] ?? 0)
        .uint32(route.tieBreak[i] ?? 0);
      for (let k = 0; k < 3; k++) hasher.float64(route.stop[i * 3 + k] ?? 0);
      for (const value of moves.poseState(i)) hasher.float64(value);
    }
  }

  /** Whether a saved ant's cells exist in today's world. */
  #fits(ant: SavedAgent): boolean {
    const moves = this.moves;
    const inside = (region: number, cell: number) =>
      region >= 0 &&
      region < moves.regionCount &&
      cell >= 0 &&
      cell < moves.cellCount(region as RegionId);
    return (
      inside(ant.region, ant.cell) &&
      (ant.target < 0 || inside(ant.region, ant.target)) &&
      inside(ant.goal.region, ant.goal.cell)
    );
  }
}
