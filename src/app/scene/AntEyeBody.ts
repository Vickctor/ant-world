import {
  ANT_CLIP_IDLE,
  ANT_CLIP_WALK,
  SNAPSHOT_POSE_FLOATS,
  SnapshotBuffer,
} from '@application/SnapshotBuffer';
import { REGION_SURFACE } from '@domain/world/Region';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { Euler, type Object3D, type PerspectiveCamera, Quaternion } from '@view3d/gfx/three';
import type { AntEyeBodyPose } from '@view3d/scene/AntEyeRig';
import type { CrowdMaker } from './regionCrowds';

/** She stops stepping only after standing this long (s): the keys move her between frames. */
const STILL_S = 0.12;
const MOVED_MM = 0.001;

/**
 * The ant the camera is in or behind (M9-01, ADR-0124): a crowd of one, drawn like the others
 * and fed its own snapshot, for the model knows nothing of her yet.
 */
export class AntEyeBody {
  readonly #crowd: RegionCrowd;
  readonly #snapshots = new SnapshotBuffer(1);
  readonly #euler = new Euler();
  readonly #turn = new Quaternion();
  #x = 0;
  #z = 0;
  #stillS = STILL_S;

  constructor(crowd: CrowdMaker) {
    this.#crowd = crowd(REGION_SURFACE, false, true);
    this.#snapshots.current.antCount = 1;
    this.#snapshots.current.antVisual[0] = REGION_SURFACE;
  }

  get object(): Object3D {
    return this.#crowd.object;
  }

  /** Puts her at `pose`, for a frame seen by `camera`. */
  update(pose: AntEyeBodyPose, dt: number, camera: PerspectiveCamera, heightPx: number): void {
    const { current } = this.#snapshots;
    const moved = Math.hypot(pose.x - this.#x, pose.z - this.#z) > MOVED_MM;
    this.#stillS = moved ? 0 : this.#stillS + dt;
    this.#x = pose.x;
    this.#z = pose.z;
    // The model looks along +z, a camera along −z.
    this.#turn.setFromEuler(this.#euler.set(-pose.pitch, pose.yaw + Math.PI, pose.roll, 'YXZ'));
    const at = current.antPose;
    at[0] = pose.x;
    at[1] = pose.y;
    at[2] = pose.z;
    this.#turn.toArray(at, SNAPSHOT_POSE_FLOATS - 4);
    current.antVisual[2] = this.#stillS < STILL_S ? ANT_CLIP_WALK : ANT_CLIP_IDLE;
    this.#crowd.update(current, current, 1, dt, camera, heightPx);
  }

  dispose(): void {
    this.#crowd.dispose();
  }
}
