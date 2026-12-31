/** The strike's times (s): the ant slips, slides down by fits and starts, and is pulled under. */
export const STRIKE = { lastsS: 5.2, throws: [0.5, 1.3, 2.1, 2.9], underS: 3.9 } as const;
const THROW_S = 0.28;

export interface StrikeMoment {
  /** How far out the ant is, in the pit's radii. */
  readonly out: number;
  /** How far the larva's head is flung back, 0 … 1. */
  readonly jerk: number;
  /** How far the ant is under the sand, 0 … 1. */
  readonly sunk: number;
  /** How the ant turns as it struggles (rad). */
  readonly squirm: number;
}

/** The strike `s` seconds after it began. */
export function strikeAt(s: number): StrikeMoment {
  const { throws, underS, lastsS } = STRIKE;
  const down = Math.min(1, Math.max(0, s / underS));
  // It gains on the slope between two throws, and each sends it further down.
  const climb = 0.07 * Math.sin(s * 7.8) * (1 - down);
  let jerk = 0;
  for (const at of throws) {
    const since = (s - at) / THROW_S;
    if (since > 0 && since < 1) jerk = Math.sin(since * Math.PI);
  }
  return {
    out: Math.max(0.1, 0.95 * (1 - down) ** 0.8 + climb),
    jerk,
    sunk: Math.min(1, Math.max(0, (s - underS) / (lastsS - underS - 0.3))),
    squirm: 0.5 * Math.sin(s * 11),
  };
}
