import { WILD_BALANCE } from '@content/balance/wilds';
import type { Simulation } from '@domain/sim/Simulation';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import { Passages, WILD_SITES } from '@domain/wilds/passages';
import { perilous } from '@domain/wilds/perils';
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
  /** Its peril is about now. */
  readonly danger: boolean;
}

export function wildsInfo(sim: Simulation): readonly WildInfo[] {
  const { wilds, trails, season, weather } = sim;
  if (!wilds) return [];
  const { worldMs } = sim.clock;
  const minute = season?.minuteOfDay(worldMs) ?? 0;
  const now = { worldMs, minute, climate: season ?? ALWAYS_SUMMER, weather };
  const passages = new Passages(wilds, trails);
  return WILD_SITES.map(({ id, x, z, radiusMm, passage }) => ({
    ...{ id, x, z, radiusMm, passage },
    found: wilds.found(id),
    trail: passages.trailTo(id),
    open: wilds.isOpen(id),
    lostToday: wilds.of(id).lostToday,
    danger: perilous(WILD_BALANCE.places[id].peril.kind, now, WILD_BALANCE.perils),
  }));
}
