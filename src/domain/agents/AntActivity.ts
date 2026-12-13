import type { RegionId } from '../world/Region';
import type { ChamberPurpose } from '../world/Zone';

export const ACTIVITY_KINDS = ['walking', 'resting'] as const;
/**
 * What an ant is doing now. Until the jobs arrive (M1-06) the ants only wander: they walk
 * or stand; then the job's kind joins (gathering, nursing, digging…).
 */
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** What an ant does and where (the ant card's "task" line). */
export interface AntActivity {
  readonly kind: ActivityKind;
  readonly region: RegionId;
  /** The chamber it is in, if it is in one with a purpose. */
  readonly chamber: ChamberPurpose | null;
}

/** Whatever moves the ants can say what each one is doing. */
export interface AntActivities {
  /** Null for an ant it does not move. */
  activityOf(id: number): AntActivity | null;
}
