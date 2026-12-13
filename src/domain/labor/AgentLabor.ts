import type { SyncedGraph } from '../agents/WanderSystem';
import type { Pathfinder } from '../nav/Pathfinder';
import {
  ANT_CLIP_IDLE,
  ANT_CLIP_WALK,
  type RenderSnapshotSink,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '../sim/RenderSnapshot';
import { CARRY_NOTHING, carriedKind } from './AntAgents';
import type { ColonyLabor } from './ColonyLabor';
import type { DemandPlanner } from './DemandPlanner';
import type { LaborModel } from './LaborModel';
import type { BrainContext, NpcBrain } from './NpcBrain';

/**
 * Live labour (docs/ARCHITECTURE.md "Munka: élőben és távollétben"): every ant walks its
 * trips for real, minded by the `NpcBrain`, and the render snapshot shows them: where each
 * one is, whether it walks, the bite in its mandibles and how full its crop is.
 */
export class AgentLabor implements LaborModel {
  readonly #labor: ColonyLabor;
  readonly #brain: NpcBrain;
  readonly #nest: SyncedGraph;
  readonly #paths: Pathfinder;
  readonly #planner: DemandPlanner;
  readonly #sink: RenderSnapshotSink;
  readonly #walking: Uint8Array;

  constructor(parts: {
    readonly labor: ColonyLabor;
    readonly brain: NpcBrain;
    readonly nest: SyncedGraph;
    readonly paths: Pathfinder;
    readonly planner: DemandPlanner;
    readonly sink: RenderSnapshotSink;
  }) {
    this.#labor = parts.labor;
    this.#brain = parts.brain;
    this.#nest = parts.nest;
    this.#paths = parts.paths;
    this.#planner = parts.planner;
    this.#sink = parts.sink;
    this.#walking = new Uint8Array(parts.labor.agents.count);
  }

  /** Whether ant slot `i` walked in the last tick. */
  isWalking(i: number): boolean {
    return this.#walking[i] === 1;
  }

  step(ctx: BrainContext): void {
    this.#nest.sync();
    this.#paths.beginTick();
    const count = this.#labor.agents.count;
    for (let i = 0; i < count; i++) this.#walking[i] = this.#brain.think(i, ctx);
    this.writeSnapshot(ctx.tick, ctx.simMs);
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
      snapshot.antVisual[v] = moves.region[i] ?? 0;
      snapshot.antVisual[v + 1] = agents.castes[i] ?? 0;
      snapshot.antVisual[v + 2] = this.#walking[i] === 1 ? ANT_CLIP_WALK : ANT_CLIP_IDLE;
      const code = agents.carryKind[i] ?? CARRY_NOTHING;
      const kind = carriedKind(code);
      let piece = CARRY_NOTHING;
      let crop = 0;
      if (kind && this.#planner.carryOf(kind) === 'crop') {
        crop = Math.min(255, Math.round((agents.carriedMg(i) / this.#planner.tripMg(kind)) * 255));
      } else if (kind) {
        piece = code;
      }
      snapshot.antVisual[v + 3] = piece;
      snapshot.antCrop[i] = crop;
    }
    this.#sink.endWrite();
  }
}
