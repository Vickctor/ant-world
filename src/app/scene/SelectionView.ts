import type { SelectionController } from '@application/controllers/SelectionController';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import { REGION_NEST } from '@domain/world/Region';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { type PerspectiveCamera, Quaternion, Vector3 } from '@view3d/gfx/three';
import type { PickTarget } from '@view3d/picking/pickInstance';
import { SelectionHighlight } from '@view3d/picking/SelectionHighlight';
import type { CameraDirector } from '@view3d/scene/CameraDirector';
import type { CameraRig } from '@view3d/scene/CameraRig';
import type { GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import type { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import type { SceneView, ViewSwitcher } from '@view3d/scene/ViewSwitcher';

/** An ant is hit within this many pixels of its centre, however small (ARCHITECTURE.md). */
const PICK_RADIUS_PX = 14;
/** Half a worker's length (mm): closer in, the whole drawn body counts as a hit. */
const BODY_RADIUS_MM = 3;
/** The camera closes this share of the gap to the followed ant per second (exponential). */
const FOLLOW_PER_S = 5;
/** After a pick the camera also moves in, for this long, unless the player zooms. */
const FRAMING_S = 1.2;
/** How close the camera comes to a picked ant: garden distance (mm), slice zoom. */
const FRAME_GARDEN_MM = 160;
const FRAME_SLICE_ZOOM = 3;

export interface SelectionViewParts {
  readonly selection: SelectionController;
  readonly ants: SnapshotBuffer;
  /** The crowds drawn in each view (the slice's queen has her own, M2-01). */
  readonly crowds: Readonly<Record<SceneView, readonly RegionCrowd[]>>;
  readonly switcher: ViewSwitcher;
  readonly director: CameraDirector;
  readonly garden: GardenCameraRig;
  readonly slice: SliceCameraRig;
  readonly camera: PerspectiveCamera;
  /** The canvas height in pixels. */
  readonly viewportHeight: () => number;
}

/**
 * The picked ant in the 3D view (M1-03, ADR-0021): picking under the pointer, its ring, and
 * the camera that follows it. Following keeps the ant in the middle, switches the view when
 * it walks through the entrance, and moves in after a pick or a switch. Dragging the view
 * lets go of it; zooming and turning do not.
 */
export class SelectionView {
  readonly highlight = new SelectionHighlight();
  /** The player's gestures: the director's, but a drag stops following. */
  readonly cameraRig: CameraRig;
  readonly #parts: SelectionViewParts;
  readonly #position = new Vector3();
  readonly #quaternion = new Quaternion();
  readonly #target: { -readonly [K in keyof PickTarget]: PickTarget[K] } = {
    ndcX: 0,
    ndcY: 0,
    widthPx: 1,
    heightPx: 1,
    minRadiusPx: PICK_RADIUS_PX,
    bodyRadiusMm: BODY_RADIUS_MM,
  };
  #framing = 0;
  #lastPicked: number | null = null;

  constructor(parts: SelectionViewParts) {
    this.#parts = parts;
    const { director, selection } = parts;
    this.cameraRig = {
      orbit: (yaw, pitch) => director.orbit(yaw, pitch),
      pan: (dx, dy, height) => {
        this.#framing = 0;
        selection.stopFollowing();
        director.pan(dx, dy, height);
      },
      zoom: (steps) => {
        this.#framing = 0;
        director.zoom(steps);
      },
      apply: (camera) => director.apply(camera),
    };
  }

  /** The id of the ant drawn under (ndcX, ndcY) in the visible view, or −1. */
  pick(ndcX: number, ndcY: number): number {
    const { switcher, crowds, camera, viewportHeight } = this.#parts;
    if (switcher.switching) return -1;
    const target = this.#target;
    target.ndcX = ndcX;
    target.ndcY = ndcY;
    target.heightPx = viewportHeight();
    target.widthPx = target.heightPx * camera.aspect;
    let best = -1;
    let bestPx = Number.POSITIVE_INFINITY;
    for (const crowd of crowds[switcher.visible]) {
      const id = crowd.pick(camera, target);
      if (id >= 0 && crowd.pickedPx < bestPx) {
        best = id;
        bestPx = crowd.pickedPx;
      }
    }
    return best;
  }

  /** Per frame, after the crowds are written: the ring, and the camera on the ant. */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  update(dtSeconds: number): void {
    const { selection, switcher, director } = this.#parts;
    const id = selection.selected;
    director.following = id !== null && selection.following;
    if (id !== this.#lastPicked) {
      this.#lastPicked = id;
      this.#framing = id === null ? 0 : FRAMING_S;
    }
    if (id === null) {
      this.highlight.hide();
      return;
    }
    const region = this.#regionOf(id);
    if (region < 0) {
      // The ant is gone.
      this.highlight.hide();
      selection.clear();
      return;
    }
    let scale = -1;
    for (const crowd of this.#parts.crowds[switcher.visible]) {
      scale = crowd.poseOf(id, this.#position, this.#quaternion);
      if (scale >= 0) break;
    }
    if (scale < 0) {
      this.highlight.hide();
    } else {
      this.highlight.show(this.#position, this.#quaternion, scale, dtSeconds);
    }
    if (!selection.following || switcher.switching) return;
    const view: SceneView = region === REGION_NEST ? 'slice' : 'garden';
    if (view !== switcher.active) {
      // Through the entrance with the ant; on arrival the camera moves in on it again.
      switcher.show(view);
      this.#framing = FRAMING_S;
    } else if (scale >= 0) {
      this.#follow(view, dtSeconds);
    }
  }

  dispose(): void {
    this.highlight.dispose();
  }

  #follow(view: SceneView, dtSeconds: number): void {
    const fraction = 1 - Math.exp(-FOLLOW_PER_S * dtSeconds);
    const framing = this.#framing > 0;
    this.#framing = Math.max(0, this.#framing - dtSeconds);
    const p = this.#position;
    if (view === 'garden') {
      const rig = this.#parts.garden;
      rig.focusToward(p.x, p.z, fraction);
      if (framing && rig.pose.distance > FRAME_GARDEN_MM) {
        rig.distanceToward(FRAME_GARDEN_MM, fraction);
      }
    } else {
      const rig = this.#parts.slice;
      rig.focusToward(p.x, p.y, fraction);
      if (framing && rig.zoomFactor < FRAME_SLICE_ZOOM) {
        rig.zoomToward(FRAME_SLICE_ZOOM, fraction);
      }
    }
  }

  /** The region of ant `id` in the newest snapshot, or −1 when it is not there. */
  #regionOf(id: number): number {
    const snapshot = this.#parts.ants.current;
    for (let i = 0; i < snapshot.antCount; i++) {
      if (snapshot.antId[i] === id) return snapshot.antVisual[i * SNAPSHOT_VISUAL_BYTES] ?? -1;
    }
    return -1;
  }
}
