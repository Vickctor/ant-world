export const WORK_KINDS = ['forage'] as const;
/**
 * The kinds of work the player weighs (docs/PLAN.md "A kolónia irányítása"): foraging now
 * (M1-06); aphid tending, nursing and digging join with their steps.
 */
export type WorkKind = (typeof WORK_KINDS)[number];

export const JOB_KINDS = ['haul'] as const;
/**
 * The jobs on the colony's board (docs/ARCHITECTURE.md "NPC-hangyák"): hauling a piece of
 * food home now (M1-06); tending aphids, nursing and digging join with their steps.
 */
export type JobKind = (typeof JOB_KINDS)[number];

/** The kind of work a job belongs to (the player's shares weigh it). */
export const WORK_OF_JOB: Readonly<Record<JobKind, WorkKind>> = { haul: 'forage' };

export function isJobKind(value: unknown): value is JobKind {
  return typeof value === 'string' && (JOB_KINDS as readonly string[]).includes(value);
}
