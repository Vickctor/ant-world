/** How the leaves of the bushes and young trees stand in the year (MR-05, ADR-0117). */
export interface LeafState {
  /** The share of the leaves in their autumn colour (0 … 1). */
  turned: number;
  /** The share of them on the ground (0 … 1); evergreens keep theirs. */
  fallen: number;
}

/**
 * Days of the year (`SEASON_BALANCE.startDay`: spring 59, summer 151, autumn 243, winter 334).
 * The leaves turn from early autumn, fall until winter, and come out in the middle of spring.
 */
const TURN = { from: 246, to: 292 } as const;
const FALL = { from: 268, to: 330 } as const;
const SPROUT = { from: 72, to: 112 } as const;

/** The leaves on `yearDay` (0 … 365, with its fraction), written into `out`. */
export function leavesOn(yearDay: number, out: LeafState): LeafState {
  const spring = yearDay < SPROUT.to;
  out.turned = spring ? 0 : ramp(yearDay, TURN.from, TURN.to);
  out.fallen = spring
    ? 1 - ramp(yearDay, SPROUT.from, SPROUT.to)
    : ramp(yearDay, FALL.from, FALL.to);
  return out;
}

function ramp(x: number, from: number, to: number): number {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
