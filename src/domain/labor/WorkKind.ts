export const WORK_KINDS = ['forage', 'tend', 'clean'] as const;
/**
 * The kinds of work the player weighs (docs/PLAN.md "A kolónia irányítása"): foraging
 * (M1-06), tending aphids (M1-07) and carrying the nest's waste to the midden (M1-10);
 * nursing and digging join with their steps.
 */
export type WorkKind = (typeof WORK_KINDS)[number];

/** A work kind's place in `WORK_KINDS`, for per-kind arrays. */
export const WORK_INDEX: Readonly<Record<WorkKind, number>> = { forage: 0, tend: 1, clean: 2 };

export function isWorkKind(value: unknown): value is WorkKind {
  return typeof value === 'string' && (WORK_KINDS as readonly string[]).includes(value);
}

export const JOB_KINDS = ['haul', 'tendAphids', 'cleanNest'] as const;
/**
 * The jobs on the colony's board (docs/ARCHITECTURE.md "NPC-hangyák"): hauling a piece of
 * food home (M1-06), milking a plant's aphids for honeydew (M1-07), carrying the nest's waste
 * out to the midden (M1-10); nursing and digging join with their steps.
 */
export type JobKind = (typeof JOB_KINDS)[number];

/** The kind of work a job belongs to (the player's shares weigh it). */
export const WORK_OF_JOB: Readonly<Record<JobKind, WorkKind>> = {
  haul: 'forage',
  tendAphids: 'tend',
  cleanNest: 'clean',
};

export function isJobKind(value: unknown): value is JobKind {
  return typeof value === 'string' && (JOB_KINDS as readonly string[]).includes(value);
}
