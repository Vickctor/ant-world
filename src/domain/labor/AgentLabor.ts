import type { SyncedGraph } from '../agents/WanderSystem';
import type { Pathfinder } from '../nav/Pathfinder';
import {
  ANT_CLIP_CARRY_WALK,
  ANT_CLIP_FEED,
  ANT_CLIP_IDLE,
  ANT_CLIP_LAY,
  ANT_CLIP_REST,
  ANT_CLIP_TEND,
  ANT_CLIP_WALK,
  type RenderSnapshotSink,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '../sim/RenderSnapshot';
import { isFoodKind } from '../world/FoodItem';
import type { MarkData } from '../world/MarkRegistry';
import { REGION_SURFACE, shownRegion } from '../world/Region';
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
  STEP_FILL,
  STEP_PICK_BROOD,
  STEP_TAKE,
  STEP_TEND,
  STEP_UNLOAD,
} from './AntAgents';
import type { BrainContext } from './brain/BrainContext';
import type { ColonyLabor } from './ColonyLabor';
import type { DemandPlanner } from './DemandPlanner';
import type { LaborModel } from './LaborModel';
import type { NpcBrain } from './NpcBrain';

/** The garden's walking grid, as far as the avoid marks go (`SurfaceNav`). */
export interface AvoidableGround {
  setAvoided(marks: readonly MarkData[], cost: number): void;
}

/**
 * Live labour (docs/ARCHITECTURE.md "Munka: élőben és távollétben"): every ant walks its
 * trips for real, minded by the `NpcBrain`, and the render snapshot shows them: where each
 * one is (a plant's ants with the garden's), what it does (its clip), the bite in its
 * mandibles and how full its crop is.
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
    this.#adoptHatched(ctx);
    const layings = ctx.colony.brood.layings;
    if (layings !== this.#layings) {
      if (this.#layings >= 0) this.#layUntilMs = ctx.simMs + this.#layShowMs;
      this.#layings = layings;
    }
    this.#nest.sync();
    this.#followMarks(ctx);
    this.#paths.beginTick();
    this.#food = ctx.food;
    const count = this.#labor.agents.count;
    for (let i = 0; i < count; i++) this.#walking[i] = this.#brain.think(i, ctx);
    this.#brain.census(ctx.colony);
    this.writeSnapshot(ctx.tick, ctx.simMs);
  }

  /**
   * Takes up the workers that hatched since the last step (M2-01): the colony's new ants get
   * the next slots, in the order the population got them, and start in the brood chamber.
   */
  #adoptHatched(ctx: BrainContext): void {
    const ants = ctx.colony.population.agents;
    const { agents, moves } = this.#labor;
    while (agents.count < ants.length && agents.count < agents.capacity) {
      const ant = ants[agents.count];
      if (!ant) break;
      const i = agents.adopt(ant);
      moves.count = agents.count;
      this.#placeNew?.(i);
    }
  }

  /**
   * Lays the garden's ways round the avoid marks when they changed (M1-08). Every garden way
   * is drawn afresh from here on, as in a game loaded now, so both go the same way. A change
   * (not the first look, as after a load) also turns scouts away from waypoints in them.
   */
  #followMarks(ctx: BrainContext): void {
    const marks = ctx.marks;
    const ground = this.#ground;
    if (!marks || !ground || marks.version === this.#marksVersion) return;
    const changed = this.#marksVersion >= 0;
    this.#marksVersion = marks.version;
    ground.setAvoided(marks.marks, this.#avoidCost);
    this.#paths.forget(REGION_SURFACE);
    if (changed) this.#brain.marksChanged(ctx);
  }

  /** Publishes where every ant is and what it shows (also once at the start). */
  writeSnapshot(tick: number, simMs: number): void {
    const snapshot = this.#sink.beginWrite();
    const { agents, moves, route } = this.#labor;
    const n = Math.min(agents.count, snapshot.antId.length);
    snapshot.tick = tick;
    snapshot.simMs = simMs;
    snapshot.antCount = n;
    for (let i = 0; i < n; i++) {
      snapshot.antId[i] = agents.ids[i] ?? 0;
      snapshot.antGen[i] = route.generation[i] ?? 0;
      moves.writePose(i, snapshot.antPose, i * SNAPSHOT_POSE_FLOATS);
      const v = i * SNAPSHOT_VISUAL_BYTES;
      snapshot.antVisual[v] = shownRegion(moves.region[i] ?? 0);
      snapshot.antVisual[v + 1] = agents.castes[i] ?? 0;
      const code = agents.carryKind[i] ?? CARRY_NOTHING;
      const kind = carriedKind(code);
      // The young (M2-02) weigh nothing in the ledger, but a nurse carrying one is loaded.
      const young = carriedStage(code) >= 0;
      snapshot.antVisual[v + 2] = this.#clip(
        i,
        kind !== null && (young || agents.carriedMg(i) > 0),
        simMs,
      );
      let piece = CARRY_NOTHING;
      let crop = 0;
      // Waste (M1-10) and the young (M2-02) are carried in the mandibles, like a bite.
      if (kind && isFoodKind(kind) && this.#planner.carryOf(kind) === 'crop') {
        crop = Math.min(255, Math.round((agents.carriedMg(i) / this.#planner.tripMg(kind)) * 255));
      } else if (kind) {
        piece = code;
      }
      snapshot.antVisual[v + 3] = piece;
      snapshot.antCrop[i] = crop;
    }
    this.#sink.endWrite();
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
    if (step === STEP_DOZE) return ANT_CLIP_REST;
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
    if (step === STEP_TEND) return ANT_CLIP_TEND;
    // Drinking from a drop looks like drumming aphids: head down, antennae busy.
    if (step === STEP_TAKE) {
      const item = this.#food?.byId(agents.item[i] ?? -1);
      if (item && this.#planner.carryOf(item.kind) === 'crop') return ANT_CLIP_TEND;
    }
    return ANT_CLIP_IDLE;
  }
}
