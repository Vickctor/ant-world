import type { BroodInfo } from '../SimulationPort';

/** What may hold the queen's laying back (`LayingFactors`), but her age, told on its own. */
export const QUEEN_LIMITS = [
  'health',
  'growth',
  'protein',
  'sugar',
  'water',
  'humidity',
  'warmth',
  'load',
  'care',
  'room',
  'crowding',
  'ration',
] as const;
export type QueenLimitId = (typeof QUEEN_LIMITS)[number];

/** One of them now: she lays this share of what she would without it (percent). */
export interface QueenLimit {
  readonly id: QueenLimitId;
  readonly percent: number;
}

/** A factor from this on holds her back too little to tell. */
const TOLD_BELOW = 0.9;
/** At most this many are told, the strongest first. */
const MOST_TOLD = 4;

/** What holds the queen's laying back now, the strongest first (M8-21). */
export function queenLimits(laying: BroodInfo['laying'] | undefined): readonly QueenLimit[] {
  if (!laying) return [];
  return QUEEN_LIMITS.filter((id) => laying[id] < TOLD_BELOW)
    .sort((a, b) => laying[a] - laying[b])
    .slice(0, MOST_TOLD)
    .map((id) => ({ id, percent: Math.round(laying[id] * 100) }));
}
