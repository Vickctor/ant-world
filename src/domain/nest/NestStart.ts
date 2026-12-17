import { FRESH_SLICE, NEST_SLICE } from '@content/blueprints/nestSlice';
import type { NestBlueprint } from '../soil/NestBlueprint';

/**
 * How a game's nest begins (M3-04, ADR-0077): in fresh soil, with only the shaft and the
 * queen's founding chamber, the new game's start; or ready dug, the hand-drawn nest every
 * game had before, kept for the debug route (`&nest=ready`), the tests and the older saves.
 */
export const NEST_STARTS = ['fresh', 'ready'] as const;
export type NestStart = (typeof NEST_STARTS)[number];

/** The blueprint a game's nest is built from, and its first zones taken from. */
export function startBlueprint(start: NestStart): NestBlueprint {
  return start === 'fresh' ? FRESH_SLICE : NEST_SLICE;
}
