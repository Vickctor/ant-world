import { smoothstep } from '../shapes/noise';
import type { AnimalRig } from './AnimalRig';
import { LIZARD_BONE, LIZARD_SHAPE, TAIL_BONES } from './lizardShape';
import { blinkAt, during, layLids, type SitterMoves } from './moves';

/** Out to the ant and back on its stone (s). */
const DART = { out: 0.16, holds: 0.34, home: 1.1 } as const;
/** It bends once in so long a way (mm). */
const STRIDE_MM = 74;

/** The lizard (MV-05): basks on its stone, darts at an ant and back, and runs off. */
export const LIZARD_MOVES: SitterMoves = {
  shape: LIZARD_SHAPE,
  travel: { mm: 620, s: 1.5 },
  lay(rig, { s, strikeS, reachMm, goneMm, goes, slope }) {
    const { root, chest, head, jaw, lid } = LIZARD_BONE;
    rig.rest();
    const share = LIZARD_MOVES.dartAt(strikeS);
    const darts = strikeS > 0 && strikeS < DART.home && share < 0.999;
    const runs = goes || darts ? 1 : 0;
    const gone = goes ? goneMm : share * reachMm;
    const phase = (gone / STRIDE_MM) * 2 * Math.PI;
    const sits = goes ? 0 : 1 - share;
    const breath = Math.sin(s * 3.1) * (1 - runs);
    rig.turn(root, -slope * sits, 0.2 * runs * Math.sin(phase));
    rig.turn(chest, slope * 0.75 * sits, -0.42 * runs * Math.sin(phase));
    rig.bone(chest).scale.set(1 + 0.03 * breath, 1 + 0.02 * breath, 1);
    // It looks about in jerks, its head up in the sun.
    const look = Math.floor(s / 1.7);
    const eased = smoothstep(0, 0.12, (s / 1.7) % 1);
    const yaw = mix(glance(look - 1), glance(look), eased) * sits;
    const snaps = during(strikeS, DART.out - 0.07, DART.out + 0.13, 0.05);
    rig.turn(head, -0.2 * sits + 0.3 * snaps, yaw, 0.25 * yaw);
    rig.turn(jaw, 0.5 * snaps + 0.12 * during(strikeS, 1.3, 2.4, 0.2) * chews(s));
    layLids(rig, lid, blinkAt(s, 3.7));
    layTail(rig, { s, phase, runs, sits, slope });
    layLegs(rig, { s, phase, runs, sits, slope });
  },
  liftAt: () => 0,
  dartAt(strikeS) {
    if (!(strikeS > 0) || strikeS >= DART.home) return 0;
    return smoothstep(0, DART.out, strikeS) * (1 - smoothstep(DART.holds, DART.home, strikeS));
  },
};

interface Gait {
  readonly s: number;
  readonly phase: number;
  /** How much it runs, and how much it sits on its stone (0 … 1). */
  readonly runs: number;
  readonly sits: number;
  readonly slope: number;
}

function layTail(rig: AnimalRig, { s, phase, runs, sits, slope }: Gait): void {
  for (let k = 0; k < TAIL_BONES; k++) {
    const wave = runs * 0.34 * Math.sin(phase - 0.9 * (k + 1));
    const curl = sits * (0.16 + 0.05 * Math.sin(s * 0.7 + k));
    // It lies down over the stone's edge, then along the ground.
    const droops = k === 0 ? slope * 0.35 : k === 2 ? slope * 0.65 : 0;
    rig.turn(LIZARD_BONE.tail + k, droops * sits, wave + curl);
  }
}

function layLegs(rig: AnimalRig, { phase, runs, sits, slope }: Gait): void {
  for (let k = 0; k < 4; k++) {
    const [side, hind] = [k % 2 === 0 ? 1 : -1, k > 1];
    const step = Math.sin(phase + (side === 1 ? 0 : Math.PI) + (hind ? Math.PI : 0));
    const down = (hind ? 0.1 : 0.55 * slope) * sits - 0.16 * runs * Math.max(0, step);
    rig.turn(LIZARD_BONE.leg + k, 0, -side * 0.75 * runs * step, -side * down);
  }
}

function glance(k: number): number {
  return 0.55 * Math.sin(k * 2.4) * (Math.sin(k * 5.1) > -0.2 ? 1 : 0);
}

function chews(s: number): number {
  return 0.5 + 0.5 * Math.sin(s * 19);
}

function mix(a: number, b: number, share: number): number {
  return a + (b - a) * share;
}
