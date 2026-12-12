/**
 * Simulation step and system periods (docs/ARCHITECTURE.md "Ütemező").
 * Every rate in the model is per second, never per tick, so these can change freely.
 */

/** The base step: one `Simulation.step` advances motion time by this much. */
export const BASE_STEP_MS = 20;

/** NPC ants: decisions and movement. */
export const NPC_PERIOD_MS = 100;

/** Economy: rules, needs, labor demand. */
export const ECONOMY_PERIOD_MS = 1_000;
