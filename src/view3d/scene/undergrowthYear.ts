/** What of the undergrowth goes with the seasons (M7-04); the evergreen moss and stones do not. */
export const SPROUT_KINDS = ['always', 'flower', 'mushroom', 'fern'] as const;
export type SproutKind = (typeof SPROUT_KINDS)[number];

/** How much of the undergrowth stands above the ground, each 0 … 1. */
export interface UndergrowthState {
  flower: number;
  mushroom: number;
  fern: number;
  /** The share of the ferns gone brown. */
  withered: number;
}

export const summerUndergrowth = (): UndergrowthState => ({
  flower: 1,
  mushroom: 0.3,
  fern: 1,
  withered: 0,
});

/** A few mushrooms stand all through the warm half of the year; autumn brings them all. */
const SUMMER_MUSHROOMS = 0.3;

/** The undergrowth on `yearDay` (0 … 365, as in `leavesOn`), written into `out`. */
export function undergrowthOn(yearDay: number, out: UndergrowthState): UndergrowthState {
  out.flower = rise(yearDay, 70, 125) * (1 - rise(yearDay, 262, 312));
  const warm = rise(yearDay, 95, 130);
  const autumn = rise(yearDay, 236, 262);
  out.mushroom =
    (warm * SUMMER_MUSHROOMS + autumn * (1 - SUMMER_MUSHROOMS)) * (1 - rise(yearDay, 305, 332));
  out.fern = rise(yearDay, 82, 122) * (1 - rise(yearDay, 312, 345));
  out.withered = yearDay < 200 ? 0 : rise(yearDay, 262, 310);
  return out;
}

/** A plant's own number, 0.02 … 1: it stands while its kind's share is at least that. */
export function sproutNumber(seed: number): number {
  return 0.02 + 0.98 * ((seed * 0.6180339887) % 1);
}

/** Whether the plant of `kind` numbered `own` stands above the ground. */
export function isUp(kind: SproutKind, own: number, state: UndergrowthState): boolean {
  return kind === 'always' || own <= state[kind];
}

function rise(x: number, from: number, to: number): number {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
