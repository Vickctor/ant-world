import type { SyncedGraph } from '../agents/WanderSystem';
import type { Colony } from '../colony/Colony';
import type { Corpses } from '../colony/Corpses';
import { mix32 } from '../core/hash';
import type { Pathfinder } from '../nav/Pathfinder';
import {
  ANT_CASTE_SOLDIER,
  ANT_CLIP_BITE,
  ANT_CLIP_CARRY_WALK,
  ANT_CLIP_DEAD,
  ANT_CLIP_DRINK,
  ANT_CLIP_FEED,
  ANT_CLIP_FIGHT,
  ANT_CLIP_IDLE,
  ANT_CLIP_LAY,
  ANT_CLIP_REST,
  ANT_CLIP_TEND,
  ANT_CLIP_WALK,
  type RenderSnapshot,
  type RenderSnapshotSink,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
  snapshotCaste,
} from '../sim/RenderSnapshot';
import type { Trail } from '../trail/Trail';
import { isFoodKind } from '../world/FoodItem';
import type { MarkData } from '../world/MarkRegistry';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE, shownRegion } from '../world/Region';
import type { SurfaceFood } from '../world/SurfaceFood';
import {
  CARRY_NOTHING,
  carriedKind,
  carriedStage,
  STATE_WORKING,
  STEP_DOZE,
  STEP_DROP_BROOD,
  STEP_FEED,
  STEP_FEED_QUEEN,
  STEP_FIGHT,
  STEP_FILL,
  STEP_PICK_BROOD,
  STEP_SETTLE,
  STEP_TAKE,
  STEP_TEND,
  STEP_UNLOAD,
} from './AntAgents';
import type { BrainContext } from './brain/BrainContext';
import type { ColonyLabor } from './ColonyLabor';
import type { DemandPlanner } from './DemandPlanner';
import type { LaborModel } from './LaborModel';
import type { NpcBrain } from './NpcBrain';
import { removeSlot } from './removeSlot';

/** The garden's walking grid, as far as the avoid marks and the trails go (`SurfaceNav`). */
export interface AvoidableGround {
  setTrails(trails: readonly Trail[]): void;
  setAvoided(marks: readonly MarkData[], cost: number): void;
}

/** A body's slot generation: never an ant's, so the view does not blend one into the other. */
const BODY_GENERATION = 0xdead;

/**
 * A slot's generation for the view: the route's own (a jump), mixed with the ant's id, so a
 * slot that holds another ant after one died never looks like the same ant.
 */
function slotGeneration(id: number, generation: number): number {
  return (generation ^ mix32(id)) & 0xffff;
}

/**
 * Live labour (docs/ARCHITECTURE.md "Munka: élőben és távollétben"): every ant walks its
 * trips for real, minded by the `NpcBrain`, and the render snapshot shows them: where each
 * one is (a plant's ants with the garden's), what it does (its clip), the bite in its
 * mandibles and how full its crop is.
 *
 * It follows the colony's population (M2-03, ADR-0035): a hatchling gets the next slot; an
 * ant the rules took out frees its slot, and its body is laid where it stood. The bodies show
 * in the snapshot after the ants.
 */
export class AgentLabor implements LaborModel {
  readonly #labor: ColonyLabor;
  readonly #brain: NpcBrain;
  readonly #nest: SyncedGraph;
  readonly #paths: Pathfinder;
  readonly #planner: DemandPlanner;
  readonly #sink: RenderSnapshotSink;
  readonly #walking: Uint8Array;
  readonly #placeNew: ((i: number) => void) | null;
  readonly #layShowMs: number;
  /** The brood's layings as last seen (−1: not yet), and until when the queen shows laying. */
  #layings = -1;
  #layUntilMs = 0;
  readonly #ground: AvoidableGround | null;
  readonly #avoidCost: number;
  /** The garden's food as of the last step, to tell drinking from biting. */
  #food: SurfaceFood | null = null;
  /** The marks' version the garden's ways were last laid for. */
  #marksVersion = -1;
  #trailsVersion = -1;
  /** The population's version the slots were last matched to. */
  #population = -1;
  readonly #pose = new Float32Array(SNAPSHOT_POSE_FLOATS);

  constructor(parts: {
    readonly labor: ColonyLabor;
    readonly brain: NpcBrain;
    readonly nest: SyncedGraph;
    readonly paths: Pathfinder;
    readonly planner: DemandPlanner;
    readonly sink: RenderSnapshotSink;
    /** The garden's grid the avoid marks put their cost on (M1-08), and the cost. */
    readonly ground?: AvoidableGround | null;
    readonly avoidCost?: number;
    /** Puts a newly hatched ant's slot in the world (M2-01): where it starts, its pace. */
    readonly placeNew?: (i: number) => void;
    /** How long the queen shows laying after she laid (simulated ms, M2-01). */
    readonly layShowMs?: number;
  }) {
    this.#labor = parts.labor;
    this.#brain = parts.brain;
    this.#nest = parts.nest;
    this.#paths = parts.paths;
    this.#planner = parts.planner;
    this.#sink = parts.sink;
    this.#ground = parts.ground ?? null;
    this.#avoidCost = parts.avoidCost ?? 0;
    this.#walking = new Uint8Array(parts.labor.agents.capacity);
    this.#placeNew = parts.placeNew ?? null;
    this.#layShowMs = parts.layShowMs ?? 0;
  }

  /** Whether ant slot `i` walked in the last tick. */
  isWalking(i: number): boolean {
    return this.#walking[i] === 1;
  }

  step(ctx: BrainContext): void {
    this.settle(ctx.colony);
    const layings = ctx.colony.brood.layings;
    if (layings !== this.#layings) {
      if (this.#layings >= 0) this.#layUntilMs = ctx.simMs + this.#layShowMs;
      this.#layings = layings;
    }
    this.#nest.sync();
    this.#followMarks(ctx);
    this.#paths.beginTick();
    this.#paths.firstDoorOnly = ctx.dryWays ?? false;
    this.#food = ctx.food;
    const { agents, moves, route, fine, player } = this.#labor;
    const count = agents.count;
    fine?.sweep(ctx.simMs, moves.region, route.goalRegion, count);
    for (let i = 0; i < count; i++) {
      this.#walking[i] = this.#ridden(i) ? Number(player.walking) : this.#brain.think(i, ctx);
      // The time outside wears an ant, and goes into its life story (M2-03).
      if (moves.region[i] !== REGION_NEST) agents.ants[i]?.life.outside(ctx.dtBio, ctx.bioMs);
    }
    // An ant that walked off for good in this step frees its slot at once.
    this.settle(ctx.colony);
    this.#brain.census(ctx.colony);
    this.writeSnapshot(ctx.tick, ctx.simMs, ctx.colony.corpses);
  }

  /** Whether the player walks ant `i` (M9-02); its own mind lets go of it first. */
  #ridden(i: number): boolean {
    const { agents, player } = this.#labor;
    if (player.id === null || agents.ids[i] !== player.id) return false;
    if (!player.held) {
      this.#brain.standBy(i);
      player.held = true;
    }
    return true;
  }

  /**
   * Matches the slots to the colony's ants when the population changed (M2-01, M2-03): the
   * ants that are gone free their slots, the new ones get the next slots, in the population's
   * order, and start in the brood chamber. Also after a catch-up (M2-05), before the ants are
   * put back to work.
   */
  settle(colony: Colony): void {
    const { population } = colony;
    if (population.version === this.#population) return;
    this.#population = population.version;
    this.#freeGone(colony);
    const { agents, moves, jobs } = this.#labor;
    jobs.recount(agents.job, agents.count);
    const ants = population.agents;
    while (agents.count < ants.length && agents.count < agents.capacity) {
      const ant = ants[agents.count];
      if (!ant) break;
      const i = agents.adopt(ant);
      moves.count = agents.count;
      this.#placeNew?.(i);
    }
  }

  /**
   * Frees the slot of every ant that is gone (the ones after it move down, as in the
   * population), and lays its body where it stood; from a plant it falls into the grass, out of
   * sight. A body without an ant here (a death while away) falls apart into the nest's waste.
   */
  #freeGone(colony: Colony): void {
    const { population, corpses, waste } = colony;
    const { agents, moves } = this.#labor;
    for (let i = agents.count - 1; i >= 0; i--) {
      const id = agents.ids[i] ?? 0;
      if (population.byId(id)) continue;
      this.#brain.release(i);
      const region = moves.region[i] ?? REGION_NEST;
      if (region >= REGION_PLANT) {
        // It falls off the plant into the grass, out of sight.
        corpses.remove(id);
      } else if (corpses.byId(id)) {
        moves.writePose(i, this.#pose, 0);
        corpses.place(id, region, moves.cell[i] ?? 0, this.#pose);
      }
      this.#walking.copyWithin(i, i + 1, agents.count);
      removeSlot(this.#labor, i);
    }
    for (let k = corpses.items.length - 1; k >= 0; k--) {
      const body = corpses.items[k];
      if (!body || body.region >= 0) continue;
      waste.add(body.massMg);
      corpses.remove(body.id);
    }
  }

  /**
   * Lays the garden's ways round the avoid marks (M1-08) and along the pheromone trails (MS-06)
   * when they changed. Every garden way
   * is drawn afresh from here on, as in a game loaded now, so both go the same way. A change
   * (not the first look, as after a load) also turns scouts away from waypoints in them.
   */
  #followMarks(ctx: BrainContext): void {
    const { marks, trails } = ctx;
    const ground = this.#ground;
    if (!marks || !ground) return;
    const trailsVersion = trails?.version ?? -1;
    if (marks.version === this.#marksVersion && trailsVersion === this.#trailsVersion) return;
    const changed = this.#marksVersion >= 0;
    this.#marksVersion = marks.version;
    this.#trailsVersion = trailsVersion;
    ground.setTrails(trails?.list ?? []);
    ground.setAvoided(marks.marks, this.#avoidCost);
    this.#paths.forget(REGION_SURFACE);
    if (changed) this.#brain.marksChanged(ctx);
  }

  /**
   * Publishes where every ant is and what it shows (also once at the start), and after them
   * the bodies of the dead (M2-03), as far as the snapshot has room.
   */
  writeSnapshot(tick: number, simMs: number, corpses: Corpses | null = null): void {
    const snapshot = this.#sink.beginWrite();
    const { agents, moves, route } = this.#labor;
    const n = Math.min(agents.count, snapshot.antId.length);
    snapshot.tick = tick;
    snapshot.simMs = simMs;
    snapshot.antCount = corpses ? writeBodies(snapshot, n, corpses) : n;
    for (let i = 0; i < n; i++) {
      snapshot.antId[i] = agents.ids[i] ?? 0;
      snapshot.antGen[i] = slotGeneration(agents.ids[i] ?? 0, route.generation[i] ?? 0);
      moves.writePose(i, snapshot.antPose, i * SNAPSHOT_POSE_FLOATS);
      const v = i * SNAPSHOT_VISUAL_BYTES;
      snapshot.antVisual[v] = shownRegion(moves.region[i] ?? 0);
      const soldier = agents.ants[i]?.soldier ?? false;
      snapshot.antVisual[v + 1] = soldier ? ANT_CASTE_SOLDIER : (agents.castes[i] ?? 0);
      const code = agents.carryKind[i] ?? CARRY_NOTHING;
      const kind = carriedKind(code);
      // The young (M2-02) weigh nothing in the ledger, but a nurse carrying one is loaded.
      const young = carriedStage(code) >= 0;
      snapshot.antVisual[v + 2] = this.#clip(
        i,
        kind !== null && (young || agents.carriedMg(i) > 0),
        simMs,
      );
      this.#writeLoad(snapshot, i, kind, code);
    }
    this.#sink.endWrite();
  }

  /** What it holds: a crop filled so far, or a piece in the mandibles. */
  #writeLoad(
    snapshot: RenderSnapshot,
    i: number,
    kind: ReturnType<typeof carriedKind>,
    code: number,
  ): void {
    let piece = CARRY_NOTHING;
    let crop = 0;
    // Waste (M1-10) and the young (M2-02) are carried in the mandibles, like a bite.
    if (kind && isFoodKind(kind) && this.#planner.carryOf(kind) === 'crop') {
      const full = this.#labor.agents.carriedMg(i) / this.#planner.tripMg(kind);
      crop = Math.min(255, Math.round(full * 255));
    } else if (kind) {
      piece = code;
    } else if (this.#drinks(i)) {
      crop = Math.round(this.#drunk(i) * 255);
    }
    snapshot.antVisual[i * SNAPSHOT_VISUAL_BYTES + 3] = piece;
    snapshot.antCrop[i] = crop;
  }

  /** Whether ant `i` stands drinking at something liquid outside. */
  #drinks(i: number): boolean {
    const { agents } = this.#labor;
    if (agents.step[i] !== STEP_TAKE || agents.state[i] !== STATE_WORKING) return false;
    const item = this.#food?.byId(agents.item[i] ?? -1);
    return item ? this.#planner.carryOf(item.kind) === 'crop' : false;
  }

  /** How much of its drink ant `i` has had, 0 … 1: its gaster swells as it drinks (M8-19). */
  #drunk(i: number): number {
    const { agents } = this.#labor;
    const item = this.#food?.byId(agents.item[i] ?? -1);
    const all = item ? this.#planner.takeMs(item.kind) : 0;
    return all > 0 ? Math.min(1, Math.max(0, 1 - (agents.timerMs[i] ?? 0) / all)) : 0;
  }

  /**
   * What ant `i` looks like it does: walks (loaded or not), hands food over, tends, dozes; the
   * queen lays for a while after an egg (M2-01).
   */
  #clip(i: number, loaded: boolean, simMs: number): number {
    if (this.#walking[i] === 1) return loaded ? ANT_CLIP_CARRY_WALK : ANT_CLIP_WALK;
    const agents = this.#labor.agents;
    if (simMs < this.#layUntilMs && agents.caste(i) === 'queen') return ANT_CLIP_LAY;
    const step = agents.step[i];
    if (atRest(step)) return ANT_CLIP_REST;
    if (agents.state[i] !== STATE_WORKING) return ANT_CLIP_IDLE;
    // Handing food over, and the nurses' work (M2-02): feeding by mouth, drawing food from
    // the stores, picking the young up and putting them down, all with the head down.
    if (
      step === STEP_UNLOAD ||
      step === STEP_FILL ||
      step === STEP_FEED ||
      step === STEP_FEED_QUEEN ||
      step === STEP_PICK_BROOD ||
      step === STEP_DROP_BROOD
    ) {
      return ANT_CLIP_FEED;
    }
    if (step === STEP_FIGHT) return ANT_CLIP_FIGHT;
    if (step === STEP_TEND) return ANT_CLIP_TEND;
    if (step === STEP_TAKE) return this.#drinks(i) ? ANT_CLIP_DRINK : ANT_CLIP_BITE;
    return ANT_CLIP_IDLE;
  }
}

/** Whether an ant on `step` stands resting in the nest (M1-12, M8-05). */
function atRest(step: number | undefined): boolean {
  return step === STEP_DOZE || step === STEP_SETTLE;
}

/**
 * Writes the bodies that lie somewhere into `snapshot` from slot `from` on; returns the slots
 * written in all.
 */
function writeBodies(snapshot: RenderSnapshot, from: number, corpses: Corpses): number {
  let i = from;
  for (const body of corpses.items) {
    if (i >= snapshot.antId.length) break;
    if (body.region < 0) continue;
    snapshot.antId[i] = body.id;
    snapshot.antGen[i] = BODY_GENERATION;
    for (let k = 0; k < SNAPSHOT_POSE_FLOATS; k++) {
      snapshot.antPose[i * SNAPSHOT_POSE_FLOATS + k] = body.pose[k] ?? 0;
    }
    const v = i * SNAPSHOT_VISUAL_BYTES;
    snapshot.antVisual[v] = shownRegion(body.region);
    snapshot.antVisual[v + 1] = snapshotCaste(body.caste);
    snapshot.antVisual[v + 2] = ANT_CLIP_DEAD;
    snapshot.antVisual[v + 3] = CARRY_NOTHING;
    snapshot.antCrop[i] = 0;
    i++;
  }
  return i;
}
