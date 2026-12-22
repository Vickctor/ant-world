import type { PreyKind } from '../prey/PreyBalance';

export const FOE_RANKS = ['easy', 'medium', 'hard', 'fearsome'] as const;
/** How tough an opponent an insect is, whoever goes against it; shown with one to four jaws. */
export type FoeRank = (typeof FOE_RANKS)[number];

/** How hard an insect is to hunt (content/balance/hunt.ts explains each number). */
export interface QuarryBalance {
  readonly rank: FoeRank;
  readonly need: number;
  readonly killMs: number;
  readonly danger: number;
  readonly slip: number;
  readonly tireMs: number;
  /** Its own `holdAt` and `odds`, where the others' do not fit (the spider, MS-11). */
  readonly holdAt?: number;
  readonly odds?: OddsBounds;
  /** It does not run from a squad weaker than this share of `need`; none: from any. */
  readonly nerve?: number;
}

/** The ants sent against those needed, up to which an estimate says so. */
export interface OddsBounds {
  readonly few: number;
  readonly risky: number;
  readonly good: number;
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
  readonly odds: OddsBounds;
  /** The chance that one killed leaves a piece of chitin for the treasury (M5-05b). */
  readonly rareDrop: Readonly<Record<PreyKind, number>>;
}

export const HUNT_ODDS = ['few', 'risky', 'good', 'sure'] as const;
/** What a squad can expect, in a word: the player sees no exact odds (the owner's choice). */
export type HuntOdds = (typeof HUNT_ODDS)[number];

/** What `ants` ants of the usual size can expect of an insect of `kind`. */
export function huntOdds(kind: PreyKind, ants: number, balance: HuntBalance): HuntOdds {
  const quarry = balance.kinds[kind];
  const { few, risky, good } = quarry.odds ?? balance.odds;
  const strength = ants / quarry.need;
  if (strength < few) return 'few';
  if (strength < risky) return 'risky';
  return strength < good ? 'good' : 'sure';
}

/** The fewest ants of the usual size with a good chance against an insect of `kind`. */
export function antsForGoodOdds(kind: PreyKind, balance: HuntBalance): number {
  const quarry = balance.kinds[kind];
  return Math.ceil(quarry.need * (quarry.odds ?? balance.odds).risky);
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
 * larva was driven off the aphids, or the spider out of the garden; the squad gave up; the insect had left the garden; or the
 * player went away (the colony does not hunt then).
 */
export type HuntOutcome = (typeof HUNT_OUTCOMES)[number];
