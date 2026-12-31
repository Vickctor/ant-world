/** Where an animal is and how it holds itself. */
export interface CritterPose {
  x: number;
  /** Over its ground (one on foot) or in the world (a flying one), mm. */
  y: number;
  z: number;
  yaw: number;
  /** How far a flying one's wings are up, or where a walking one's legs are in their step (rad). */
  wings: number;
}
