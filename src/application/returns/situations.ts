import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';
import type { ShareKind } from '@domain/labor/WorkKind';
import type { Command } from '@domain/sim/Command';
import type { ChambersInfo } from '../chamberInfo';
import type { DirectivesInfo } from '../gardenInfo';
import type { GroundInfo, GroundsInfo } from '../groundsInfo';
import type { SimulationPort } from '../SimulationPort';

export type SituationId = 'hungry' | 'tired' | 'spider' | 'crowded' | 'full' | 'dirty';

export type AnswerId =
  | 'richerGround'
  | 'moreForagers'
  | 'eatLess'
  | 'moreGuards'
  | 'fewerOut'
  | 'digBrood'
  | 'layLess'
  | 'digStore'
  | 'layMore'
  | 'moreCleaners'
  | 'foragersClean'
  | 'leave';

/** So many more ants for a work, or fewer. */
export interface Move {
  readonly kind: ShareKind;
  readonly by: number;
}

/** An answer with what it takes: its price is told by the view, from these numbers. */
export interface Answer {
  readonly id: AnswerId;
  /** How many ants it moves, or how far it sends them (cm). */
  readonly amount: number;
  /** The orders it stands for; none for leaving things as they are. */
  readonly commands: readonly Command[];
  /** The ants it moves between the works, against the split at the time of the answer. */
  readonly moves: readonly Move[];
}

/** Something the colony came to while the player was away, and what can be done (MJ-03). */
export interface Situation {
  readonly id: SituationId;
  /** The number its sentence tells: a meter or a share (%), or the ants lost. */
  readonly amount: number;
  readonly answers: readonly Answer[];
}

export interface ReturnRules {
  readonly most: number;
  readonly watchBelow: number;
  readonly poorBelow: number;
  readonly richFrom: number;
  readonly richerBy: number;
  readonly ants: Readonly<Record<'forage' | 'dig' | 'guard' | 'clean', number>>;
  readonly keepIn: number;
}

/** What the situations are read from. */
interface Facts {
  readonly port: SimulationPort;
  readonly rules: ReturnRules;
  readonly directives: DirectivesInfo;
  readonly free: number;
}

const LEAVE = ordered('leave');

/**
 * The real situations an absence left behind (MJ-03, ADR-0145), the most pressing first: read
 * from the colony as it stands, each with answers that are the player's usual orders.
 */
export function situationsAfter(
  port: SimulationPort,
  record: AbsenceRecord,
  rules: ReturnRules,
): readonly Situation[] {
  const directives = port.query({ type: 'Directives' });
  if (!directives || record.ended) return [];
  const free = Math.max(0, directives.shares.reserve - directives.inSquads);
  const facts: Facts = { port, rules, directives, free };
  const found = [hungry(facts), spider(facts, record), room(facts), dirty(facts)];
  return found
    .filter((one): one is Situation => one !== null && one.answers.length > 1)
    .slice(0, rules.most);
}

/** A store runs low, or else the gatherers' area is exhausted. */
function hungry(facts: Facts): Situation | null {
  const { port, rules, directives } = facts;
  const needs = port.query({ type: 'Needs' });
  const grounds = port.query({ type: 'Grounds' });
  if (!needs) return null;
  const level = Math.min(needs.sugar.level, needs.protein.level);
  const richness = grounds?.areas[grounds.chosen]?.richness ?? 1;
  const short = level < rules.watchBelow;
  if (!short && richness >= rules.poorBelow) return null;
  const answers: Answer[] = [];
  const better = grounds && richerGround(grounds, rules);
  if (better) {
    const { area, x, z } = better;
    const order = { type: 'ChooseGrounds', area: area === grounds.home ? null : area } as const;
    answers.push(ordered('richerGround', order, Math.round(Math.hypot(x, z) / 10)));
  }
  answers.push(...more(facts, 'moreForagers', 'forage'));
  if (directives.ration === 'full') {
    answers.push(ordered('eatLess', { type: 'SetRation', level: 'thrifty' }));
  }
  const amount = Math.round(short ? level : 100 * richness);
  return { id: short ? 'hungry' : 'tired', amount, answers: [...answers, LEAVE] };
}

/** The nearest known area worth moving to, or null. */
function richerGround({ areas, chosen }: GroundsInfo, rules: ReturnRules): GroundInfo | null {
  const least = Math.max(rules.richFrom, (areas[chosen]?.richness ?? 1) + rules.richerBy);
  let best: GroundInfo | null = null;
  for (const ground of areas) {
    if (!ground.known || ground.area === chosen || ground.richness < least) continue;
    if (!best || far(ground) < far(best)) best = ground;
  }
  return best;
}

const far = ({ x, z }: GroundInfo) => Math.hypot(x, z);

function spider(facts: Facts, { departed }: AbsenceRecord): Situation | null {
  if (departed.spider === 0) return null;
  const { shares } = facts.directives;
  const kept = Math.floor(shares.forage * facts.rules.keepIn);
  const answers = more(facts, 'moreGuards', 'guard');
  if (kept > 0) answers.push(moved('fewerOut', kept, { kind: 'forage', by: -kept }));
  return { id: 'spider', amount: departed.spider, answers: [...answers, LEAVE] };
}

/** The young's chambers are crowded, or else a store is full. */
function room(facts: Facts): Situation | null {
  const chambers = facts.port.query({ type: 'Chambers' });
  if (!chambers) return null;
  const pace = facts.port.query({ type: 'Brood' })?.pace;
  if (chambers.crowded) {
    const answers = more(facts, 'digBrood', 'dig');
    if (pace !== 'restrained')
      answers.push(ordered('layLess', { type: 'SetLayingPace', pace: 'restrained' }));
    return { id: 'crowded', amount: youngShare(chambers), answers: [...answers, LEAVE] };
  }
  const { full, plenty } = chambers;
  // Plenty of sugar is good news, nothing to decide (M8-25).
  if (!full.protein && (!full.sugar || plenty)) return null;
  const answers = more(facts, 'digStore', 'dig');
  if (pace !== 'plentiful')
    answers.push(ordered('layMore', { type: 'SetLayingPace', pace: 'plentiful' }));
  return { id: 'full', amount: 100, answers: [...answers, LEAVE] };
}

const youngShare = ({ young, youngRoom }: ChambersInfo) =>
  Math.round((100 * young) / Math.max(1, youngRoom));

function ordered(id: AnswerId, command?: Command, amount = 0): Answer {
  return { id, amount, commands: command ? [command] : [], moves: [] };
}

function moved(id: AnswerId, amount: number, ...moves: Move[]): Answer {
  return { id, amount, commands: [], moves };
}

function dirty(facts: Facts): Situation | null {
  const level = facts.port.query({ type: 'Needs' })?.cleanliness.level ?? 100;
  if (level >= facts.rules.watchBelow) return null;
  const { shares } = facts.directives;
  const answers = more(facts, 'moreCleaners', 'clean');
  const n = Math.min(facts.rules.ants.clean, shares.forage);
  if (n > 0) {
    answers.push(moved('foragersClean', n, { kind: 'forage', by: -n }, { kind: 'clean', by: n }));
  }
  return { id: 'dirty', amount: Math.round(level), answers: [...answers, LEAVE] };
}

/** More of the free ants for `kind`, as many as the rules let; none without free ones. */
function more({ rules, free }: Facts, id: AnswerId, kind: keyof ReturnRules['ants']): Answer[] {
  const amount = Math.min(rules.ants[kind], free);
  return amount > 0 ? [moved(id, amount, { kind, by: amount })] : [];
}
