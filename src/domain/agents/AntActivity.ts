import type { FoodKind } from '../world/FoodItem';
import type { RegionId } from '../world/Region';
import type { ChamberPurpose } from '../world/Zone';

export const ACTIVITY_KINDS = [
  'walking',
  'resting',
  'dozing',
  'scouting',
  'toFood',
  'gathering',
  'carrying',
  'unloading',
  'toAphids',
  'tending',
  'toWaste',
  'pickingWaste',
  'carryingWaste',
  'dumping',
] as const;
/**
 * What an ant is doing now: walking about or resting inside, scouting the garden, or on a
 * trip for food (M1-06): on its way to it, taking a bite or drinking, carrying it home,
 * handing it over; on its way to a plant's aphids and tending them (M1-07); or taking the
 * nest's waste out to the midden (M1-10); dozing in the nest at night (M1-12). Nursing and
 * digging join with their steps.
 */
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** What an ant does and where (the ant card's "task" line). */
export interface AntActivity {
  readonly kind: ActivityKind;
  readonly region: RegionId;
  /** The chamber it is in, if it is in one with a purpose. */
  readonly chamber: ChamberPurpose | null;
  /** The food it goes for, works at or carries. */
  readonly food: FoodKind | null;
}

/** Whatever moves the ants can say what each one is doing. */
export interface AntActivities {
  /** Null for an ant it does not move. */
  activityOf(id: number): AntActivity | null;
}
