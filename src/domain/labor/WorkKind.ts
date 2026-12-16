export const WORK_KINDS = ['forage', 'tend', 'clean', 'dig'] as const;
/**
 * The kinds of outside work the player weighs (docs/PLAN.md "A kolónia irányítása"):
 * foraging (M1-06), tending aphids (M1-07) and carrying the nest's waste to the midden
 * (M1-10), and digging the places the player marked in the nest, its pellets carried out to
 * the entrance (M3-01). Nursing is inside work (M2-02), done by the youngest.
 */
export type WorkKind = (typeof WORK_KINDS)[number];

/**
 * Every work a worker is keener or less keen on with age (`taskAffinity`): the outside works
 * and nursing the young and the queen (M2-02, ADR-0032).
 */
export const AGE_WORKS = [...WORK_KINDS, 'nurse'] as const;
export type AgeWork = (typeof AGE_WORKS)[number];

/** A work kind's place in `WORK_KINDS`, for per-kind arrays. */
export const WORK_INDEX: Readonly<Record<WorkKind, number>> = {
  forage: 0,
  tend: 1,
  clean: 2,
  dig: 3,
};

export const SHARE_KINDS = [
  'forage',
  'tend',
  'clean',
  'dig',
  'scout',
  'nurse',
  'guard',
  'reserve',
] as const;
/**
 * What the player splits the whole colony's workers into (M2-07f, ADR-0046): the four
 * works that take the ants out (digging since M3-01: its pellets go out), scouting, nursing the young and the queen, guarding the
 * posts (MS-10), and the reserve resting in the nest. The outside works come first, so a work kind's index is the same in both lists.
 */
export type ShareKind = (typeof SHARE_KINDS)[number];

/** A share kind's place in `SHARE_KINDS`, for per-kind arrays. */
export const SHARE_INDEX: Readonly<Record<ShareKind, number>> = {
  forage: 0,
  tend: 1,
  clean: 2,
  dig: 3,
  scout: 4,
  nurse: 5,
  guard: 6,
  reserve: 7,
};

/** The share kinds of the workers who go out: the four works and scouting. */
export const OUTSIDE_KINDS = 5;

export function isShareKind(value: unknown): value is ShareKind {
  return typeof value === 'string' && (SHARE_KINDS as readonly string[]).includes(value);
}

export function isWorkKind(value: unknown): value is WorkKind {
  return typeof value === 'string' && (WORK_KINDS as readonly string[]).includes(value);
}

export const JOB_KINDS = ['haul', 'tendAphids', 'cleanNest', 'dig'] as const;
/**
 * The jobs on the colony's board (docs/ARCHITECTURE.md "NPC-hangyák"): hauling a piece of
 * food home (M1-06), milking a plant's aphids for honeydew (M1-07), carrying the nest's waste
 * out to the midden (M1-10), digging the marked places of the nest (M3-01); nursing is no job.
 */
export type JobKind = (typeof JOB_KINDS)[number];

/** The kind of work a job belongs to (the player's shares weigh it). */
export const WORK_OF_JOB: Readonly<Record<JobKind, WorkKind>> = {
  haul: 'forage',
  tendAphids: 'tend',
  cleanNest: 'clean',
  dig: 'dig',
};

export function isJobKind(value: unknown): value is JobKind {
  return typeof value === 'string' && (JOB_KINDS as readonly string[]).includes(value);
}
