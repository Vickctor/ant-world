import type { ChambersInfo } from '@application/chamberInfo';
import type { ChamberController } from '@application/controllers/ChamberController';
import type { ScreenAnchor } from '@application/ScreenAnchor';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { type PerspectiveCamera, Vector3 } from '@view3d/gfx/three';
import type { SliceCameraRig } from '@view3d/scene/SliceCameraRig';

/** Chambers are dug slowly: where they are is asked for this often (s). */
const POLL_S = 0.25;
/** A sign's half width and its height by how many gauges it has (px, `ChamberSigns.module.css`). */
const SIGN = { halfPx: 36, leastPx: 26, rowPx: 14, edgePx: 6, gapPx: 4 } as const;
/** The camera goes to the chamber asked for: the share of the way a second, for how long, how near. */
const LEAD = { perS: 6, forS: 0.9, zoom: 2.2 } as const;

/** What it needs of the scene. */
export interface SignedNest {
  readonly camera: PerspectiveCamera;
  readonly rig: Pick<SliceCameraRig, 'focusToward' | 'zoomToward'>;
  /** The nest is in sight, square on: no switch under way, and nobody looks from an ant's eye. */
  readonly shown: boolean;
}

interface Signed {
  readonly id: number;
  readonly anchor: ScreenAnchor;
  /** The top of the chamber and its middle on the cut face (world mm). */
  readonly x: number;
  readonly topY: number;
  readonly y: number;
  readonly rows: number;
  xPx: number;
  yPx: number;
}

/**
 * Puts the signs over the nest's chambers (M8-22), tells which one is under the pointer, and
 * takes the camera to the chamber the player asked for on the nest's page.
 */
export class ChamberSignPlacer {
  readonly #controller: ChamberController | undefined;
  readonly #chambers: () => ChambersInfo | null;
  #signs: readonly Signed[] = [];
  #heightPx = 1;
  #widthPx = 1;
  #waitS = POLL_S;
  #ledS = 0;
  #shown = false;
  readonly #at = new Vector3();

  constructor(controller: ChamberController | undefined, chambers: () => ChambersInfo | null) {
    this.#controller = controller;
    this.#chambers = chambers;
  }

  resize(widthPx: number, heightPx: number): void {
    this.#widthPx = Math.max(1, widthPx);
    this.#heightPx = Math.max(1, heightPx);
  }

  /** Per frame, once the camera stands. */
  frame(dtS: number, nest: SignedNest): void {
    if (!nest.shown) {
      if (this.#shown) for (const { anchor } of this.#signs) anchor.hide();
      this.#shown = false;
      return;
    }
    this.#shown = true;
    this.#waitS += dtS;
    if (this.#waitS >= POLL_S) this.#look();
    this.#lead(dtS, nest.rig);
    nest.camera.updateMatrixWorld();
    for (const sign of this.#signs) {
      this.#at.set(sign.x, sign.topY, 0).project(nest.camera);
      sign.xPx = ((this.#at.x + 1) * this.#widthPx) / 2;
      sign.yPx = ((1 - this.#at.y) * this.#heightPx) / 2;
      sign.anchor.place(sign.xPx, sign.yPx);
    }
  }

  /** The chamber whose sign is at (ndcX, ndcY), or null; `reach`: a finger hits from farther. */
  pick(ndcX: number, ndcY: number, reach = 1): number | null {
    if (!this.#shown) return null;
    const x = ((ndcX + 1) * this.#widthPx) / 2;
    const y = ((1 - ndcY) * this.#heightPx) / 2;
    const slack = (reach - 1) * SIGN.gapPx;
    for (const { id, rows, xPx, yPx } of this.#signs) {
      if (!this.#controller?.hasSign(id)) continue;
      const height = Math.max(SIGN.leastPx, rows * SIGN.rowPx + SIGN.edgePx);
      const up = yPx - y;
      if (Math.abs(x - xPx) > SIGN.halfPx + slack) continue;
      if (up >= -slack && up <= SIGN.gapPx + height + slack) return id;
    }
    return null;
  }

  #look(): void {
    this.#waitS = 0;
    const controller = this.#controller;
    if (!controller) return;
    const { voxelMm, widthVoxels } = NEST_SLICE;
    this.#signs = (this.#chambers()?.chambers ?? []).map((chamber) => ({
      id: chamber.id,
      anchor: controller.signs.of(chamber.id),
      x: (chamber.x + 0.5 - widthVoxels / 2) * voxelMm,
      y: (chamber.y + 0.5) * voxelMm,
      topY: (chamber.y + chamber.radiusY + 1) * voxelMm,
      rows: chamber.food ? 2 + (chamber.young ? 1 : 0) : 1,
      xPx: 0,
      yPx: 0,
    }));
  }

  /** Moves the camera towards the chamber asked for, for a moment. */
  #lead(dtS: number, rig: SignedNest['rig']): void {
    const id = this.#controller?.toShow ?? null;
    if (id === null) return;
    const sign = this.#signs.find((one) => one.id === id);
    this.#ledS += dtS;
    if (!sign || this.#ledS > LEAD.forS) {
      this.#ledS = 0;
      this.#controller?.shown();
      return;
    }
    const fraction = 1 - Math.exp(-LEAD.perS * dtS);
    rig.focusToward(sign.x, sign.y, fraction);
    rig.zoomToward(LEAD.zoom, fraction);
  }
}
