import type { DomainEventType } from '@domain/core/DomainEvent';
import type { CatchUpReport } from '../catchup/CatchUpGapPolicy';
import { Presenter } from './Presenter';

/** The events the debug panel counts of the last long absence. */
export const AWAY_DEBUG_EVENTS = [
  'WeatherChanged',
  'FoodAppeared',
  'FoodFound',
  'AphidsFound',
  'AntHatched',
  'AntDeparted',
] as const satisfies readonly DomainEventType[];

export type AwayDebugEvent = (typeof AWAY_DEBUG_EVENTS)[number];

/** The `/?debug` panel's absences (M2-05): the last catch-up and what it brought. */
export interface AwayDebugViewModel {
  readonly gaps: number;
  readonly discardedMs: number;
  readonly droppedMs: number;
  /** The last catch-up; null before the first. */
  readonly last: {
    readonly mode: 'replay' | 'away';
    readonly spanMs: number;
    readonly restedMs: number;
    readonly steps: number;
    readonly stepMs: number;
    readonly workMs: number;
    readonly slices: number;
  } | null;
  /** The last long absence's events, by kind. */
  readonly events: Readonly<Record<AwayDebugEvent, number>>;
}

export interface AwayDebugSource {
  readonly gaps: {
    readonly count: number;
    readonly discardedMs: number;
    readonly droppedMs: number;
    readonly last: CatchUpReport | null;
  };
  readonly journal: { count(type: DomainEventType): number };
}

/** The absences for the debug panel (M2-05); refreshed with the other presenters. */
export class AwayDebugPresenter extends Presenter<AwayDebugViewModel> {
  readonly #source: AwayDebugSource;

  constructor(source: AwayDebugSource) {
    super(AwayDebugPresenter.#build(source, null));
    this.#source = source;
  }

  protected compute(previous: AwayDebugViewModel): AwayDebugViewModel {
    return AwayDebugPresenter.#build(this.#source, previous);
  }

  static #build(source: AwayDebugSource, previous: AwayDebugViewModel | null): AwayDebugViewModel {
    const { gaps, journal } = source;
    const report = gaps.last;
    const last =
      report === null
        ? null
        : previous?.last &&
            previous.last.slices === report.slices &&
            previous.last.workMs === report.workMs
          ? previous.last
          : {
              mode: report.plan.mode,
              spanMs: report.plan.toWall - report.plan.fromWall,
              restedMs: report.plan.liveFrom - report.plan.fromWall,
              steps: report.plan.steps,
              stepMs: report.plan.stepMs,
              workMs: report.workMs,
              slices: report.slices,
            };
    const counts = {} as Record<AwayDebugEvent, number>;
    let same = previous !== null;
    for (const type of AWAY_DEBUG_EVENTS) {
      counts[type] = journal.count(type);
      if (previous && previous.events[type] !== counts[type]) same = false;
    }
    return {
      gaps: gaps.count,
      discardedMs: gaps.discardedMs,
      droppedMs: gaps.droppedMs,
      last,
      events: same && previous ? previous.events : counts,
    };
  }
}
