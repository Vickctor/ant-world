import {
  ANT_CLIP_CARRY_WALK,
  ANT_CLIP_IDLE,
  ANT_CLIP_WALK,
  SNAPSHOT_VISUAL_BYTES,
  SnapshotBuffer,
} from '@application/SnapshotBuffer';
import { ANT_TOUCH } from '@content/balance/antTouch';
import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import { REGION_SURFACE } from '@domain/world/Region';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { Group, type PerspectiveCamera, Quaternion, Vector3 } from '@view3d/gfx/three';
import type { AntEyeBodyPose, AntEyeRig } from '@view3d/scene/AntEyeRig';
import { EyeFeelersView } from '@view3d/scene/EyeFeelersView';
import { EyeGesture } from '@view3d/scene/EyeGesture';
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
 * Seen from behind (M9-08): her antennae reach down and tap, her jaws open (radians), her head
 * nods (radians) and she lunges (mm) at a bite.
 */
const GESTURE = { out: 0.22, tap: 0.34, jaws: 0.85, nod: 0.2, lungeMm: 0.45 } as const;
const RIGHT = new Vector3(1, 0, 0);

/**
 * The ant the camera is in or behind (M9-01, ADR-0124). From behind, a crowd of one, drawn like
 * the others and fed its own snapshot, for she moves five times as often as they; from her eye,
 * what she sees of herself.
 */
export class AntEyeBody {
  readonly object = new Group();
  readonly #crowd: RegionCrowd;
  readonly #feelers = new EyeFeelersView();
  readonly #snapshots = new SnapshotBuffer(1);
  readonly #at = new Vector3();
  readonly #ahead = new Vector3();
  readonly #turn = new Quaternion();
  readonly #nod = new Quaternion();
  /** The colony's ant she is, for her looks and her load; −1: none of them. */
  id = -1;
  /** Her steps are not felt (the player's setting). */
  calm = false;
  /** The camera is not in her yet: she is seen from outside. */
  arriving = false;
  /** What the player does with her antennae and jaws (M9-08). */
  readonly gesture = new EyeGesture(ANT_TOUCH);
  /** The clip of her work, or null: she does none. */
  busy: number | null = null;
  #stillS = STILL_S;
  #steps = 0;
  #stride = 0;

  constructor(crowd: CrowdMaker) {
    this.#crowd = crowd(REGION_SURFACE, false, true);
    this.#snapshots.current.antCount = 1;
    this.#snapshots.current.antVisual[0] = REGION_SURFACE;
    this.object.add(this.#crowd.object, this.#feelers.object);
  }

  /** Before a frame seen by `camera`, which `rig` has placed; `colony`: the ants' snapshot. */
  update(
    rig: AntEyeRig,
    colony: RenderSnapshot,
    dt: number,
    camera: PerspectiveCamera,
    heightPx: number,
  ): void {
    const { body } = rig;
    const moved = body.at.distanceTo(this.#at);
    this.#stillS = moved > MOVED_MM ? 0 : this.#stillS + dt;
    this.#at.copy(body.at);
    const walking = this.#stillS < STILL_S;
    const inside = rig.behindMm < INSIDE_MM && !this.arriving;
    this.#crowd.object.visible = !inside;
    this.#feelers.object.visible = inside;
    if (inside) {
      if (!this.calm) this.#bob(camera, moved < JUMP_MM ? moved : 0, walking, dt);
      this.#feelers.update(camera, rig.angles, walking, this.busy !== null, this.gesture, dt);
    } else this.#stand(body, colony, walking, dt, camera, heightPx);
  }

  dispose(): void {
    this.#crowd.dispose();
    this.#feelers.dispose();
  }

  /** Her steps, felt in the picture. */
  #bob(camera: PerspectiveCamera, movedMm: number, walking: boolean, dt: number): void {
    this.#steps += movedMm * BOB.stepsPerMm;
    this.#stride += ((walking ? 1 : 0) - this.#stride) * Math.min(1, dt / STRIDE_S);
    camera.translateY(Math.sin(this.#steps * 2) * BOB.upMm * this.#stride);
    camera.rotateZ(Math.sin(this.#steps) * BOB.lean * this.#stride);
    camera.updateMatrixWorld();
  }

  #stand(
    pose: AntEyeBodyPose,
    colony: RenderSnapshot,
    walking: boolean,
    dt: number,
    camera: PerspectiveCamera,
    heightPx: number,
  ): void {
    const { current } = this.#snapshots;
    const { gesture } = this;
    const out = gesture.reach * GESTURE.out;
    this.#crowd.gesture(
      out + gesture.tap(1) * GESTURE.tap,
      out + gesture.tap(-1) * GESTURE.tap,
      gesture.jaws * GESTURE.jaws,
    );
    // A bite throws her forward and down a little.
    const lunge = this.calm ? 0 : gesture.lunge;
    this.#turn.copy(pose.turn).multiply(this.#nod.setFromAxisAngle(RIGHT, lunge * GESTURE.nod));
    this.#turn.toArray(current.antPose, 3);
    const ahead = this.#ahead.set(0, 0, lunge * GESTURE.lungeMm).applyQuaternion(pose.turn);
    ahead.add(pose.at).toArray(current.antPose, 0);
    const loaded = this.#dress(current, colony);
    const walk = loaded ? ANT_CLIP_CARRY_WALK : ANT_CLIP_WALK;
    current.antVisual[2] = walking ? walk : (this.busy ?? ANT_CLIP_IDLE);
    this.#crowd.update(current, current, 1, dt, camera, heightPx);
  }

  /** Her caste, her size and what she carries, as the colony's snapshot has her; whether loaded. */
  #dress(own: RenderSnapshot, colony: RenderSnapshot): boolean {
    if (this.id < 0) return false;
    let i = 0;
    while (i < colony.antCount && colony.antId[i] !== this.id) i++;
    if (i >= colony.antCount) return false;
    own.antId[0] = this.id;
    const v = i * SNAPSHOT_VISUAL_BYTES;
    own.antVisual[1] = colony.antVisual[v + 1] ?? 0;
    own.antVisual[3] = colony.antVisual[v + 3] ?? 0;
    own.antCrop[0] = colony.antCrop[i] ?? 0;
    return own.antVisual[3] !== 0 || own.antCrop[0] !== 0;
  }
}
