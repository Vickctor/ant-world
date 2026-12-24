import type { FoodInfo } from '@application/SimulationPort';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import type { WorksInfo } from '@application/worksInfo';
import { SNAPSHOT_POSE_FLOATS, SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import { REGION_SURFACE } from '@domain/world/Region';
import { PartingField } from '@view3d/garden/partingField';
import type { ViewFocus } from '@view3d/scene/ViewFocus';

/** How wide the leaves over each are seen through (mm); wide enough to see a hole aslant. */
const BARE_MM = { ant: 8, prey: 13, food: 11, works: 30 } as const;

/** What crawls in the garden: its last two snapshots. */
type Crawlers = Pick<SnapshotBuffer, 'previous' | 'current'>;

/**
 * Tells the fallen leaves what they are to be seen through for (M7-05): the ants, the insects,
 * the food, the depots and the second way out (M8) near the place looked at. Allocates nothing.
 */
export class GrassOpener {
  readonly field = new PartingField();
  readonly #ants: Crawlers;
  readonly #prey: Crawlers | null;
  #food: FoodInfo | null = null;
  #works: WorksInfo | null = null;

  constructor(ants: Crawlers, prey: Crawlers | null) {
    this.#ants = ants;
    this.#prey = prey;
  }

  /** The food lying there and the earthworks now, asked for a few times a second. */
  sync(food: FoodInfo | null, works: WorksInfo | null): void {
    this.#food = food;
    this.#works = works;
  }

  /** Once per frame: `blend` as the ants are drawn, the camera's `focus`. */
  update(blend: number, focus: ViewFocus): void {
    const { field } = this;
    field.begin(focus);
    if (field.near <= 0) return;
    this.#openFor(this.#ants, blend, BARE_MM.ant);
    if (this.#prey) this.#openFor(this.#prey, blend, BARE_MM.prey);
    for (const { x, z } of this.#food?.items ?? []) field.open(x, z, BARE_MM.food);
    const door = this.#works?.secondEntrance;
    if (door) field.open(door.x, door.z, BARE_MM.works);
    for (const { x, z } of this.#works?.depots ?? []) field.open(x, z, BARE_MM.works);
  }

  /** Once per frame instead, when the camera is an ant's eye with her feet at `at`. */
  updateAtEye(at: { readonly x: number; readonly y: number; readonly z: number }): void {
    this.field.beginAmong(at);
  }

  /** Bares all of `crawlers` outside. */
  #openFor(crawlers: Crawlers, blend: number, bareMm: number): void {
    const { previous, current } = crawlers;
    for (let slot = 0; slot < current.antCount; slot++) {
      if (current.antVisual[slot * SNAPSHOT_VISUAL_BYTES] !== REGION_SURFACE) continue;
      const o = slot * SNAPSHOT_POSE_FLOATS;
      // A slot that held another ant, or one still in the nest, has no way here to blend.
      const same =
        slot < previous.antCount &&
        previous.antGen[slot] === current.antGen[slot] &&
        previous.antVisual[slot * SNAPSHOT_VISUAL_BYTES] === REGION_SURFACE;
      const t = same ? blend : 1;
      const x = mix(previous.antPose[o] ?? 0, current.antPose[o] ?? 0, t);
      const z = mix(previous.antPose[o + 2] ?? 0, current.antPose[o + 2] ?? 0, t);
      this.field.open(x, z, bareMm);
    }
  }
}

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}
