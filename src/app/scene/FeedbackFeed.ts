import type { FoodInfo, TrailsInfo } from '@application/gardenInfo';
import type { SimulationPort } from '@application/SimulationPort';
import type { Unsubscribe } from '@domain/core/EventBus';

/** One feedback to show (M5-02, ADR-0085), with what is known of its place when it happened. */
export type FeedbackRequest =
  | { readonly kind: 'hatch'; readonly antId: number }
  | { readonly kind: 'food'; readonly x: number; readonly z: number }
  /** The chamber's middle on the cut face, in grid voxels. */
  | { readonly kind: 'chamber'; readonly x: number; readonly y: number }
  /** The trail's line from the entrance: x, z, x, z … (mm). */
  | { readonly kind: 'trail'; readonly points: readonly number[] };

/** What the feed listens to and asks. */
export interface FeedbackParts {
  readonly on: SimulationPort['on'];
  readonly food: () => FoodInfo | null;
  readonly trails: () => TrailsInfo | null;
  /** The player asked for fewer moving things: nothing is queued. */
  readonly calm: () => boolean;
}

/** At most this many wait for the next frame (20× can bring a burst). */
const MAX_QUEUED = 24;
const NONE: readonly FeedbackRequest[] = [];

/**
 * The model's events that get a small light or cloud in the 3D view (M5-02): a worker
 * hatched, a scout found food, a marked chamber is dug, a trail is laid. Each is queued with
 * its place, and the scene takes them on its next frame. The honeydew drops need no event: the
 * scene sees the milking ants in the snapshot.
 */
export class FeedbackFeed {
  readonly #parts: FeedbackParts;
  readonly #stops: Unsubscribe[];
  #queue: FeedbackRequest[] = [];

  constructor(parts: FeedbackParts) {
    this.#parts = parts;
    this.#stops = [
      parts.on('AntHatched', ({ antId }) => this.#push({ kind: 'hatch', antId })),
      parts.on('FoodFound', ({ id }) => {
        const item = parts.food()?.items.find((food) => food.id === id);
        if (item) this.#push({ kind: 'food', x: item.x, z: item.z });
      }),
      parts.on('DigMarkDone', ({ x, y }) => this.#push({ kind: 'chamber', x, y })),
      parts.on('ChamberTurned', ({ x, y }) => this.#push({ kind: 'chamber', x, y })),
      parts.on('EntranceDug', ({ x, y }) => this.#push({ kind: 'chamber', x, y })),
      parts.on('TrailLaid', ({ slot }) => {
        const trail = parts.trails()?.trails.find((laid) => laid.slot === slot);
        if (trail) this.#push({ kind: 'trail', points: trail.points });
      }),
    ];
  }

  /** Whether the player asked for calm: the scene puts its lights out. */
  get calm(): boolean {
    return this.#parts.calm();
  }

  /** What came since the last call; the same empty list when nothing did. */
  take(): readonly FeedbackRequest[] {
    if (this.#queue.length === 0) return NONE;
    const taken = this.#queue;
    this.#queue = [];
    return taken;
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  #push(request: FeedbackRequest): void {
    if (this.#parts.calm() || this.#queue.length >= MAX_QUEUED) return;
    this.#queue.push(request);
  }
}
