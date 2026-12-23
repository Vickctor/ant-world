import type { SelectionController } from '@application/controllers/SelectionController';
import type { FoodInfo } from '@application/SimulationPort';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { SNAPSHOT_POSE_FLOATS, SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import { REGION_SURFACE } from '@domain/world/Region';
import { type Opening, PartingField } from '@view3d/garden/partingField';
import type { ViewFocus } from '@view3d/scene/ViewFocus';

const OPENINGS = {
  ant: { radiusMm: 15, bareMm: 8 },
  /** The ant whose card is open: a clearing of its own. */
  picked: { radiusMm: 34, bareMm: 13 },
  prey: { radiusMm: 22, bareMm: 13 },
  food: { radiusMm: 18, bareMm: 11 },
  /** The one the player looks out of (M9-02): she pushes the blades aside with her head. */
  eye: { radiusMm: 16, bareMm: 1 },
} as const satisfies Record<string, Opening>;
/** The clearing round a picked ant opens in this long, and closes when it is let go (s). */
const OPEN_S = 0.4;

/** What crawls in the garden: its last two snapshots. */
type Crawlers = Pick<SnapshotBuffer, 'previous' | 'current'>;

/**
 * Tells the grass and the fallen leaves what they are to give way to (M7-05): the ants, most of
 * all the picked one, the insects and the food near the place looked at. Allocates nothing.
 */
export class GrassOpener {
  readonly field = new PartingField();
  readonly #ants: Crawlers;
  readonly #prey: Crawlers | null;
  readonly #selection: Pick<SelectionController, 'selected'>;
  #food: FoodInfo | null = null;
  #picked: number | null = null;
  #opened = 0;

  constructor(
    ants: Crawlers,
    prey: Crawlers | null,
    selection: Pick<SelectionController, 'selected'>,
  ) {
    this.#ants = ants;
    this.#prey = prey;
    this.#selection = selection;
  }

  /** The food lying there now, asked for a few times a second. */
  sync(food: FoodInfo | null): void {
    this.#food = food;
  }

  /** Once per frame: `blend` as the ants are drawn, the camera's `eye` and `focus`. */
  update(
    dt: number,
    blend: number,
    eye: { readonly x: number; readonly y: number; readonly z: number },
    focus: ViewFocus,
  ): void {
    const { field } = this;
    const { selected } = this.#selection;
    if (selected !== null && selected !== this.#picked) {
      this.#picked = selected;
      this.#opened = 0;
    }
    const step = selected === null ? -dt / OPEN_S : dt / OPEN_S;
    this.#opened = Math.min(1, Math.max(0, this.#opened + step));
    if (this.#opened === 0) this.#picked = selected;
    field.begin(focus, eye.x, eye.y, eye.z);
    if (field.near <= 0) return;
    this.#openFor(this.#ants, blend, OPENINGS.ant, this.#picked);
    if (this.#prey) this.#openFor(this.#prey, blend, OPENINGS.prey, null);
    for (const { x, z } of this.#food?.items ?? []) field.open(x, z, OPENINGS.food);
  }

  /** Once per frame instead, when the camera is an ant's eye with her feet at `at`. */
  updateAtEye(at: { readonly x: number; readonly y: number; readonly z: number }): void {
    this.field.beginAmong(at);
    this.field.open(at.x, at.z, OPENINGS.eye);
  }

  /** Opens the grass round all of `crawlers` outside, wider round the one that is `picked`. */
  #openFor(crawlers: Crawlers, blend: number, opening: Opening, picked: number | null): void {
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
      this.field.open(x, z, opening);
      if (picked !== null && current.antId[slot] === picked) {
        this.field.open(x, z, OPENINGS.picked, this.#opened);
      }
    }
  }
}

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}
