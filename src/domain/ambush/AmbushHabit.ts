import type { DeathCause } from '../colony/Corpses';
import type { SimState } from '../sim/SimState';
import type { AmbushKind, AmbushWatch, SavedAmbush } from './Ambush';

/** How one that lies in wait takes the ants (content/balance/ambush.ts); distances mm. */
export interface StrikeBalance {
  readonly cause: DeathCause;
  /** An ant this near is within its reach; one this near sees it. */
  readonly reachMm: number;
  readonly seenMm: number;
  /** The share of those within its reach that it catches; the others get away. */
  readonly catchShare: number;
  /** How long it rests after a catch, and after one that got away (garden ms). */
  readonly mealMs: number;
  readonly missMs: number;
  /** The most ants one takes, and never more than this share of the workers. */
  readonly atMost: number;
  readonly atMostShare: number;
  /** While the player is away it tries once in this time, and catches this many at most. */
  readonly awayTryMs: number;
  readonly awayMost: number;
}

/** What is a kind's own: when and where it comes, when it goes, and what keeps it from striking. */
export interface AmbushHabit {
  readonly kind: AmbushKind;
  readonly strike: StrikeBalance;
  /** Whether one comes by itself now; may move the kind's next time in `watch`. */
  isDue(state: SimState, watch: AmbushWatch): boolean;
  /** One that comes now, whatever the hour; null where there is no fit place. */
  come(state: SimState, watch: AmbushWatch): Omit<SavedAmbush, 'id'> | null;
  /** Whether it has to go before its time. */
  hasToGo(state: SimState, ambush: SavedAmbush): boolean;
  /** Up to when it cannot strike, for what happened since garden time `from`. */
  brokenUntil(state: SimState, ambush: SavedAmbush, from: number): number;
}
