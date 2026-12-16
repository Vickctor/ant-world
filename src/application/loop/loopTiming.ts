/** Frame-loop thresholds (docs/ARCHITECTURE.md "Képkocka", ADR-0002). */

/** At most this much real time is credited per frame; a longer frame is a hitch, not progress. */
export const MAX_FRAME_CREDIT_MS = 250;

/** At most this many simulation steps per frame at normal speed; the rest counts as a gap. */
export const MAX_STEPS_PER_FRAME = 3;

/**
 * While the game runs faster, a frame steps for at most this long (real ms): a machine that
 * cannot keep the chosen speed up plays slower instead of stuttering (MS-01).
 */
export const MAX_FAST_WORK_MS = 10;

/** A frame longer than this (monotonic time) means a hidden tab or a sleeping machine. */
export const GAP_MONOTONIC_MS = 1_500;

/** Wall time running this far ahead of monotonic time also means sleep (or a clock change). */
export const GAP_WALL_SKEW_MS = 5_000;

/** The wall clock jumping back by more than this is an anomaly: no time is credited. */
export const CLOCK_BACKWARDS_MS = 1_000;

/** The game is saved this often while it changes (and at once when the tab is hidden). */
export const AUTOSAVE_INTERVAL_MS = 60_000;

/**
 * A player's command is saved this long after it (M2-04), the last of a quick series only:
 * a slider dragged for a while makes one save.
 */
export const COMMAND_SAVE_DELAY_MS = 1_000;

/** Presenters refresh at most this often (4 Hz): the HUD never re-renders every frame. */
export const PRESENTER_INTERVAL_MS = 250;

/**
 * The game's speeds (MS-01, ADR-0061): everything, the garden's clock and the ants' walking
 * included, runs this many times faster while the game is open.
 */
export const LOOP_SPEEDS = [1, 5, 20] as const;

export type LoopSpeed = (typeof LOOP_SPEEDS)[number];
