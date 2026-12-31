import type { CritterPose } from './CritterPose';
import type { Home } from './homes';
import { noise } from './noise';

/** How the leaping ones go: how far from home, how high and long (s) a leap is, how rare (s). */
const LEAPS = {
  springtails: { reachMm: 22, archMm: 17, airS: 0.24, restS: [5, 14] },
  bushCricket: { reachMm: 150, archMm: 95, airS: 0.5, restS: [9, 26] },
} as const;
export type Leaper = keyof typeof LEAPS;

/** Which leap one is at, and how long ago that began (s). */
export interface LeapState {
  leap: number;
  sinceS: number;
}

/** It sits its time out, then leaps on. */
export function restOn(kind: Leaper, seed: number, dt: number, state: LeapState): void {
  const [least, most] = LEAPS[kind].restS;
  state.sinceS += dt;
  if (state.sinceS > least + noise(seed, state.leap) * (most - least)) leapNow(state);
}

/** Something came near: off at once. */
export function leapNow(state: LeapState): void {
  state.leap++;
  state.sinceS = 0;
}

/** The one numbered `seed`: over the ground as in `overMm`, on it with none. */
export function leaperAt(
  kind: Leaper,
  home: Home,
  seed: number,
  { leap, sinceS }: LeapState,
  out: CritterPose,
): CritterPose {
  const { reachMm, archMm, airS } = LEAPS[kind];
  // Those that live together do not leap all at once.
  const s = Math.min(1, Math.max(0, (sinceS - noise(seed, leap + 0.5) * airS) / airS));
  const place = (n: number, salt: number) => (noise(seed + salt, n) * 2 - 1) * reachMm;
  const [ax, az] = [place(leap - 1, 0), place(leap - 1, 7)];
  const [bx, bz] = [place(leap, 0), place(leap, 7)];
  out.x = home.x + ax + (bx - ax) * s;
  out.z = home.z + az + (bz - az) * s;
  out.y = 4 * archMm * s * (1 - s);
  out.yaw = Math.atan2(bz - az, bx - ax);
  // Its legs or wings are out while it is in the air.
  out.wings = s > 0 && s < 1 ? 0.5 : 0;
  return out;
}
