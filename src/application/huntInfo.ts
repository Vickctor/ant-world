import type { HuntOdds, HuntOutcome } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';

/** What so many ants can expect of an insect, in a word (MS-09). */
export type OddsOf = (kind: PreyKind, ants: number) => HuntOdds;

/** How a squad's hunt ended, told for a while; `prey` is null when the insect had left. */
export interface HuntNews {
  readonly slot: number;
  readonly prey: PreyKind | null;
  readonly outcome: HuntOutcome;
  readonly lost: number;
}
