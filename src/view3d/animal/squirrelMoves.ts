import type { AnimalRig } from './AnimalRig';
import { during, layLids, type RoamerMoves, type RoamerPose } from './moves';
import { SQUIRREL_BONE, SQUIRREL_SHAPE, SQUIRREL_TAIL } from './squirrelShape';

/** One leap takes it so far, and so high (mm). */
const LEAP = { longMm: 150, highMm: 44 } as const;

/** How its tail's bones are bent, from its root to its tip: sitting, and digging. */
const UP = [2.05, 0.5, 0.15, -0.45, -0.7, -0.6];
const DIGGING = [0.75, 0.4, 0.2, -0.2, -0.45, -0.5];

/** The squirrel (MV-05): leaps, digs with both hands, sits up with an acorn, its tail behind it. */
export const SQUIRREL_MOVES: RoamerMoves = {
  shape: SQUIRREL_SHAPE,
  lay(rig, pose) {
    const { s, deed, pace, goneMm } = pose;
    const { hips, chest, head, arm, hand, thigh, foot, lid, acorn } = SQUIRREL_BONE;
    const { search, sit } = deed;
    rig.rest();
    const at = leapAt(goneMm);
    // Stretched in the air: up as it takes off, down as it lands.
    const [airs, leans] = [Math.sin(at * Math.PI) * pace, Math.cos(at * Math.PI) * pace];
    const digs = Math.sin(s * 17);
    const nibbles = Math.sin(s * 26) * (Math.sin(s * 1.3) > -0.5 ? 1 : 0);
    const breath = Math.sin(s * 5);
    rig.shift(hips, 0, 0.5 * breath + 4 * sit - 3 * search, -6 * search);
    rig.turn(hips, -0.38 * leans - 0.92 * sit + 0.22 * search, 0, 0);
    rig.turn(chest, 0.3 * leans * (1 - airs) - 0.18 * sit + 0.3 * search, 0.05 * search * digs);
    rig.shift(chest, 0, 0, 7 * airs);
    const looks = 0.35 * sit * Math.sin(s * 0.8) * during(s % 7, 2, 6, 0.5);
    rig.turn(head, 0.12 * leans + 1 * sit + 0.12 * search + 0.03 * sit * nibbles, looks);
    for (let k = 0; k < 2; k++) {
      const dig = k === 0 ? digs : -digs;
      rig.turn(arm + k, -1.15 * airs + 0.5 * pace * (1 - airs) - 0.35 * sit - 0.45 * search * dig);
      rig.turn(hand + k, 0.35 * airs - 1.5 * sit - 0.5 * search * (0.5 + 0.5 * dig), 0, 0);
      rig.bone(hand + k).rotation.z = (k === 0 ? -1 : 1) * 0.42 * sit;
      rig.turn(thigh + k, 1.05 * airs * (at < 0.55 ? 1 : 0.4) + 0.86 * sit - 0.2 * search);
      rig.turn(foot + k, 0.75 * airs + 0.06 * sit);
    }
    layTail(rig, pose, leans);
    layLids(rig, lid, during(s % 4.7, 0, 0.22, 0.08));
    rig.bone(acorn).scale.setScalar(sit > 0.5 ? 1 : 0.001);
    rig.shift(acorn, 0, -15, -23 + nibbles * 0.4);
  },
  liftAt: ({ goneMm, pace }) => LEAP.highMm * Math.sin(leapAt(goneMm) * Math.PI) * pace,
};

/** Up along its back as it sits, streaming behind as it leaps. */
function layTail(rig: AnimalRig, { s, deed, pace }: RoamerPose, sway: number): void {
  for (let k = 0; k < SQUIRREL_TAIL; k++) {
    const wave = 0.1 * Math.sin(s * 2.3 - k * 0.8) * (1 - pace);
    const up = deed.sit * (UP[k] ?? 0) + deed.search * (DIGGING[k] ?? 0);
    const streams = 0.16 * pace * (k === 0 ? 1.4 : 1) * sway;
    rig.turn(SQUIRREL_BONE.tail + k, up + streams + 0.6 * wave, wave);
  }
}

/** Where in a leap it is, 0 … 1; it stays down between two. */
function leapAt(goneMm: number): number {
  return Math.min(1, ((goneMm / LEAP.longMm) % 1) * 1.22);
}
