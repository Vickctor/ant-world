import {
  ANT_BONE_PARENTS,
  ANT_BONES,
  type AntBone,
  BONE_TABLE_BONES,
  BONE_TABLE_FRAMES,
  type BoneTableData,
  boneIndex,
  TEXELS_PER_BONE,
} from './antRig';
import { PLACEHOLDER_JOINTS } from './placeholderAnt';

/**
 * Bakes the placeholder ant's clips into a bone table, like `bake-anim.ts` will do for the
 * Blender asset: per frame and bone, the skinning transform (bind pose to animated pose) as a
 * rotation quaternion and a translation. Forward kinematics on the contract skeleton; the
 * bind pose has no rotations, so a bone's bind transform is just its joint position.
 *
 * Gait: alternating tripods (front-left, mid-right, hind-left against the rest), 55% of the
 * cycle on the ground. Every secondary motion uses whole harmonics of the cycle, so the
 * clips loop exactly.
 */

const WALK_FRAMES = 48; // 0.8 s at 60 Hz
const IDLE_FRAMES = 120; // 2 s
const STANCE = 0.55;
const SWEEP_RAD = 0.35;
const LIFT_RAD = 0.45;
const STRIDE_LENGTH_MM = 1.6;

type Quat = [number, number, number, number];
type Vec3 = [number, number, number];

/** Local rotation of every bone at cycle position `u` ∈ [0, 1). */
type PoseFunction = (u: number, out: Quat[]) => void;

export function bakePlaceholderClips(): BoneTableData {
  const texels = new Float32Array(BONE_TABLE_FRAMES * BONE_TABLE_BONES * TEXELS_PER_BONE * 4);
  // Unused frames and bone slots stay identity: quaternion (0, 0, 0, 1) in every rotation row.
  for (let bone = 0; bone < BONE_TABLE_BONES; bone++) {
    const row = bone * TEXELS_PER_BONE * BONE_TABLE_FRAMES * 4;
    for (let x = 0; x < BONE_TABLE_FRAMES; x++) {
      texels[row + x * 4 + 3] = 1;
    }
  }
  const walk = { start: 0, frames: WALK_FRAMES };
  const idle = { start: WALK_FRAMES, frames: IDLE_FRAMES };
  bakeClip(texels, walk.start, walk.frames, walkPose);
  bakeClip(texels, idle.start, idle.frames, idlePose);
  return { texels, clips: { walk, idle }, strideLengthMm: STRIDE_LENGTH_MM };
}

function bakeClip(texels: Float32Array, start: number, frames: number, pose: PoseFunction): void {
  const count = ANT_BONES.length;
  const local: Quat[] = Array.from({ length: count }, () => [0, 0, 0, 1]);
  const worldQ: Quat[] = Array.from({ length: count }, () => [0, 0, 0, 1]);
  const worldT: Vec3[] = Array.from({ length: count }, () => [0, 0, 0]);
  const joints = ANT_BONES.map((name) => PLACEHOLDER_JOINTS[name]);

  for (let frame = 0; frame < frames; frame++) {
    for (const q of local) q.splice(0, 4, 0, 0, 0, 1);
    pose(frame / frames, local);

    for (let bone = 0; bone < count; bone++) {
      const parent = ANT_BONE_PARENTS[bone] ?? -1;
      const joint = joints[bone] as Vec3;
      const q = local[bone] as Quat;
      if (parent < 0) {
        worldQ[bone] = [...q];
        worldT[bone] = [...joint];
      } else {
        const parentJoint = joints[parent] as Vec3;
        const offset: Vec3 = [
          joint[0] - parentJoint[0],
          joint[1] - parentJoint[1],
          joint[2] - parentJoint[2],
        ];
        const pq = worldQ[parent] as Quat;
        const pt = worldT[parent] as Vec3;
        worldQ[bone] = multiply(pq, q);
        const moved = rotate(pq, offset);
        worldT[bone] = [pt[0] + moved[0], pt[1] + moved[1], pt[2] + moved[2]];
      }
      // Skinning transform = world ∘ inverse(bind) = (q, t − q·joint).
      const wq = worldQ[bone] as Quat;
      const wt = worldT[bone] as Vec3;
      const back = rotate(wq, joint);
      const x = start + frame;
      const rotationTexel = (bone * TEXELS_PER_BONE * BONE_TABLE_FRAMES + x) * 4;
      const translationTexel = ((bone * TEXELS_PER_BONE + 1) * BONE_TABLE_FRAMES + x) * 4;
      texels.set(wq, rotationTexel);
      texels.set([wt[0] - back[0], wt[1] - back[1], wt[2] - back[2], 0], translationTexel);
    }
  }
}

const LEGS = (['front', 'mid', 'hind'] as const).flatMap((pair, pairIndex) =>
  (['L', 'R'] as const).map((side) => ({
    coxa: boneIndex(`leg_${pair}_coxa.${side}`),
    femur: boneIndex(`leg_${pair}_femur.${side}`),
    tibia: boneIndex(`leg_${pair}_tibia.${side}`),
    side: side === 'L' ? 1 : -1,
    // Tripod A: front-left, mid-right, hind-left.
    phase: (pairIndex + (side === 'L' ? 0 : 1)) % 2 === 0 ? 0 : 0.5,
  })),
);

const walkPose: PoseFunction = (u, out) => {
  for (const leg of LEGS) {
    const p = (u + leg.phase) % 1;
    let sweep: number;
    let lift = 0;
    if (p < STANCE) {
      sweep = SWEEP_RAD * (1 - (2 * p) / STANCE); // foot moves back at even speed: no sliding
    } else {
      const v = (p - STANCE) / (1 - STANCE);
      const eased = v * v * (3 - 2 * v);
      sweep = SWEEP_RAD * (2 * eased - 1);
      lift = LIFT_RAD * Math.sin(Math.PI * v);
    }
    // Rotation about +Y moves a left leg backwards, so forward sweep is negative there.
    set(out, leg.coxa, axisAngle([0, 1, 0], -sweep * leg.side));
    set(out, leg.femur, axisAngle([0, 0, 1], lift * leg.side));
    set(out, leg.tibia, axisAngle([0, 0, 1], -0.5 * lift * leg.side));
  }
  const tau = 2 * Math.PI * u;
  set(out, boneIndex('mesosoma'), axisAngle([0, 0, 1], 0.04 * Math.sin(tau)));
  set(out, boneIndex('gaster'), axisAngle([1, 0, 0], 0.05 * Math.sin(2 * tau)));
  antennae(out, tau, 0.15, 2);
};

const idlePose: PoseFunction = (u, out) => {
  const tau = 2 * Math.PI * u;
  set(out, boneIndex('head'), axisAngle([0, 1, 0], 0.05 * Math.sin(tau)));
  set(out, boneIndex('gaster'), axisAngle([1, 0, 0], 0.08 * Math.sin(tau)));
  antennae(out, tau, 0.25, 1);
};

function antennae(out: Quat[], tau: number, amplitude: number, harmonic: number): void {
  for (const side of ['L', 'R'] as const) {
    const offset = side === 'L' ? 0 : Math.PI / 2;
    const scape: AntBone = `antenna_scape.${side}`;
    const funiculus: AntBone = `antenna_funiculus.${side}`;
    set(out, boneIndex(scape), axisAngle([1, 0, 0], amplitude * Math.sin(harmonic * tau + offset)));
    set(
      out,
      boneIndex(funiculus),
      axisAngle([1, 0, 0], 1.3 * amplitude * Math.sin(harmonic * tau + offset + 0.8)),
    );
  }
}

function set(out: Quat[], bone: number, q: Quat): void {
  out[bone] = q;
}

function axisAngle(axis: Vec3, angle: number): Quat {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
}

function multiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

/** v + 2·q.xyz × (q.xyz × v + w·v) */
export function rotate(q: readonly number[], v: readonly number[]): Vec3 {
  const [x, y, z, w] = q as Quat;
  const [vx, vy, vz] = v as Vec3;
  const cx = y * vz - z * vy + w * vx;
  const cy = z * vx - x * vz + w * vy;
  const cz = x * vy - y * vx + w * vz;
  return [vx + 2 * (y * cz - z * cy), vy + 2 * (z * cx - x * cz), vz + 2 * (x * cy - y * cx)];
}
