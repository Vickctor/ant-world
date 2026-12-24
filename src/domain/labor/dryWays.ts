import type { Trails } from '../trail/Trails';

/** What keeps the ants in now, and what lets some out all the same. */
export interface Skies {
  readonly sheltering?: boolean;
  /** Only the rain keeps them in, and a trail has its roof (M8-02): they go out under it. */
  readonly dryWays?: boolean;
  readonly trails?: Trails | null;
}

/**
 * Whether the ants bound for (x, z) are kept in now: in rain only those under the roof of a
 * covered trail go (M8-02, ADR-0146).
 */
export function keptIn(skies: Skies, x: number, z: number): boolean {
  if (!skies.sheltering) return false;
  return !skies.dryWays || !(skies.trails?.coveredTo(x, z) ?? false);
}
