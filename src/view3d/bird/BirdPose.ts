/**
 * How the bird holds itself at one moment (MV-01): lengths mm, angles radians. Its place on the
 * ground is the point between its feet; `lift` is how high the hips are over that.
 */
export interface BirdPose {
  x: number;
  y: number;
  z: number;
  /** It faces along (sin yaw, cos yaw). */
  yaw: number;
  /** The body: its breast up, its left side up. */
  pitch: number;
  roll: number;
  lift: number;
  /** The head, from straight ahead and level: to the left, up, and tilted to the right. */
  headYaw: number;
  headPitch: number;
  headRoll: number;
  /** 0: the head where it is carried … 1: the beak's tip at `tip`, in the bird's own space. */
  reach: number;
  tipX: number;
  tipY: number;
  tipZ: number;
  tipYaw: number;
  tipPitch: number;
  /** The beak open, the eyes shut, the feathers puffed up, 0 … 1. */
  beak: number;
  lids: number;
  fluff: number;
  /** Each wing folded 0 … 1 spread; spread, how far up it is and how far back it is swept. */
  wingLeft: number;
  wingRight: number;
  flap: number;
  sweep: number;
  /** The tail up from the body's line, and folded 0 … 1 fanned out. */
  tailPitch: number;
  tailFan: number;
  /** The legs standing 0 … 1 drawn up. */
  tuck: number;
}

/** Standing upright and at ease, as a robin does. */
export const STANDING = { pitch: 0.52, lift: 33, tailPitch: -0.02 } as const;

export function standingPose(): BirdPose {
  const still = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, headYaw: 0, headPitch: 0, headRoll: 0 };
  const tip = { reach: 0, tipX: 0, tipY: 0, tipZ: 40, tipYaw: 0, tipPitch: 0 };
  const face = { beak: 0, lids: 0, fluff: 0 };
  const wings = { wingLeft: 0, wingRight: 0, flap: 0, sweep: 0 };
  return { ...still, ...tip, ...face, ...wings, ...STANDING, tailFan: 0, tuck: 0 };
}

const REST: Readonly<BirdPose> = standingPose();

/** `pose` put back to standing at ease at (x, y, z). */
export function stand(pose: BirdPose, x: number, y: number, z: number, yaw: number): void {
  Object.assign(pose, REST);
  pose.x = x;
  pose.y = y;
  pose.z = z;
  pose.yaw = yaw;
}
