import {
  ANT_CLIP_IDLE,
  ANT_CLIP_WALK,
  SNAPSHOT_POSE_FLOATS,
  SnapshotBuffer,
} from '@application/SnapshotBuffer';
import { REGION_SURFACE } from '@domain/world/Region';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { Euler, Group, type PerspectiveCamera, Quaternion } from '@view3d/gfx/three';
import type { AntEyeBodyPose, AntEyeRig } from '@view3d/scene/AntEyeRig';
import { EyeFeelersView } from '@view3d/scene/EyeFeelersView';
import type { CrowdMaker } from './regionCrowds';

/** She stops stepping only after standing this long (s): the keys move her between frames. */
const STILL_S = 0.12;
const MOVED_MM = 0.001;
/** Farther in a frame than this (mm) she was put there, not walked. */
const JUMP_MM = 10;
/** Seconds the bobbing takes to come and go. */
const STRIDE_S = 0.2;

/** Nearer behind her than this (mm) the camera is in her: only her antennae and jaws show. */
const INSIDE_MM = 1.5;
/** At each step the eye goes up and down (mm) and leans (radians) by this much. */
const BOB = { upMm: 0.022, lean: 0.006, stepsPerMm: 1.1 } as const;

/**
 * The ant the camera is in or behind (M9-01, ADR-0124). From behind, a crowd of one, drawn like
 * the others and fed its own snapshot, for the model knows nothing of her yet; from her eye,
 * what she sees of herself.
 */
export class AntEyeBody {
  readonly object = new Group();
  readonly #crowd: RegionCrowd;
  readonly #feelers = new EyeFeelersView();
  readonly #snapshots = new SnapshotBuffer(1);
  readonly #euler = new Euler();
  readonly #turn = new Quaternion();
  #x = 0;
  #z = 0;
  #stillS = STILL_S;
  #steps = 0;
  #stride = 0;

  constructor(crowd: CrowdMaker) {
    this.#crowd = crowd(REGION_SURFACE, false, true);
    this.#snapshots.current.antCount = 1;
    this.#snapshots.current.antVisual[0] = REGION_SURFACE;
    this.object.add(this.#crowd.object, this.#feelers.object);
  }

  /** Before a frame seen by `camera`, which `rig` has placed. */
  update(rig: AntEyeRig, dt: number, camera: PerspectiveCamera, heightPx: number): void {
    const { body } = rig;
    const moved = Math.hypot(body.x - this.#x, body.z - this.#z);
    this.#stillS = moved > MOVED_MM ? 0 : this.#stillS + dt;
    this.#x = body.x;
    this.#z = body.z;
    const walking = this.#stillS < STILL_S;
    const inside = rig.behindMm < INSIDE_MM;
    this.#crowd.object.visible = !inside;
    this.#feelers.object.visible = inside;
    if (inside) {
      this.#bob(camera, moved < JUMP_MM ? moved : 0, walking, dt);
      this.#feelers.update(camera, rig.look, walking, dt);
    } else this.#stand(body, walking, dt, camera, heightPx);
  }

  dispose(): void {
    this.#crowd.dispose();
    this.#feelers.dispose();
  }

  /** Her steps, felt in the picture. */
  #bob(camera: PerspectiveCamera, movedMm: number, walking: boolean, dt: number): void {
    this.#steps += movedMm * BOB.stepsPerMm;
    this.#stride += ((walking ? 1 : 0) - this.#stride) * Math.min(1, dt / STRIDE_S);
    camera.position.y += Math.sin(this.#steps * 2) * BOB.upMm * this.#stride;
    camera.rotation.z = Math.sin(this.#steps) * BOB.lean * this.#stride;
    camera.updateMatrixWorld();
  }

  #stand(
    pose: AntEyeBodyPose,
    walking: boolean,
    dt: number,
    camera: PerspectiveCamera,
    heightPx: number,
  ): void {
    const { current } = this.#snapshots;
    // The model looks along +z, a camera along −z.
    this.#turn.setFromEuler(this.#euler.set(-pose.pitch, pose.yaw + Math.PI, pose.roll, 'YXZ'));
    const at = current.antPose;
    at[0] = pose.x;
    at[1] = pose.y;
    at[2] = pose.z;
    this.#turn.toArray(at, SNAPSHOT_POSE_FLOATS - 4);
    current.antVisual[2] = walking ? ANT_CLIP_WALK : ANT_CLIP_IDLE;
    this.#crowd.update(current, current, 1, dt, camera, heightPx);
  }
}
