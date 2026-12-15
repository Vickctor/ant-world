import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import type { DepartureCause } from '@domain/colony/Departed';
import { MS_PER_DAY } from '@domain/core/units';
import type { ChronicleEntry } from '@domain/journal/ChronicleEntry';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** How she is, in a word: well, tired (lays less), or weak. */
export type QueenCondition = 'well' | 'tired' | 'weak';
/** Her laying by her age: coming into lay, in her prime, slowing, or old. */
export type QueenAgeing = 'young' | 'prime' | 'slowing' | 'old';

/** A line of her life story, with a key for the list. */
export interface QueenStoryLine extends ChronicleEntry {
  readonly key: number;
}

export interface QueenPage {
  readonly id: number;
  readonly name: string;
  /** Whole biological days since she hatched (at her end, if she is gone). */
  readonly ageDays: number;
  /** The day of the colony's life it is on (from 1). */
  readonly colonyDay: number;
  readonly condition: QueenCondition;
  readonly ageing: QueenAgeing;
  /** Eggs a day now, and the share of her prime her age leaves her (percent). */
  readonly eggsPerDay: number;
  readonly agePercent: number;
  readonly gone: { readonly cause: DepartureCause; readonly daysAgo: number } | null;
  /** Newest first: her own lines, the colony's peaks and its brood's firsts. */
  readonly story: readonly QueenStoryLine[];
}

export interface QueenViewModel {
  /** Null without a queen, alive or remembered. */
  readonly page: QueenPage | null;
}

const NONE: QueenViewModel = { page: null };
/** The queen's laying factor from her age, below which she is slowing, and old. */
const SLOWING_BELOW = 0.95;
const OLD_BELOW = 0.7;
const YOUNG_DAYS = 365;

/**
 * The queen's page in the field journal (M2-07d, ADR-0040, ADR-0044): who she is, how old,
 * how she is in words, how much she lays and how her age bears on it, and her life story
 * from the chronicle.
 */
export class QueenPresenter extends Presenter<QueenViewModel> {
  readonly #port: SimulationPort;
  #key = '';

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
  }

  protected compute(previous: QueenViewModel): QueenViewModel {
    const port = this.#port;
    const queen = port.query({ type: 'Queen' });
    if (!queen) return NONE;
    const now = port.query({ type: 'Time' }).bioMs;
    const laying = port.query({ type: 'Brood' })?.laying;
    const chronicle = port.query({ type: 'Chronicle' });
    const days = (from: number, to: number) => Math.max(0, Math.floor((to - from) / MS_PER_DAY));
    const ageDays = days(queen.bornAt, queen.gone ? queen.gone.at : now);
    const eggsPerDay = queen.gone ? 0 : Math.round((laying?.perDay ?? 0) * 10) / 10;
    const agePercent = queen.gone ? 0 : Math.round((laying?.age ?? 1) * 100);
    const condition = conditionOf(queen.condition);
    const colonyDay = Math.floor(now / MS_PER_DAY) + 1;
    const key = `${queen.id}|${queen.name}|${ageDays}|${colonyDay}|${condition}|${eggsPerDay}|${agePercent}|${chronicle.entries.length}|${queen.gone?.at}`;
    if (key === this.#key) return previous;
    this.#key = key;
    return {
      page: {
        id: queen.id,
        name: queen.name,
        ageDays,
        colonyDay,
        condition: queen.gone ? 'weak' : condition,
        ageing: ageingOf(ageDays, agePercent / 100),
        eggsPerDay,
        agePercent,
        gone: queen.gone ? { cause: queen.gone.cause, daysAgo: days(queen.gone.at, now) } : null,
        story: storyOf(chronicle.entries, queen.id),
      },
    };
  }
}

function conditionOf(condition: number): QueenCondition {
  if (condition >= 1) return 'well';
  return condition >= CHRONICLE_BALANCE.queen.weakBelow ? 'tired' : 'weak';
}

function ageingOf(ageDays: number, share: number): QueenAgeing {
  if (ageDays < YOUNG_DAYS) return 'young';
  if (share >= SLOWING_BELOW) return 'prime';
  return share >= OLD_BELOW ? 'slowing' : 'old';
}

/** Her lines, the peaks and the brood's stamps, newest first. */
function storyOf(entries: readonly ChronicleEntry[], queenId: number): QueenStoryLine[] {
  const story: QueenStoryLine[] = [];
  for (let key = entries.length - 1; key >= 0; key--) {
    const entry = entries[key];
    if (!entry) continue;
    const hers = entry.antId === queenId || entry.category === 'queen';
    const colony = entry.kind === 'peak' || (entry.kind === 'stamp' && entry.category === 'brood');
    if (hers || colony) story.push({ ...entry, key });
  }
  return story;
}
