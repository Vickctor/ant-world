import { BROOD_BALANCE } from '@content/balance/brood';
import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import { QUEEN_BALANCE } from '@content/balance/queen';
import type { DepartureCause } from '@domain/colony/Departed';
import type { QueenTrouble } from '@domain/colony/Queen';
import type { LayingPace, RearingDirection } from '@domain/colony/Rearing';
import { MS_PER_DAY } from '@domain/core/units';
import type { ChronicleEntry } from '@domain/journal/ChronicleEntry';
import type { ChamberUse } from '../chamberInfo';
import type { QueenInfo } from '../queries/queenAnswers';
import type { BroodInfo, SimulationPort } from '../SimulationPort';
import { type NestGauge, nestGauge } from './nestOverview';
import { Presenter } from './Presenter';
import { type QueenLimit, queenLimits } from './queenLimits';

/** How she is, in a word: well, tired (lays less), or weak. */
export type QueenCondition = 'well' | 'tired' | 'weak';
/** Her laying by her age: coming into lay, in her prime, slowing, or old. */
export type QueenAgeing = 'young' | 'prime' | 'slowing' | 'old';

/** A line of her life story, with a key for the list. */
export interface QueenStoryLine extends ChronicleEntry {
  readonly key: number;
}

/** What the player's direction for soldiers brings (M8-01b, ADR-0110). */
export interface SoldiersCard {
  readonly direction: RearingDirection;
  /** The colony has learnt it: the upgrade's first level is made. */
  readonly open: boolean;
  readonly grown: number;
  readonly raising: number;
  /** The first of those hatches in about so many garden days (at least 1); null: none yet. */
  readonly firstDays: number | null;
  /** What it lacks to raise as many as asked; null: nothing. */
  readonly short: 'protein' | 'care' | null;
}

/** The chamber she is in. */
export interface QueenPlace {
  readonly use: ChamberUse | 'sun';
  readonly depthCm: number;
  /** The soil's moisture (percent); null where it is not followed. */
  readonly percent: number | null;
}

/** How she is and what is asked for her (M8-21, ADR-0165). */
export interface QueenCare {
  /** Her strength, percent. */
  readonly strength: number;
  /** What wears her down now; null: nothing. */
  readonly trouble: QueenTrouble | null;
  /** She is well again in about so many hours; null: she is, or something wears her down. */
  readonly wellInHours: number | null;
  readonly place: QueenPlace | null;
  /** What holds her laying back, the strongest first. */
  readonly limits: readonly QueenLimit[];
  /** How full the nest is of grown ants (M8-22); null where its room is not known. */
  readonly nest: NestGauge | null;
  /** She eats first in need. */
  readonly first: boolean;
  /** Nurses kept with her besides the usual ones, and at most; all of them together. */
  readonly escort: number;
  readonly mostEscort: number;
  readonly nurses: number;
  /** The colony has fewer nurses at work than the young and she want. */
  readonly fewNurses: boolean;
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
  /** The pace the player asked for (M8-01a). */
  readonly pace: LayingPace;
  /** What the nurses feed her a day for the eggs above the usual, 0 otherwise (µg of protein). */
  readonly extraProteinUg: number;
  /** She cannot be fed for the pace asked: the stores are short. */
  readonly underfed: boolean;
  /** The raising of soldiers (M8-01b). */
  readonly soldiers: SoldiersCard;
  readonly care: QueenCare;
  readonly gone: { readonly cause: DepartureCause; readonly daysAgo: number } | null;
  /** The new queen's raising, percent (M10-08); null without one under way. */
  readonly successorPercent: number | null;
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
const HOURS_PER_DAY = 24;
/** A pace this much below the one asked for is told. */
const UNDERFED_MARGIN = 0.05;
/** Raising this much fewer soldiers than asked is told. */
const SHORT_MARGIN = 0.1;
const NO_SOLDIERS: SoldiersCard = {
  direction: 'workers',
  open: false,
  grown: 0,
  raising: 0,
  firstDays: null,
  short: null,
};

/**
 * The queen's panel (M8-21) and her page in the field journal (M2-07d, ADR-0044): who she
 * is, how old, how she is and why, how much she lays and what holds it back, what is asked for
 * her, and her life story from the chronicle.
 */
export class QueenPresenter extends Presenter<QueenViewModel> {
  readonly #port: SimulationPort;
  #key = '';

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
  }

  /** Asks her to lay at `pace` (M8-01a): it holds from the next tick, until changed. */
  setPace(pace: LayingPace): void {
    this.#port.send({ type: 'SetLayingPace', pace });
  }

  /** Asks for larvae to be raised as soldiers, or not (M8-01b). */
  setSoldiers(direction: RearingDirection): void {
    this.#port.send({ type: 'SetSoldierRearing', direction });
  }

  /** Has her eat first in need, or not (M8-21). */
  setFirst(on: boolean): void {
    this.#port.send({ type: 'SetQueenFirst', on });
  }

  /** Keeps `nurses` more with her than usual, within the escort's size (M8-21). */
  setEscort(nurses: number): void {
    const wanted = Math.min(QUEEN_BALANCE.escort.most, Math.max(0, nurses));
    this.#port.send({ type: 'SetQueenEscort', nurses: wanted });
  }

  protected compute(previous: QueenViewModel): QueenViewModel {
    const port = this.#port;
    const queen = port.query({ type: 'Queen' });
    if (!queen) return NONE;
    const { bioMs: now, bioScale } = port.query({ type: 'Time' });
    const brood = port.query({ type: 'Brood' });
    const laying = brood?.laying;
    const feeding = feedingOf(brood);
    const soldiers = soldiersOf(brood, bioScale);
    const care = careOf(queen, brood, bioScale, placeOf(port, queen.chamber));
    const chronicle = port.query({ type: 'Chronicle' });
    const days = (from: number, to: number) => Math.max(0, Math.floor((to - from) / MS_PER_DAY));
    const ageDays = days(queen.bornAt, queen.gone ? queen.gone.at : now);
    const eggsPerDay = queen.gone ? 0 : Math.round((laying?.perDay ?? 0) * 10) / 10;
    const agePercent = queen.gone ? 0 : Math.round((laying?.age ?? 1) * 100);
    const condition = conditionOf(queen.condition);
    const colonyDay = Math.floor(now / MS_PER_DAY) + 1;
    const successorPercent = percentOf(queen.successor);
    const key = `${queen.id}|${queen.name}|${ageDays}|${colonyDay}|${condition}|${eggsPerDay}|${agePercent}|${chronicle.entries.length}|${queen.gone?.at}|${feeding.pace}|${feeding.extraProteinUg}|${feeding.underfed}|${Object.values(soldiers).join()}|${successorPercent}|${JSON.stringify(care)}`;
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
        ...feeding,
        soldiers,
        care,
        gone: queen.gone ? { cause: queen.gone.cause, daysAgo: days(queen.gone.at, now) } : null,
        successorPercent,
        story: storyOf(chronicle.entries, queen.id),
      },
    };
  }
}

function careOf(
  queen: QueenInfo,
  brood: BroodInfo | null,
  bioScale: number,
  place: QueenPlace | null,
): QueenCare {
  const { condition, trouble, healBioDays, first, escort, nurses } = queen;
  const heals = trouble === null && condition < 1 && !queen.gone && bioScale > 0;
  return {
    strength: Math.floor(condition * 100),
    trouble,
    wellInHours: heals ? Math.max(1, Math.ceil((healBioDays / bioScale) * HOURS_PER_DAY)) : null,
    place,
    limits: queen.gone ? [] : queenLimits(brood?.laying),
    nest: brood && brood.room > 0 ? nestGauge('ants', brood.ants, brood.room) : null,
    ...{ first, escort, nurses, mostEscort: QUEEN_BALANCE.escort.most },
    fewNurses: brood !== null && brood.nurses < brood.nursesWanted,
  };
}

/** The chamber she is in, as the chamber cards tell it. */
function placeOf(port: SimulationPort, chamber: number): QueenPlace | null {
  const at = port.query({ type: 'Chambers' })?.chambers.find(({ id }) => id === chamber);
  if (!at) return null;
  return {
    use: at.sunny ? 'sun' : at.use,
    depthCm: Math.round(at.depthMm / 10),
    percent: at.moisture === null ? null : Math.round(at.moisture * 100),
  };
}

function percentOf(share: number | null): number | null {
  return share === null ? null : Math.floor(share * 100);
}

/** The pace asked for, and what the nurses feed her for it. */
function feedingOf(brood: BroodInfo | null) {
  const pace = brood?.pace ?? 'usual';
  const { perDay = 0, pace: reached = 1 } = brood?.laying ?? {};
  const { pace: asked, extraEggMg } = BROOD_BALANCE.laying;
  const extra = reached > 1 ? perDay - perDay / reached : 0;
  return {
    pace,
    extraProteinUg: Math.round(extra * extraEggMg.protein * 1000),
    underfed: pace === 'plentiful' && perDay > 0 && reached < asked.plentiful - UNDERFED_MARGIN,
  };
}

function soldiersOf(brood: BroodInfo | null, bioScale: number): SoldiersCard {
  const info = brood?.soldiers;
  if (!info) return NO_SOLDIERS;
  const { direction, level, grown, raising, firstBioDays, protein, care } = info;
  const firstDays =
    firstBioDays === null || !(bioScale > 0)
      ? null
      : Math.max(1, Math.round(firstBioDays / bioScale));
  const least = Math.min(protein, care);
  const lacks = direction !== 'workers' && least < 1 - SHORT_MARGIN;
  const short = lacks ? (protein <= care ? 'protein' : 'care') : null;
  return { direction, open: level > 0, grown, raising, firstDays, short };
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
