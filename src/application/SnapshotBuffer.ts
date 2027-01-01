import {
  createRenderSnapshot,
  type RenderSnapshot,
  type RenderSnapshotSink,
} from '@domain/sim/RenderSnapshot';

/** The snapshot layout, for the view (which may import only types from the domain). */
export { carriedKind } from '@domain/labor/AntAgents';
export {
  ANT_CASTE_QUEEN,
  ANT_CASTE_SOLDIER,
  ANT_CLIP_BITE,
  ANT_CLIP_CARRY_WALK,
  ANT_CLIP_DRINK,
  ANT_CLIP_FEED,
  ANT_CLIP_FIGHT,
  ANT_CLIP_IDLE,
  ANT_CLIP_STRUGGLE,
  ANT_CLIP_TEND,
  ANT_CLIP_WALK,
  ANT_CLIPS,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@domain/sim/RenderSnapshot';
export { REGION_SURFACE } from '@domain/world/Region';

/**
 * The last two render snapshots (docs/ARCHITECTURE.md "Pillanatkép"). Two buffers swap
 * roles: a new snapshot is written over the older one. Writing happens inside simulation
 * steps and reading during rendering, so they never overlap.
 */
export class SnapshotBuffer implements RenderSnapshotSink {
  #previous: RenderSnapshot;
  #current: RenderSnapshot;
  #clockMs = 0;

  constructor(capacity: number) {
    this.#previous = createRenderSnapshot(capacity);
    this.#current = createRenderSnapshot(capacity);
  }

  get previous(): RenderSnapshot {
    return this.#previous;
  }

  get current(): RenderSnapshot {
    return this.#current;
  }

  beginWrite(): RenderSnapshot {
    return this.#previous;
  }

  endWrite(): void {
    const written = this.#previous;
    this.#previous = this.#current;
    this.#current = written;
  }

  /** Simulated time of the last step taken (the driver reports it after each step). */
  get clockMs(): number {
    return this.#clockMs;
  }

  advanceClock(simMs: number): void {
    this.#clockMs = simMs;
  }

  /**
   * The blend for drawing now: the last step's time plus the loop's progress towards the
   * next step (`stepFraction` × `stepMs`).
   */
  blendNow(stepFraction: number, stepMs: number): number {
    return this.alphaAt(this.#clockMs + stepFraction * stepMs);
  }

  /**
   * How far to blend from `previous` to `current` (0–1) when drawing simulated time
   * `renderSimMs`. The view runs one snapshot period behind, so motion stays continuous
   * when a new snapshot arrives.
   */
  alphaAt(renderSimMs: number): number {
    const span = this.#current.simMs - this.#previous.simMs;
    if (span <= 0) {
      return 1;
    }
    return Math.max(0, Math.min(1, (renderSimMs - this.#current.simMs) / span));
  }
}
