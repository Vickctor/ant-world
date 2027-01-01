import type { CritterPose } from './CritterPose';
import type { Home } from './homes';
import { noise } from './noise';

/**
 * A female firefly glows in the grass now and then, and the male comes down to her (MV-06). Every
 * `cycleS` one may call, with the chance `share`; he is on his way after `waitsS`, and stays.
 */
const COURT = { cycleS: 44, share: 0.45, waitsS: 9, comesS: 3.5, staysS: 7, fadesS: 4 } as const;
const { cycleS, share, waitsS, comesS, staysS, fadesS } = COURT;
/** He sits down so far from her (mm). */
const BESIDE_MM = 7;

/** How long ago the one over the place numbered `seed` was called (s), or −1. */
function calledS(seed: number, t: number): number {
  const turns = t / cycleS + noise(seed, 8);
  const n = Math.floor(turns);
  return noise(seed + 53, n) < share ? (turns - n) * cycleS : -1;
}

/** How brightly she glows in the grass, 0 … 1. */
export function callAt(seed: number, t: number): number {
  const s = calledS(seed, t);
  const meetS = waitsS + comesS + staysS;
  return s < 0 ? 0 : smooth(s / 3) * (1 - smooth((s - meetS) / fadesS));
}

/** How near he is to her: 0 flying about, 1 by her side. */
export function nearAt(seed: number, t: number): number {
  const s = calledS(seed, t) - waitsS;
  return s < 0 ? 0 : smooth(s / comesS) * (1 - smooth((s - comesS - staysS) / comesS));
}

/** Brings the flying male's `pose` down to her by `near`. */
export function comeDown(home: Home, near: number, pose: CritterPose): void {
  pose.x += (home.x + BESIDE_MM - pose.x) * near;
  pose.z += (home.z - pose.z) * near;
  pose.y += (home.y + 2 - pose.y) * near;
  pose.wings *= 1 - near;
}

function smooth(x: number): number {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
}
