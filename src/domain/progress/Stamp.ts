import type { FoodKind } from '../world/FoodItem';

/**
 * The field journal's stamps (M2-07, ADR-0041), in the order the journal shows them. A stamp
 * marks a first in the colony's life; the bigger upgrades are unlocked by them (M2-08). The
 * chamber's and the winter's stamps join with M3 and M4, the 300 workers' with the bigger nest
 * of M3: the nest of M2 has room for about 300 ants and their young together, so the colony
 * only comes close to it.
 */
export const STAMP_IDS = [
  'firstEgg',
  'firstPupa',
  'firstWorker',
  'workers25',
  'workers50',
  'workers100',
  'workers200',
  'aphids',
  'honeydew',
  'insect',
  'seeds',
  'biscuit',
  'apple',
  'rain',
  'day',
  'week',
  'month',
  'year',
  'observed1',
  'observed5',
  'observed15',
] as const;

export type StampId = (typeof STAMP_IDS)[number];

/**
 * The journal's rows: the young, the colony's size, the garden, the time in the garden, and
 * the player's observations (M2-07b).
 */
export const STAMP_GROUPS = ['brood', 'size', 'garden', 'time', 'observer'] as const;

export type StampGroup = (typeof STAMP_GROUPS)[number];

/** What earns a stamp, as the model checks it. */
export type StampCondition =
  /** The queen laid an egg in the game (any young, or a hatched worker, proves it). */
  | { readonly kind: 'laid' }
  /** A larva became a pupa in the game (a pupa, or a hatched worker, proves it). */
  | { readonly kind: 'pupated' }
  /** A worker hatched in the game. */
  | { readonly kind: 'hatched' }
  /** The colony had this many workers at once. */
  | { readonly kind: 'workers'; readonly count: number }
  /** The scouts found a plant's aphids. */
  | { readonly kind: 'aphids' }
  /**
   * The colony took its first bite or sip of this food (honeydew: from the grass or a plant), or
   * of any of these (the forest's fruit, M5-02f).
   */
  | { readonly kind: 'tasted'; readonly food: FoodKind | readonly FoodKind[] }
  /** A rain the colony lived through ended. */
  | { readonly kind: 'rainOver' }
  /** The colony has lived this many days of the garden's time. */
  | { readonly kind: 'gardenDays'; readonly days: number }
  /** The player has made this many of the journal's observations (M2-07b). */
  | { readonly kind: 'observed'; readonly count: number };

/** One stamp of the journal (content/balance/stamps.ts). */
export interface StampDefinition {
  readonly id: StampId;
  readonly group: StampGroup;
  readonly when: StampCondition;
}

/** An earned stamp: which, and the garden's time it was earned at (to the minute). */
export interface EarnedStamp {
  readonly id: StampId;
  readonly worldMs: number;
}

export function isStampId(value: unknown): value is StampId {
  return typeof value === 'string' && (STAMP_IDS as readonly string[]).includes(value);
}
