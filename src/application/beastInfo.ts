import { ANTLION_BALANCE } from '@content/balance/ambush';
import { FOREST } from '@content/blueprints/forest';
import type { AmbushKind } from '@domain/ambush/Ambush';
import type { SimState } from '@domain/sim/SimState';

/** One that lies in wait for the ants (MV-04). */
export interface AmbushInfo {
  readonly id: number;
  readonly kind: AmbushKind;
  /** Where (mm). */
  readonly x: number;
  readonly z: number;
  /** Whether the colony has come upon it. */
  readonly known: boolean;
  /** How far its pit is dug, 0 (fallen in, or just begun) … 1. */
  readonly dug: number;
  /** The ants that came within its reach, and those of them it caught. */
  readonly tries: number;
  readonly caught: number;
  /** Garden time since it came (ms), and where the last ant it struck at was (mm). */
  readonly hereMs: number;
  readonly aim: { readonly x: number; readonly z: number } | null;
  /** An avoid mark leads the ants round it. */
  readonly avoided: boolean;
}

/** A grown ladybird eating the aphids of a plant (MV-04). */
export interface LadybirdInfo {
  readonly id: number;
  readonly plant: number;
  /** The plant's foot (mm). */
  readonly x: number;
  readonly z: number;
  readonly eaten: number;
}

export interface BeastsInfo {
  readonly ambushes: readonly AmbushInfo[];
  readonly ladybird: LadybirdInfo | null;
}

/** Null without a garden. */
export function beastsInfo({
  ambushes,
  ladybirds,
  marks,
  clock,
}: Pick<SimState, 'ambushes' | 'ladybirds' | 'marks' | 'clock'>): BeastsInfo | null {
  if (!ambushes || !ladybirds) return null;
  const { digMs } = ANTLION_BALANCE;
  const guest = ladybirds.guest;
  const foot = guest && FOREST.plants[guest.plant];
  return {
    ambushes: ambushes.list.map(({ id, kind, x, z, known, since, brokenUntil, tries, caught }) => ({
      ...{ id, kind, x, z, known, tries, caught },
      dug: Math.max(0, 1 - Math.max(0, brokenUntil - clock.worldMs) / digMs),
      hereMs: clock.worldMs - since,
      aim: ambushes.aim?.id === id ? { x: ambushes.aim.x, z: ambushes.aim.z } : null,
      avoided: marks?.covers('avoid', x, z) ?? false,
    })),
    ladybird:
      guest && foot
        ? { id: guest.id, plant: guest.plant, x: foot.x, z: foot.z, eaten: guest.eaten }
        : null,
  };
}
