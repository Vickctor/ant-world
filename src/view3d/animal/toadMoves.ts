import { smoothstep } from '../shapes/noise';
import type { AnimalRig } from './AnimalRig';
import { blinkAt, during, layLids, type SitterMoves } from './moves';
import { TOAD_BONE, TOAD_SHAPE, TONGUE_MM } from './toadShape';

/** Its hops on the way (mm). */
const HOP = { longMm: 62, highMm: 26 } as const;
/** The strike, from its beginning (s): the mouth opens, the tongue is out, back, the mouth shuts. */
const STRIKE = { opens: 0.05, out: 0.13, hits: 0.19, back: 0.27, home: 0.4, shut: 0.46 } as const;
/** It swallows with its eyes drawn in. */
const GULPS = [0.75, 1.35] as const;
const LEAN_MM = 13;
const BOW = 0.34;

/** The toad (MV-05): sits, breathes with its throat, shoots its tongue out, and hops away. */
export const TOAD_MOVES: SitterMoves = {
  shape: TOAD_SHAPE,
  travel: { mm: 430, s: 7 },
  lay(rig, { s, strikeS, reachMm, goneMm, goes }) {
    const { body, head, jaw, throat, lid, eye } = TOAD_BONE;
    rig.rest();
    const leans = during(strikeS, 0, 0.75, 0.13);
    const open = during(strikeS, STRIKE.opens, STRIKE.shut, 0.07);
    const breath = Math.sin(s * 2.1);
    rig.shift(body, 0, 0.35 * breath - 3 * leans, LEAN_MM * leans);
    rig.bone(body).scale.set(1 + 0.012 * breath, 1 + 0.02 * breath, 1);
    const looks = 0.05 * Math.sin(s * 0.37) * (1 - leans);
    const bow = BOW * leans - 0.16 * open;
    rig.turn(head, bow, looks);
    rig.turn(jaw, 0.62 * open);
    // The throat flutters, and rests now and then.
    const flutter = Math.sin(s * 15) * smoothstep(-0.4, 0.2, Math.sin(s * 0.9));
    rig.bone(throat).scale.set(1, 1 + 0.17 * flutter * (1 - open), 1);
    let gulp = 0;
    for (const at of GULPS) gulp = Math.max(gulp, during(strikeS, at, at + 0.42, 0.14));
    layLids(rig, lid, Math.max(gulp, blinkAt(s + 1.3, 5.3)));
    for (let k = 0; k < 2; k++) rig.shift(eye + k, 0, -2.6 * gulp, 0);
    layTongue(rig, strikeS, reachMm, bow, leans);
    if (goes) rig.turn(TOAD_BONE.root, -0.38 * Math.cos(hopAt(goneMm) * Math.PI));
  },
  liftAt: (goneMm) => HOP.highMm * Math.sin(hopAt(goneMm) * Math.PI),
  dartAt: () => 0,
};

/** Where in a hop it is, 0 … 1; it sits still between two. */
function hopAt(goneMm: number): number {
  return Math.min(1, ((goneMm / HOP.longMm) % 1) * 1.35);
}

/** Out to the ant on the ground and back, `strikeS` after the strike began. */
function layTongue(
  rig: AnimalRig,
  strikeS: number,
  reachMm: number,
  bow: number,
  leans: number,
): void {
  const { tongue, tip } = TOAD_BONE;
  const out =
    smoothstep(STRIKE.out, STRIKE.hits, strikeS) *
    (1 - smoothstep(STRIKE.back, STRIKE.home, strikeS));
  const root = rig.bone(tongue);
  const end = rig.bone(tip);
  if (out <= 0) {
    root.scale.setScalar(0.001);
    end.scale.setScalar(0.001);
    return;
  }
  // The tongue's root, as the head bows about its joint; then the way down to the ant.
  const [c, si] = [Math.cos(bow), Math.sin(bow)];
  const y = 25 - 3 * leans - 1.5 * c - 24 * si;
  const z = 10 + LEAN_MM * leans - 1.5 * si + 24 * c;
  const [down, on] = [y - 2, Math.max(12, reachMm - z)];
  const angle = Math.atan2(down, on) - bow;
  const long = Math.hypot(down, on) * out;
  root.rotation.set(angle, 0, 0);
  root.scale.set(1, 1, long / TONGUE_MM);
  end.scale.setScalar(1);
  end.rotation.set(angle, 0, 0);
  rig.shift(tip, 0, -Math.sin(angle) * long, Math.cos(angle) * long);
}
