import type { ActivityKind, AntActivity } from '../agents/AntActivity';
import type { BroodStage } from '../colony/Brood';
import type { FoodKind } from '../world/FoodItem';
import { REGION_SURFACE } from '../world/Region';

/**
 * The field journal's observations (M2-07b, ADR-0034, ADR-0042), in the journal's order: an
 * ant to find doing something, in the nest or in the garden. Each is earned once; its reward is
 * an interesting fact (UI text, src/ui/i18n).
 */
export const OBSERVATION_IDS = [
  'feedLarva',
  'feedQueen',
  'carryEgg',
  'carryPupa',
  'drawFromStores',
  'rest',
  'doze',
  'carryWaste',
  'carryCorpse',
  'scout',
  'tendAphids',
  'carryHoneydew',
  'carryInsect',
  'carrySeed',
  'drinkRain',
] as const;

export type ObservationId = (typeof OBSERVATION_IDS)[number];

/**
 * What must be there for an observation to be dealt: young of a stage, aphids the scouts know,
 * a dead nestmate, waste in the nest, or a food lying in the garden (honeydew: also on a plant
 * the colony tends). An open observation stays open when its need goes away for a while.
 */
export type ObservationNeed =
  | { readonly kind: 'brood'; readonly stage: BroodStage }
  | { readonly kind: 'aphids' }
  | { readonly kind: 'corpses' }
  | { readonly kind: 'waste' }
  | { readonly kind: 'food'; readonly food: FoodKind };

/** One observation of the journal (content/observations). */
export interface ObservationDefinition {
  readonly id: ObservationId;
  /** The ant is doing one of these… */
  readonly activities: readonly ActivityKind[];
  /** …with this food (carried, or the one it goes for or takes from)… */
  readonly food?: FoodKind;
  /** …or carrying a young one at this stage… */
  readonly young?: BroodStage;
  /** …and only out in the garden (a scout on its way out of the nest does not count). */
  readonly outside?: boolean;
  /** Dealt only while all of these hold. */
  readonly needs: readonly ObservationNeed[];
}

/** An observation the player has made: which, and the garden's time (to the minute). */
export interface MadeObservation {
  readonly id: ObservationId;
  readonly worldMs: number;
}

export function isObservationId(value: unknown): value is ObservationId {
  return typeof value === 'string' && (OBSERVATION_IDS as readonly string[]).includes(value);
}

/** Whether an ant doing `activity` is what `observation` asks for. */
export function observationMatches(
  observation: ObservationDefinition,
  activity: AntActivity,
): boolean {
  if (!observation.activities.includes(activity.kind)) return false;
  if (observation.food !== undefined && activity.food !== observation.food) return false;
  if (observation.outside && activity.region !== REGION_SURFACE) return false;
  return observation.young === undefined || activity.young === observation.young;
}
