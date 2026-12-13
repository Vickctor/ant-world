export const WORK_KINDS = ['forage', 'tend'] as const;
/**
 * The kinds of work the player weighs (docs/PLAN.md "A kolónia irányítása"): foraging
 * (M1-06) and tending aphids (M1-07); nursing and digging join with their steps.
 */
export type WorkKind = (typeof WORK_KINDS)[number];

export const JOB_KINDS = ['haul', 'tendAphids'] as const;
/**
 * The jobs on the colony's board (docs/ARCHITECTURE.md "NPC-hangyák"): hauling a piece of
 * food home (M1-06), milking a plant's aphids for honeydew (M1-07); nursing and digging join
 * with their steps.
 */
export type JobKind = (typeof JOB_KINDS)[number];

/** The kind of work a job belongs to (the player's shares weigh it). */
export const WORK_OF_JOB: Readonly<Record<JobKind, WorkKind>> = {
  haul: 'forage',
  tendAphids: 'tend',
};

export function isJobKind(value: unknown): value is JobKind {
  return typeof value === 'string' && (JOB_KINDS as readonly string[]).includes(value);
}
