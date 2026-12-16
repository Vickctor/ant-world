import type { PreyKind } from '../prey/PreyBalance';

/** How hard an insect is to hunt (content/balance/hunt.ts explains each number). */
export interface QuarryBalance {
  readonly need: number;
  readonly killMs: number;
  readonly danger: number;
  readonly slip: number;
  readonly tireMs: number;
}

/** The hunt's numbers (content/balance/hunt.ts). */
export interface HuntBalance {
  readonly kinds: Readonly<Record<PreyKind, QuarryBalance>>;
  readonly holdAt: number;
  readonly mostDanger: number;
  readonly recoverMs: number;
  readonly tornBelow: number;
  readonly tornShare: number;
  readonly stalkMm: number;
  readonly nearMm: number;
  readonly nearShare: number;
  readonly mostWaitMs: number;
  readonly reachMm: number;
  readonly holdMs: number;
  readonly giveUpShare: number;
  readonly retreatMm: number;
  readonly healMs: number;
  readonly odds: { readonly few: number; readonly risky: number; readonly good: number };
}

export const HUNT_ODDS = ['few', 'risky', 'good', 'sure'] as const;
/** What a squad can expect, in a word: the player sees no exact odds (the owner's choice). */
export type HuntOdds = (typeof HUNT_ODDS)[number];

/** What `ants` ants of the usual size can expect of an insect of `kind`. */
export function huntOdds(kind: PreyKind, ants: number, balance: HuntBalance): HuntOdds {
  const strength = ants / balance.kinds[kind].need;
  if (strength < balance.odds.few) return 'few';
  if (strength < balance.odds.risky) return 'risky';
  return strength < balance.odds.good ? 'good' : 'sure';
}

export const HUNT_OUTCOMES = [
  'killed',
  'torn',
  'escaped',
  'drivenOff',
  'gaveUp',
  'gone',
  'calledOff',
] as const;
/**
 * How a hunt ended: the insect was killed; got away but left a piece; got away whole; a ladybird
 * larva was driven off the aphids; the squad gave up; the insect had left the garden; or the
 * player went away (the colony does not hunt then).
 */
export type HuntOutcome = (typeof HUNT_OUTCOMES)[number];
