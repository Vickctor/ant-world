import { Bone, Group, Matrix4, Quaternion, Skeleton, Vector3 } from '../gfx/three';
import type { BirdPose } from './BirdPose';
import {
  BIRD,
  BONE,
  BONES,
  drawnHead,
  drawnNeck,
  type FlightFeather,
  NECK_FOLLOWS,
  NECK_TURNS,
  PRIMARIES,
  TAIL_FEATHERS,
  WING_FEATHERS,
  wingFeathers,
} from './birdBones';

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** The puffed body is this much rounder; the open beak and the fanned tail turn by this. */
const FLUFF = 0.13;
const BEAK_OPEN = 0.5;
const FAN = { folded: 0.05, open: 0.55 } as const;
/** The wing's hand lags behind its arm in a beat, by this share of it. */
const HAND_LAG = 0.45;
/** Drawn up, the feet are here from the hips (mm). */
const TUCKED = { y: -17, z: -20 } as const;
/** The head is carried here from the neck's root (mm). */
const CARRIED = { y: 11.5, z: 9 } as const;

/**
 * Lays the robin's bones by a `BirdPose` (MV-01). Every bone hangs on the one group that stands
 * where the bird does, so each is set in the bird's own space: feet at the origin, facing +z.
 * Allocates nothing once made.
 */
export class BirdRig {
  readonly object = new Group();
  readonly skeleton: Skeleton;
  readonly #bones: readonly Bone[];
  readonly #feathers = wingFeathers();
  readonly #body = new Quaternion();
  readonly #hips = new Vector3();
  readonly #head = new Quaternion();
  readonly #headAt = new Vector3();
  readonly #neckAt = new Vector3();
  readonly #tip = new Vector3();
  readonly #v = new Vector3();
  readonly #w = new Vector3();
  readonly #q = new Quaternion();
  readonly #p = new Quaternion();

  constructor() {
    this.#bones = Array.from({ length: BONES }, () => new Bone());
    this.object.add(...this.#bones);
    // The skin of the spine is drawn in the body's space; all else in its own bone's.
    const inverses = this.#bones.map((_, k) => {
      if (k === BONE.neck) return drawnNeck().invert();
      return k === BONE.head ? drawnHead().invert() : new Matrix4();
    });
    this.skeleton = new Skeleton([...this.#bones], inverses);
  }

  /** Where the tip of its beak is, in the scene (mm), into `out`. */
  beakTip(out: Vector3): Vector3 {
    const { x, z } = this.object.position;
    out
      .set(...BIRD.beakTip)
      .applyQuaternion(this.#head)
      .add(this.#headAt);
    return out
      .applyQuaternion(this.object.quaternion)
      .add(this.#v.set(x, this.object.position.y, z));
  }

  lay(pose: BirdPose): void {
    this.object.position.set(pose.x, pose.y, pose.z);
    this.object.quaternion.setFromAxisAngle(Y, pose.yaw);
    this.#hips.set(0, pose.lift, 0);
    this.#body.setFromAxisAngle(Z, pose.roll).multiply(this.#q.setFromAxisAngle(X, -pose.pitch));
    const body = this.#bone(BONE.body);
    body.position.copy(this.#hips);
    body.quaternion.copy(this.#body);
    const round = 1 + FLUFF * pose.fluff;
    body.scale.set(round, round, 1 + (round - 1) * 0.4);
    this.#layHead(pose);
    this.#layLeg(pose, 0);
    this.#layLeg(pose, 1);
    this.#layWing(pose, 0, pose.wingLeft);
    this.#layWing(pose, 1, pose.wingRight);
    this.#layTail(pose);
  }

  #bone(k: number): Bone {
    return this.#bones[k] as Bone;
  }

  /** `out`: a point of the body's space, in the bird's. */
  #onBody(at: readonly [number, number, number], out: Vector3): Vector3 {
    return out
      .set(...at)
      .applyQuaternion(this.#body)
      .add(this.#hips);
  }

  #layHead(pose: BirdPose): void {
    const head = this.#head;
    turned(pose.headYaw, pose.headPitch, pose.headRoll, head, this.#q);
    const neck = this.#onBody(BIRD.neck, this.#neckAt);
    const at = this.#headAt.copy(neck);
    // The head stays over the breast, and swings a little to where it looks.
    at.y += CARRIED.y + 2 * pose.headPitch;
    at.z += CARRIED.z * Math.cos(pose.headYaw * 0.5);
    at.x += CARRIED.z * 0.45 * Math.sin(pose.headYaw);
    if (pose.reach > 0) {
      const target = turned(pose.tipYaw, pose.tipPitch, 0, this.#p, this.#q);
      this.#tip.set(...BIRD.beakTip).applyQuaternion(target);
      const there = this.#w.set(pose.tipX, pose.tipY, pose.tipZ).sub(this.#tip);
      at.lerp(there, pose.reach);
      head.slerp(target, pose.reach);
    }
    const bone = this.#bone(BONE.head);
    bone.position.copy(at);
    bone.quaternion.copy(head);
    const middle = this.#bone(BONE.neck);
    middle.position.copy(neck).lerp(at, NECK_FOLLOWS);
    middle.quaternion.copy(this.#body).slerp(head, NECK_TURNS);
    this.#layFace(pose);
  }

  #layFace(pose: BirdPose): void {
    const jaw = this.#bone(BONE.jaw);
    jaw.position
      .set(...BIRD.jaw)
      .applyQuaternion(this.#head)
      .add(this.#headAt);
    jaw.quaternion.copy(this.#head).multiply(this.#q.setFromAxisAngle(X, pose.beak * BEAK_OPEN));
    const [ex, ey, ez] = BIRD.eye;
    for (let k = 0; k < 2; k++) {
      const lid = this.#bone(BONE.lid + k);
      lid.position
        .set(k === 0 ? ex : -ex, ey, ez)
        .applyQuaternion(this.#head)
        .add(this.#headAt);
      lid.quaternion.copy(this.#head);
      lid.scale.set(1, Math.max(0.001, pose.lids), 1);
    }
  }

  /** Two bones from the body to the foot, the heel bent back. */
  #layLeg(pose: BirdPose, side: 0 | 1): void {
    const sign = side === 0 ? 1 : -1;
    const [jx, jy, jz] = BIRD.legJoint;
    const joint = this.#v
      .set(sign * jx, jy, jz)
      .applyQuaternion(this.#body)
      .add(this.#hips);
    const foot = this.#w.set(sign * BIRD.footX, 1, 0);
    foot.y += (this.#hips.y + TUCKED.y - foot.y) * pose.tuck;
    foot.z += (TUCKED.z - foot.z) * pose.tuck;
    const [a, b] = [BIRD.tibiaMm, BIRD.tarsusMm];
    const [dy, dz] = [foot.y - joint.y, foot.z - joint.z];
    const reach = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, Math.hypot(dy, dz)));
    // In the side view: the way to the foot from straight down, and the thigh's angle to it.
    const way = Math.atan2(dz, -dy);
    const bend = Math.acos((a * a + reach * reach - b * b) / (2 * a * reach));
    const thigh = way - bend;
    const heelY = joint.y - Math.cos(thigh) * a;
    const heelZ = joint.z + Math.sin(thigh) * a;
    const shank = Math.atan2(foot.z - heelZ, heelY - foot.y);
    const [tibia, tarsus, toes] = [
      this.#bone(BONE.tibia + side),
      this.#bone(BONE.tarsus + side),
      this.#bone(BONE.foot + side),
    ];
    tibia.position.copy(joint);
    tibia.quaternion.setFromAxisAngle(X, -thigh);
    tarsus.position.set(foot.x, heelY, heelZ);
    tarsus.quaternion.setFromAxisAngle(X, -shank);
    toes.position.set(foot.x, foot.y - 1, foot.z);
    toes.quaternion.setFromAxisAngle(X, pose.tuck * 0.9);
  }

  #layWing(pose: BirdPose, side: 0 | 1, open: number): void {
    const [sx, sy, sz] = BIRD.shoulder;
    const flapping = open * pose.flap;
    for (let k = 0; k < WING_FEATHERS; k++) {
      const { folded, spread } = this.#feathers[k] as FlightFeather;
      const at = this.#v.copy(folded.at).lerp(spread.at, open);
      const turn = this.#q.copy(folded.turn).slerp(spread.turn, open);
      // The hand is behind the arm in its beat: down as the arm goes up.
      const out = k < PRIMARIES ? 1 - k / PRIMARIES : 0;
      const beat = this.#p.setFromAxisAngle(Z, flapping * (1 - HAND_LAG * out * 0.5));
      at.x -= sx;
      at.y -= sy;
      at.z -= sz;
      at.applyQuaternion(beat);
      turn.premultiply(beat);
      const swept = beat.setFromAxisAngle(Y, open * pose.sweep);
      at.applyQuaternion(swept);
      turn.premultiply(swept);
      at.x += sx;
      at.y += sy;
      at.z += sz;
      if (side === 1) {
        at.x = -at.x;
        turn.set(turn.x, -turn.y, -turn.z, turn.w);
      }
      const bone = this.#bone(BONE.wing + side * WING_FEATHERS + k);
      bone.position.copy(at).applyQuaternion(this.#body).add(this.#hips);
      bone.quaternion.copy(this.#body).multiply(turn);
    }
  }

  #layTail(pose: BirdPose): void {
    const half = (TAIL_FEATHERS - 1) / 2;
    const fan = FAN.folded + (FAN.open - FAN.folded) * pose.tailFan;
    const [x, y, z] = BIRD.tailRoot;
    for (let k = 0; k < TAIL_FEATHERS; k++) {
      // From the left to the right; the middle ones lie on top.
      const off = (half - k) / half;
      const bone = this.#bone(BONE.tail + k);
      bone.position
        .set(x + off * 2.6, y - Math.abs(off) * 0.9, z)
        .applyQuaternion(this.#body)
        .add(this.#hips);
      bone.quaternion
        .copy(this.#body)
        .multiply(this.#q.setFromAxisAngle(X, pose.tailPitch))
        .multiply(this.#p.setFromAxisAngle(Y, -off * fan));
    }
  }
}

/** Turned to the left by `yaw`, up by `pitch`, tilted by `roll`, into `out`. */
function turned(yaw: number, pitch: number, roll: number, out: Quaternion, spare: Quaternion) {
  out.setFromAxisAngle(Y, yaw);
  out.multiply(spare.setFromAxisAngle(X, -pitch));
  return out.multiply(spare.setFromAxisAngle(Z, roll));
}
