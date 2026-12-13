import type { Rng } from '../core/Rng';
import { UNREACHABLE } from '../nav/NavGraph';
import type { Pathfinder } from '../nav/Pathfinder';
import {
  ANT_CLIP_IDLE,
  ANT_CLIP_WALK,
  type RenderSnapshotSink,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '../sim/RenderSnapshot';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import { REGION_NEST, REGION_SURFACE, type RegionId } from '../world/Region';
import type { Locomotion } from './Locomotion';

/** Something whose walkability can change (the voxel slice): brought up to date each tick. */
export interface SyncedGraph {
  sync(): boolean;
}

export interface WanderSettings {
  /** Chance that an ant's next goal lies on the surface rather than in the nest. */
  readonly outsideShare: number;
  readonly speedMmPerS: readonly [number, number];
  readonly pauseMs: readonly [number, number];
  readonly lookaheadCells: number;
}

/** Waypoints per region: the cells ants wander between (shared goals, cached fields). */
export interface WanderGoals {
  readonly surface: readonly number[];
  readonly nest: readonly number[];
}

/** Decisions per ant and tick at most: reaching a cell, crossing a portal, a new goal. */
const MAX_DECISIONS = 4;

/**
 * The measurement scene's ants (M0-08, docs/ARCHITECTURE.md "Navigáció"): each walks to a
 * waypoint of its goal region, pauses, picks the next one; the goal lies outside with
 * `outsideShare`, and ants pass between garden and nest through the entrance portal. It
 * stands in for the colony's jobs until M1-06, and exercises what they will use: shared
 * distance fields, portals, smooth locomotion and the render snapshot.
 *
 * Runs every NPC period. Per-ant state is typed arrays; a tick allocates nothing.
 */
export class WanderSystem implements SimSystem {
  readonly id = 'wander';
  readonly periodMs = NPC_PERIOD_MS;
  readonly count: number;
  readonly #moves: Locomotion;
  readonly #paths: Pathfinder;
  readonly #nest: SyncedGraph;
  readonly #goals: WanderGoals;
  readonly #settings: WanderSettings;
  readonly #rng: Rng;
  readonly #sink: RenderSnapshotSink;
  readonly #goalRegion: Uint8Array;
  readonly #goalCell: Int32Array;
  readonly #pauseMs: Float32Array;
  readonly #tieBreak: Uint32Array;
  readonly #walking: Uint8Array;
  readonly #generation: Uint16Array;

  constructor(
    moves: Locomotion,
    paths: Pathfinder,
    nest: SyncedGraph,
    goals: WanderGoals,
    settings: WanderSettings,
    rng: Rng,
    sink: RenderSnapshotSink,
  ) {
    if (goals.surface.length === 0 || goals.nest.length === 0) {
      throw new RangeError('Both regions need at least one waypoint');
    }
    this.count = moves.count;
    this.#moves = moves;
    this.#paths = paths;
    this.#nest = nest;
    this.#goals = goals;
    this.#settings = settings;
    this.#rng = rng;
    this.#sink = sink;
    this.#goalRegion = new Uint8Array(this.count);
    this.#goalCell = new Int32Array(this.count);
    this.#pauseMs = new Float32Array(this.count);
    this.#tieBreak = new Uint32Array(this.count);
    this.#walking = new Uint8Array(this.count);
    this.#generation = new Uint16Array(this.count);
    this.#placeAll();
    this.#writeSnapshot(0, 0);
    this.#writeSnapshot(0, 0);
  }

  /** Ants in each region now (surface, nest). */
  countIn(region: RegionId): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.#moves.region[i] === region) n++;
    }
    return n;
  }

  update(context: SystemContext): void {
    this.#nest.sync();
    this.#paths.beginTick();
    const dtS = context.dtSim / 1_000;
    const moves = this.#moves;
    for (let i = 0; i < this.count; i++) {
      this.#keepOnGround(i);
      let walking = 0;
      if ((this.#pauseMs[i] ?? 0) > 0) {
        this.#pauseMs[i] = (this.#pauseMs[i] ?? 0) - context.dtSim;
      } else {
        let budget = (moves.speed[i] ?? 0) * dtS;
        for (let d = 0; d < MAX_DECISIONS && budget > 0; d++) {
          if (!moves.hasTarget(i) && !this.#decide(i)) break;
          budget = moves.move(i, budget);
          walking = 1;
        }
      }
      this.#walking[i] = walking;
      moves.orient(i, dtS, walking === 1);
    }
    this.#writeSnapshot(context.tick, context.simMs);
  }

  /** Picks ant `i`'s next target cell; false when it stops (goal reached, or no way). */
  #decide(i: number): boolean {
    const moves = this.#moves;
    for (let attempt = 0; attempt < 2; attempt++) {
      const region = moves.region[i] ?? REGION_SURFACE;
      const goalRegion = this.#goalRegion[i] ?? REGION_SURFACE;
      const cell = moves.cell[i] ?? 0;
      let goal = this.#goalCell[i] ?? 0;
      if (region !== goalRegion) {
        const portal = this.#paths.portalBetween(region, goalRegion);
        if (!portal) {
          this.#newGoal(i);
          return false;
        }
        if (cell === portal.here.cell) {
          moves.teleport(i, portal.there.region, portal.there.cell);
          this.#generation[i] = ((this.#generation[i] ?? 0) + 1) & 0xffff;
          continue;
        }
        goal = portal.here.cell;
      }
      const field = this.#paths.field(region, goal);
      const steps = region === REGION_SURFACE ? this.#settings.lookaheadCells : 1;
      const next = this.#paths.lookahead(region, cell, field, this.#tieBreak[i] ?? 0, steps);
      if (next >= 0) {
        moves.setTarget(i, next);
        return true;
      }
      if (cell === goal || field.get(cell) >= UNREACHABLE) {
        // Arrived (or cut off): rest a little, then head somewhere else.
        this.#pauseMs[i] = this.#between(this.#settings.pauseMs);
        this.#newGoal(i);
      }
      return false;
    }
    return false;
  }

  /** An ant whose cell was filled in moves to the nearest free spot, or to the entrance. */
  #keepOnGround(i: number): void {
    const moves = this.#moves;
    const region = moves.region[i] ?? REGION_SURFACE;
    const graph = this.#paths.graph(region);
    const cell = moves.cell[i] ?? 0;
    const target = moves.target[i] ?? -1;
    if (target >= 0 && !graph.isWalkable(target)) {
      moves.target[i] = -1;
    }
    if (graph.isWalkable(cell)) return;
    const portal = this.#paths.portalBetween(REGION_NEST, REGION_SURFACE);
    const fallback = region === REGION_NEST && portal ? portal.here.cell : cell;
    moves.place(i, region, fallback, 0);
    this.#generation[i] = ((this.#generation[i] ?? 0) + 1) & 0xffff;
  }

  #newGoal(i: number): void {
    const outside = this.#rng.chance(this.#settings.outsideShare);
    const list = outside ? this.#goals.surface : this.#goals.nest;
    this.#goalRegion[i] = outside ? REGION_SURFACE : REGION_NEST;
    this.#goalCell[i] = list[this.#rng.int(list.length)] ?? 0;
    this.#tieBreak[i] = this.#rng.int(1 << 16);
  }

  #placeAll(): void {
    const moves = this.#moves;
    for (let i = 0; i < this.count; i++) {
      this.#newGoal(i);
      const region = this.#goalRegion[i] ?? REGION_SURFACE;
      moves.place(i, region, this.#randomReachableCell(region), this.#rng.float() * Math.PI * 2);
      moves.speed[i] = this.#between(this.#settings.speedMmPerS);
      this.#newGoal(i);
    }
  }

  /** A random cell of `region` from which its first waypoint can be reached. */
  #randomReachableCell(region: RegionId): number {
    const graph = this.#paths.graph(region);
    const anchor = (region === REGION_SURFACE ? this.#goals.surface : this.#goals.nest)[0] ?? 0;
    const field = this.#paths.field(region, anchor);
    for (let tries = 0; tries < 10_000; tries++) {
      const cell = this.#rng.int(graph.cellCount);
      if (graph.isWalkable(cell) && field.get(cell) < UNREACHABLE) return cell;
    }
    return anchor;
  }

  #between(range: readonly [number, number]): number {
    return range[0] + (range[1] - range[0]) * this.#rng.float();
  }

  #writeSnapshot(tick: number, simMs: number): void {
    const snapshot = this.#sink.beginWrite();
    const moves = this.#moves;
    const n = Math.min(this.count, snapshot.antId.length);
    snapshot.tick = tick;
    snapshot.simMs = simMs;
    snapshot.antCount = n;
    for (let i = 0; i < n; i++) {
      snapshot.antId[i] = i + 1;
      snapshot.antGen[i] = this.#generation[i] ?? 0;
      moves.writePose(i, snapshot.antPose, i * SNAPSHOT_POSE_FLOATS);
      const v = i * SNAPSHOT_VISUAL_BYTES;
      snapshot.antVisual[v] = moves.region[i] ?? 0;
      snapshot.antVisual[v + 1] = 0;
      snapshot.antVisual[v + 2] = this.#walking[i] === 1 ? ANT_CLIP_WALK : ANT_CLIP_IDLE;
      snapshot.antVisual[v + 3] = 0;
      snapshot.antCrop[i] = 0;
    }
    this.#sink.endWrite();
  }
}
