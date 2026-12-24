import type { BroodStage } from '../colony/Brood';
import type { ShareKind } from '../labor/WorkKind';
import type { FoodKind } from '../world/FoodItem';
import type { RegionId } from '../world/Region';
import type { ZonePurpose } from '../world/Zone';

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
  'toPantry',
  'filling',
  'toBrood',
  'feeding',
  'toQueen',
  'feedingQueen',
  'fetchingBrood',
  'pickingBrood',
  'carryingBrood',
  'droppingBrood',
  'toCorpse',
  'carryingCorpse',
  'leaving',
  'carryingAphid',
  'carryingEgg',
  'returningEgg',
  'placingAphid',
  'toDig',
  'digging',
  'carryingSoil',
  'droppingSoil',
  'toBarnSoil',
  'carryingBarnSoil',
  'buildingBarn',
  'toBuildSoil',
  'carryingBuildSoil',
  'building',
  'toDepot',
  'rallying',
  'guarding',
  'hunting',
  'fighting',
  'layingTrail',
] as const;
/**
 * What an ant is doing now: walking about or resting inside, scouting the garden, or on a
 * trip for food (M1-06): on its way to it, taking a bite or drinking, carrying it home,
 * handing it over; on its way to a plant's aphids and tending them (M1-07); or taking the
 * nest's waste out to the midden (M1-10); dozing in the nest at night (M1-12); nursing
 * (M2-02): fetching food from the stores, feeding the young or the queen, carrying the young
 * to another chamber; going for a dead nestmate and carrying it out, or leaving the garden for
 * good (M2-03); carrying an aphid to a new plant and putting it down there (M2-08c); digging
 * a marked place: on its way to it, loosening a pellet, carrying it out and dropping it by
 * the entrance (M3-01); building the aphids' barn of soil: going for a pellet, carrying it up
 * and putting it on (M3-02b), or the same for the earthworks in the garden (M8-02);
 * carrying food to a depot (M8-03); out with the player's squad (MS-05b),
 * after a living insect with it, or holding on to it (MS-09); laying a pheromone trail (MS-06).
 */
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** The work an ant is assigned to: one of the split's kinds, or away with a squad. */
export type AntWork = Exclude<ShareKind, 'reserve'> | 'squad';

/** What an ant does and where (the ant card's "task" line). */
export interface AntActivity {
  readonly kind: ActivityKind;
  readonly region: RegionId;
  /** The chamber it is in, if it is in one with a purpose. */
  readonly chamber: ZonePurpose | null;
  /** The food it goes for, works at or carries. */
  readonly food: FoodKind | null;
  /** The young one it carries (M2-02). */
  readonly young: BroodStage | null;
  /** The work it is assigned to (M10-12); null without one. */
  readonly work: AntWork | null;
}

/** Whatever moves the ants can say what each one is doing. */
export interface AntActivities {
  /** Null for an ant it does not move. */
  activityOf(id: number): AntActivity | null;
}
