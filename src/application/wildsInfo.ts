import type { Simulation } from '@domain/sim/Simulation';
import { Passages, WILD_SITES } from '@domain/wilds/passages';
import type { WildId } from '@domain/wilds/Wilds';

/** One of the forest's special areas (M7-07). */
export interface WildInfo {
  readonly id: WildId;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly passage: { readonly x: number; readonly z: number };
  /** The ants know its passage; a living trail leads there; it is opened. */
  readonly found: boolean;
  readonly trail: boolean;
  readonly open: boolean;
  /** The ants lost (or frightened) in it on this garden day. */
  readonly lostToday: number;
}

export function wildsInfo({ wilds, trails }: Simulation): readonly WildInfo[] {
  if (!wilds) return [];
  const passages = new Passages(wilds, trails);
  return WILD_SITES.map(({ id, x, z, radiusMm, passage }) => ({
    ...{ id, x, z, radiusMm, passage },
    found: wilds.found(id),
    trail: passages.trailTo(id),
    open: wilds.isOpen(id),
    lostToday: wilds.of(id).lostToday,
  }));
}
