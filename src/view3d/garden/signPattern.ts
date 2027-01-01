/**
 * The patterns that tell the player's signs apart without their colours (M11-03, ADR-0186): a
 * ring in as many arcs as the squad's slot, a dashed one round what is to be avoided.
 */

/** How a ring is broken: into `arcs` of the same length, each `share` of its place long. */
export interface RingPattern {
  readonly arcs: number;
  readonly share: number;
}

export const WHOLE: RingPattern = { arcs: 1, share: 1 };
/** Short dashes, as a fence round the place. */
export const DASHED: RingPattern = { arcs: 16, share: 0.5 };

/** One arc for the first squad, two for the second…: as many as the stripes on its flag. */
export const slotPattern = (slot: number): RingPattern => ({ arcs: slot, share: 1 - 0.1 * slot });

/** Whether piece `k` of a ring of `pieces` is drawn. */
export function drawn({ arcs, share }: RingPattern, k: number, pieces: number): boolean {
  return (((k + 0.5) / pieces) * arcs) % 1 < share;
}
