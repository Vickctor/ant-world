import type { PreyController } from '@application/controllers/PreyController';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { SNAPSHOT_POSE_FLOATS } from '@domain/sim/RenderSnapshot';
import { REGION_SURFACE } from '@domain/world/Region';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { ANT_LOOK_ROWS } from '@view3d/crowd/antColors';
import type { CrowdLodOptions } from '@view3d/crowd/CrowdLod';
import { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import {
  type DataTexture,
  Group,
  type PerspectiveCamera,
  Quaternion,
  Vector3,
} from '@view3d/gfx/three';
import type { PickTarget } from '@view3d/picking/pickInstance';
import { SelectionHighlight } from '@view3d/picking/SelectionHighlight';
import type { GardenCameraRig } from '@view3d/scene/GardenCameraRig';

/** The camera goes to an insect this long, this close (mm), closing this share a second. */
const LEAD_S = 1.6;
const LEAD_MM = 190;
const LEAD_PER_S = 5;
/** It looks down on it steeply: from the side the grass hides it. */
const LEAD_PITCH = 1.35;

/** The insects' models, in the snapshot's order (PREY_KINDS). */
const PREY_ASSETS = [
  'prey_beetle',
  'prey_nymph',
  'prey_larva',
  'prey_caterpillar',
  'prey_spider',
] as const;

/** An insect is hit within this many pixels of its centre, or on its drawn body (mm). */
const PICK_RADIUS_PX = 14;
const BODY_RADIUS_MM = 3;

/**
 * The garden's living insects (MS-08, ADR-0065): a crowd for each kind, drawn like the ants
 * from a snapshot of their own, and the ring round the picked one.
 */
export class PreyLayer {
  readonly object = new Group();
  readonly #snapshots: SnapshotBuffer;
  readonly #picked: PreyController;
  readonly #crowds: readonly RegionCrowd[];
  readonly #ring = new SelectionHighlight();
  readonly #position = new Vector3();
  /** Seconds the camera has been going to the insect to show. */
  #ledS = 0;
  readonly #quaternion = new Quaternion();
  readonly #target: { -readonly [K in keyof PickTarget]: PickTarget[K] } = {
    ndcX: 0,
    ndcY: 0,
    widthPx: 1,
    heightPx: 1,
    minRadiusPx: PICK_RADIUS_PX,
    bodyRadiusMm: BODY_RADIUS_MM,
  };

  constructor(
    loader: AssetLoader,
    colors: DataTexture,
    snapshots: SnapshotBuffer,
    picked: PreyController,
    lod: CrowdLodOptions,
  ) {
    this.#snapshots = snapshots;
    this.#picked = picked;
    this.#crowds = PREY_ASSETS.map(
      (id, kind) =>
        new RegionCrowd(loader, id, colors, {
          region: REGION_SURFACE,
          capacity: snapshots.current.antId.length,
          casteScales: PREY_ASSETS.map((_, k) => (k === kind ? 1 : 0)),
          lookRow: ANT_LOOK_ROWS[id],
          lod,
        }),
    );
    this.object.name = 'Prey';
    this.object.add(...this.#crowds.map((crowd) => crowd.object), this.#ring.object);
  }

  /** The id of the insect drawn under (ndcX, ndcY), or −1. */
  pick(camera: PerspectiveCamera, ndcX: number, ndcY: number, heightPx: number): number {
    const target = this.#target;
    target.ndcX = ndcX;
    target.ndcY = ndcY;
    target.heightPx = heightPx;
    target.widthPx = heightPx * camera.aspect;
    let best = -1;
    let bestPx = Number.POSITIVE_INFINITY;
    for (const crowd of this.#crowds) {
      const id = crowd.pick(camera, target);
      if (id < 0 || crowd.pickedPx >= bestPx) continue;
      best = id;
      bestPx = crowd.pickedPx;
    }
    return best;
  }

  /** Per frame while the garden is in sight; `alpha`: between the last two snapshots. */
  update(alpha: number, dt: number, camera: PerspectiveCamera, heightPx: number): void {
    const { previous, current } = this.#snapshots;
    for (const crowd of this.#crowds) crowd.update(previous, current, alpha, dt, camera, heightPx);
    this.#showRing(dt);
  }

  /** Moves the garden's camera to the insect the player asked to see (MS-11), once. */
  lead(rig: GardenCameraRig, dt: number): void {
    const id = this.#picked.toShow;
    if (id === null) return;
    const fraction = 1 - Math.exp(-LEAD_PER_S * dt);
    this.#ledS += dt;
    if (!this.#locate(id) || this.#ledS > LEAD_S) {
      this.#ledS = 0;
      this.#picked.shown();
      return;
    }
    rig.focusToward(this.#position.x, this.#position.z, fraction);
    rig.orbit(0, (LEAD_PITCH - rig.pose.pitch) * fraction);
    if (rig.pose.distance > LEAD_MM) rig.distanceToward(LEAD_MM, fraction);
  }

  /** The world place of insect `id` into `#position`, drawn or not; false when it is gone. */
  #locate(id: number): boolean {
    const { antId, antCount, antPose } = this.#snapshots.current;
    const slot = antId.indexOf(id);
    if (slot < 0 || slot >= antCount) return false;
    const p = slot * SNAPSHOT_POSE_FLOATS;
    const crowd = this.#crowds[0];
    crowd?.toWorld(antPose[p] ?? 0, antPose[p + 1] ?? 0, antPose[p + 2] ?? 0, this.#position);
    return true;
  }

  dispose(): void {
    for (const crowd of this.#crowds) crowd.dispose();
    this.#ring.dispose();
  }

  #showRing(dt: number): void {
    const id = this.#picked.opened;
    let scale = -1;
    if (id !== null) {
      for (const crowd of this.#crowds) {
        scale = crowd.poseOf(id, this.#position, this.#quaternion);
        if (scale >= 0) break;
      }
    }
    if (scale < 0) this.#ring.hide();
    else this.#ring.show(this.#position, this.#quaternion, scale, dt);
  }
}
