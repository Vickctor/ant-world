import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import type { HuntOdds, HuntOutcome } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';

/** What ants worth so many workers can expect of an insect, in a word (MS-09). */
export type OddsOf = (kind: PreyKind, ants: number) => HuntOdds;

/**
 * How many workers `ants` count for in a fight, `soldiers` of them soldiers (M8-01b), each worth
 * `might` times as much by their skill (M5-04b).
 */
export function fightStrength(ants: number, soldiers: number, might = 1): number {
  return ants + Math.min(ants, soldiers) * (SOLDIER_BALANCE.fight * might - 1);
}

/** The fewest ants that count for `strength` workers, the soldiers going first: `fightStrength`'s inverse. */
export function antsWorth(strength: number, soldiers: number, might = 1): number {
  const worth = SOLDIER_BALANCE.fight * might;
  const all = Math.ceil(strength / worth);
  return all <= soldiers ? all : Math.ceil(strength - soldiers * (worth - 1));
}

/** How a squad's hunt ended, told for a while; `prey` is null when the insect had left. */
export interface HuntNews {
  readonly slot: number;
  readonly prey: PreyKind | null;
  readonly outcome: HuntOutcome;
  readonly lost: number;
}
