import { DAY_SIGNS, type DaySign, type FlightStop } from '@domain/flight/flightDay';
import { FLIGHT_NEEDS, type FlightNeed } from '@domain/flight/flightNeeds';
import type { UpgradeId } from '@domain/projects/Upgrade';
import type { FlightInfo } from '../flightInfo';
import type { SimulationPort } from '../SimulationPort';
import type { NoteQuiet } from './DecisionNotePresenter';
import { keepSame } from './keepSame';
import { Presenter } from './Presenter';
import { Told } from './Told';

/** Where the colony is on the way to its flight. */
export type FlightStage =
  'off' | 'resting' | 'preparing' | 'growing' | 'waiting' | 'flying' | 'flown';

/** A need's line: its numbers, as the sentence of its kind wants them. */
export interface NeedLine {
  readonly id: FlightNeed;
  readonly met: boolean;
  readonly count: number;
  readonly goal: number;
  /** For the nursery: the upgrades still to be made; for the queen: what she lacks. */
  readonly upgrades: readonly UpgradeId[];
  readonly lacks: 'age' | 'strength' | null;
}

export interface FlightAlates {
  readonly queens: number;
  readonly males: number;
  readonly percent: number;
}

export interface FlightSky {
  readonly signs: readonly { readonly id: DaySign; readonly good: boolean }[];
  readonly count: number;
  readonly stop: FlightStop | null;
}

/** The queens under way: on the mound, gone, and caught; and how well they are guarded. */
export interface FlightCourse {
  readonly percent: number;
  readonly ground: number;
  readonly away: number;
  readonly lost: number;
  readonly guarded: number;
}

/** The part of the queen's panel about the flight (M6). */
export interface FlightPage {
  readonly stage: FlightStage;
  readonly wanted: boolean;
  readonly needs: readonly NeedLine[];
  readonly alates: FlightAlates | null;
  readonly sky: FlightSky;
  readonly course: FlightCourse | null;
}

export type FlightAnswer = 'start' | 'guard';

/** The card among the news: a good day to fly, or the flight itself. */
export interface FlightCard {
  readonly kind: 'ready' | 'flying';
  readonly signs: number;
  readonly answers: readonly FlightAnswer[];
  readonly course: FlightCourse | null;
}

export type FlightNews =
  | { readonly kind: 'begun' | 'grown'; readonly queens: number; readonly males: number }
  | { readonly kind: 'gone'; readonly count: number };

export type FlightRecord = FlightInfo['results'][number];

export interface FlightViewModel {
  readonly page: FlightPage | null;
  readonly card: FlightCard | null;
  readonly news: FlightNews | null;
  /** The flight that is just over: its page, until the player has read it. */
  readonly over: FlightRecord | null;
  /** For the album: every flight, and the years without one. */
  readonly flights: readonly FlightRecord[];
  readonly hardYears: readonly number[];
}

export interface FlightRules {
  /** How long the news stays (real ms), and a card put away stays away (garden ms). */
  readonly toldMs: number;
  readonly awayMs: number;
  /** The most squads there can be. */
  readonly mostSquads: number;
  /** The game offers the flight on a day with so many good signs. */
  readonly offerSigns: number;
}

const NOTHING: FlightViewModel = {
  page: null,
  card: null,
  news: null,
  over: null,
  flights: [],
  hardYears: [],
};

/**
 * The nuptial flight on screen (M6, ADR-0188): what the colony still needs, the winged ants'
 * raising and the day's weather on the queen's panel; a card on a good day and while they fly;
 * and the page of the flight that is over.
 */
export class FlightPresenter extends Presenter<FlightViewModel> {
  readonly #port: SimulationPort;
  readonly #rules: FlightRules;
  readonly #quiet: NoteQuiet;
  readonly #news: Told<FlightNews>;
  /** The card is put away until then (garden ms). */
  #awayUntil = 0;

  constructor(port: SimulationPort, rules: FlightRules, quiet: NoteQuiet) {
    super(NOTHING);
    this.#port = port;
    this.#rules = rules;
    this.#quiet = quiet;
    this.#news = new Told(port, rules.toldMs);
    this.listen(
      port.on('AlatesBegun', ({ queens, males }) => {
        this.#news.tell({ kind: 'begun', queens, males });
      }),
      port.on('AlatesGrown', ({ queens, males }) => {
        this.#news.tell({ kind: 'grown', queens, males });
      }),
      port.on('AlatesGone', ({ count }) => this.#news.tell({ kind: 'gone', count })),
    );
  }

  /** Whether winged ants should be raised (M6-01). */
  setWanted(on: boolean): void {
    this.#port.send({ type: 'SetAlateRearing', on });
  }

  answer(answer: FlightAnswer): void {
    if (answer === 'start') this.#port.send({ type: 'StartFlight' });
    else this.#guard();
    this.refresh();
  }

  dismiss(): void {
    this.#awayUntil = this.#now() + this.#rules.awayMs;
    this.refresh();
  }

  /** The player has read the page of the flight that is over. */
  read(): void {
    if (this.getSnapshot().over) this.#port.send({ type: 'SeeFlight' });
  }

  protected compute(previous: FlightViewModel): FlightViewModel {
    const info = this.#port.query({ type: 'Flight' });
    if (!info) return NOTHING;
    const next: FlightViewModel = {
      page: pageOf(info),
      card: this.#cardOf(info),
      news: this.#news.current,
      over: info.unseen && !this.#quiet.busy ? (info.results.at(-1) ?? null) : null,
      flights: info.results,
      hardYears: info.hardYears,
    };
    return keepSame(previous, next);
  }

  #cardOf(info: FlightInfo): FlightCard | null {
    if (this.#quiet.busy) return null;
    const { swarm, day } = info;
    const offered = day.stop === null && day.count >= this.#rules.offerSigns;
    if (!swarm && (!offered || this.#now() < this.#awayUntil)) return null;
    const answers: FlightAnswer[] = swarm ? [] : ['start'];
    if (this.#guards(info) > 0) answers.push('guard');
    return {
      kind: swarm ? 'flying' : 'ready',
      signs: day.count,
      answers,
      course: courseOf(info),
    };
  }

  /** Ants a new squad by the way out would have; 0: none can go, or one is there. */
  #guards({ post, guardSize }: FlightInfo): number {
    const squads = this.#port.query({ type: 'Squads' });
    if (!squads || squads.squads.length >= this.#rules.mostSquads) return 0;
    if (squads.squads.some(({ x, z }) => x === post.x && z === post.z)) return 0;
    return Math.min(squads.free, guardSize);
  }

  #guard(): void {
    const info = this.#port.query({ type: 'Flight' });
    if (!info) return;
    const count = this.#guards(info);
    const { x, z } = info.post;
    if (count > 0) this.#port.send({ type: 'FormSquad', x, z, count, foodId: null, preyId: null });
  }

  #now(): number {
    return this.#port.query({ type: 'Time' }).worldMs;
  }
}

function pageOf(info: FlightInfo): FlightPage {
  const { alates, day, needs, wanted } = info;
  return {
    stage: stageOf(info),
    wanted,
    needs: FLIGHT_NEEDS.filter((id) => id !== 'winters' || needs.winters.goal > 0).map((id) =>
      needLine(id, needs),
    ),
    alates: alates && {
      queens: alates.queens,
      males: alates.males,
      percent: Math.floor(alates.grown * 100),
    },
    sky: {
      signs: DAY_SIGNS.map((id) => ({ id, good: day.signs[id] })),
      count: day.count,
      stop: day.stop,
    },
    course: courseOf(info),
  };
}

function stageOf(info: FlightInfo): FlightStage {
  if (info.swarm) return 'flying';
  if (info.alates) return info.alates.grown >= 1 ? 'waiting' : 'growing';
  if (info.flownThisYear) return 'flown';
  if (!info.wanted) return 'off';
  return info.rearingTime && info.needs.winters.met ? 'preparing' : 'resting';
}

function needLine(id: FlightNeed, needs: FlightInfo['needs']): NeedLine {
  const line = { id, met: needs[id].met, upgrades: [], lacks: null };
  switch (id) {
    case 'winters':
    case 'workers':
      return { ...line, count: needs[id].count, goal: needs[id].goal };
    case 'plenty': {
      const { hours, goal } = needs.plenty;
      return { ...line, count: Math.min(goal, Math.floor(hours)), goal };
    }
    case 'nursery': {
      const { chambers, goal, missing } = needs.nursery;
      return { ...line, count: chambers, goal, upgrades: missing };
    }
    case 'queen': {
      const { grownUp, strong } = needs.queen;
      const lacks = grownUp ? 'strength' : 'age';
      return { ...line, count: 0, goal: 0, lacks: grownUp && strong ? null : lacks };
    }
  }
}

function courseOf({ swarm, alates }: FlightInfo): FlightCourse | null {
  if (!swarm || !alates) return null;
  const away = Math.round(alates.queens * swarm.away);
  const lost = Math.min(alates.queens - away, Math.round(alates.queens * swarm.lost));
  return {
    percent: Math.min(100, Math.round((swarm.passedMs / swarm.wholeMs) * 100)),
    ...{ away, lost, ground: alates.queens - away - lost },
    guarded: Math.round(swarm.guarded * 100),
  };
}
