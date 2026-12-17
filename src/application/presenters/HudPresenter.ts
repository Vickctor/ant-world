import type { WeatherKind } from '@domain/climate/Weather';
import type { NeedKind, NeedLevel, NeedStatus } from '@domain/colony/NeedsEvaluator';
import { MS_PER_DAY, MS_PER_MINUTE } from '@domain/core/units';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { GamePhase } from '@domain/time/GamePhase';
import type { Season, SeasonPart } from '@domain/time/Season';
import { PHASE_TIME_POLICIES } from '@domain/time/TimePolicy';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export type { NeedKind, NeedStatus, WeatherKind };

/** One meter on the HUD (M1-04). */
export interface NeedMeter {
  readonly kind: NeedKind;
  /** 0..100, in whole percent. */
  readonly level: number;
  readonly status: NeedStatus;
  /**
   * Real time until the store runs out at today's use and the current tempo, in whole
   * minutes; null when nothing uses it.
   */
  readonly minutesLeft: number | null;
  /** Cleanliness (M1-10): the waste in the nest, in tenths of a mg; 0 for the others. */
  readonly wasteTenthsMg: number;
}

/** One coming hour of the forecast (M1-09). */
export interface ForecastHour {
  /** When the hour begins (epoch ms, the garden's time). */
  readonly at: number;
  readonly kind: WeatherKind;
}

/** The garden's weather on the HUD (M1-09). */
export interface WeatherBadge {
  readonly kind: WeatherKind;
  /** Since when (epoch ms, the garden's time). */
  readonly since: number;
  /** The debug panel holds it. */
  readonly forced: boolean;
  /** The ants wait it out in the nest. */
  readonly sheltering: boolean;
  /** The midday rest in drought or heat (M1-12): the ants keep in until the afternoon. */
  readonly middayRest: boolean;
  /** The coming hours, one per hour. */
  readonly forecast: readonly ForecastHour[];
}

/** The garden's season (M4-01): its third, the date and the air. */
export interface SeasonBadge {
  readonly season: Season;
  readonly part: SeasonPart;
  readonly month: number;
  readonly dayOfMonth: number;
  /** The air by the ground, whole °C. */
  readonly airC: number;
  /** The queen's chamber, whole °C (M4-02); null without a garden. */
  readonly nestC: number | null;
  /** Too cold for anyone to go out (M4-02). */
  readonly tooCold: boolean;
}

/** The colony's head count (M2-01): its adults and young. */
export interface Census {
  readonly ants: number;
  readonly eggs: number;
  readonly larvae: number;
  readonly pupae: number;
  /** How many grown ants the nest has room for (M2-07). */
  readonly room: number;
  /** How many young the brood chambers have room for (M3-02c). */
  readonly youngRoom: number;
}

export interface HudViewModel {
  /** The colony's name (M2-03); empty when it has none. */
  readonly colonyName: string;
  readonly difficulty: DifficultyId;
  readonly phase: GamePhase;
  /** The colony's biological age in days, counted from 1. */
  readonly colonyDay: number;
  /** Biology runs faster than the normal game tempo (founding, debug accelerator). */
  readonly accelerated: boolean;
  readonly bioScale: number;
  /** Sugar, protein, water, humidity and cleanliness, in this order; empty without a colony. */
  readonly needs: readonly NeedMeter[];
  /** Null without a garden. */
  readonly weather: WeatherBadge | null;
  /** Null before the world has a year. */
  readonly season: SeasonBadge | null;
  /** The adults and the young (M2-01); null without a colony. */
  readonly census: Census | null;
}

const NO_NEEDS: readonly NeedMeter[] = [];

/** The colony HUD's data: phase, age, tempo and the meters. */
export class HudPresenter extends Presenter<HudViewModel> {
  readonly #port: SimulationPort;

  constructor(port: SimulationPort) {
    super(HudPresenter.#build(port, null));
    this.#port = port;
  }

  protected compute(previous: HudViewModel): HudViewModel {
    return HudPresenter.#build(this.#port, previous);
  }

  static #build(port: SimulationPort, previous: HudViewModel | null): HudViewModel {
    const time = port.query({ type: 'Time' });
    const game = port.query({ type: 'Game' });
    return {
      colonyName: game.colonyName,
      difficulty: game.difficulty,
      phase: time.phase,
      colonyDay: Math.floor(time.bioMs / MS_PER_DAY) + 1,
      accelerated: time.bioScale > PHASE_TIME_POLICIES.established.bioScale,
      bioScale: time.bioScale,
      needs: HudPresenter.#needs(port, time.bioScale, previous?.needs ?? NO_NEEDS),
      weather: HudPresenter.#weather(port, previous?.weather ?? null),
      season: HudPresenter.#season(port, previous?.season ?? null),
      census: HudPresenter.#census(port, previous?.census ?? null),
    };
  }

  /** The head count; the previous one while nobody came or went. */
  static #census(port: SimulationPort, previous: Census | null): Census | null {
    const info = port.query({ type: 'Brood' });
    if (!info) return null;
    const youngRoom = port.query({ type: 'Chambers' })?.youngRoom ?? 0;
    if (
      previous &&
      previous.ants === info.ants &&
      previous.eggs === info.eggs &&
      previous.larvae === info.larvae &&
      previous.pupae === info.pupae &&
      previous.room === info.room &&
      previous.youngRoom === youngRoom
    ) {
      return previous;
    }
    const { ants, eggs, larvae, pupae, room } = info;
    return { ants, eggs, larvae, pupae, room, youngRoom };
  }

  /** The season; the previous badge while the date and the whole degrees stay. */
  static #season(port: SimulationPort, previous: SeasonBadge | null): SeasonBadge | null {
    const info = port.query({ type: 'Season' });
    if (!info) return null;
    // `|| 0`: no "−0 °C" for a whisker below freezing.
    const airC = Math.round(info.airC) || 0;
    const nestC = info.nestC === null ? null : Math.round(info.nestC) || 0;
    if (
      previous &&
      previous.season === info.season &&
      previous.part === info.part &&
      previous.month === info.month &&
      previous.dayOfMonth === info.dayOfMonth &&
      previous.airC === airC &&
      previous.nestC === nestC &&
      previous.tooCold === info.tooCold
    ) {
      return previous;
    }
    const { season, part, month, dayOfMonth, tooCold } = info;
    return { season, part, month, dayOfMonth, airC, nestC, tooCold };
  }

  /** The weather; the previous badge while the hour and the weather stay. */
  static #weather(port: SimulationPort, previous: WeatherBadge | null): WeatherBadge | null {
    const info = port.query({ type: 'Weather' });
    if (!info) return null;
    const middayRest = port.query({ type: 'Day' })?.middayRest ?? false;
    const first = info.slotStart + info.slotMs;
    if (
      previous &&
      previous.kind === info.kind &&
      previous.middayRest === middayRest &&
      previous.since === info.since &&
      previous.forced === (info.forced !== null) &&
      previous.forecast[0]?.at === first &&
      previous.forecast.length === info.forecast.length &&
      previous.forecast.every((hour, k) => hour.kind === info.forecast[k])
    ) {
      return previous;
    }
    return {
      kind: info.kind,
      since: info.since,
      forced: info.forced !== null,
      sheltering: info.sheltering,
      middayRest,
      forecast: info.forecast.map((kind, k) => ({ at: first + k * info.slotMs, kind })),
    };
  }

  /** The meters; the previous list when none changed, so the HUD does not re-render. */
  static #needs(
    port: SimulationPort,
    bioScale: number,
    previous: readonly NeedMeter[],
  ): readonly NeedMeter[] {
    const report = port.query({ type: 'Needs' });
    if (!report) return NO_NEEDS;
    const next = [
      meter('sugar', report.sugar, bioScale),
      meter('protein', report.protein, bioScale),
      meter('water', report.water, bioScale),
      meter('humidity', report.humidity, bioScale),
      meter('cleanliness', report.cleanliness, bioScale),
    ];
    const same = next.length === previous.length && next.every((m, i) => sameMeter(m, previous[i]));
    return same ? previous : next;
  }
}

function meter(kind: NeedKind, need: NeedLevel, bioScale: number): NeedMeter {
  const minutesLeft = Number.isFinite(need.bioDaysLeft)
    ? Math.round((need.bioDaysLeft * MS_PER_DAY) / bioScale / MS_PER_MINUTE)
    : null;
  const wasteTenthsMg = kind === 'cleanliness' ? Math.round(need.storeMg * 10) : 0;
  return { kind, level: Math.round(need.level), status: need.status, minutesLeft, wasteTenthsMg };
}

function sameMeter(a: NeedMeter, b: NeedMeter | undefined): boolean {
  return (
    b !== undefined &&
    a.kind === b.kind &&
    a.level === b.level &&
    a.status === b.status &&
    a.minutesLeft === b.minutesLeft &&
    a.wasteTenthsMg === b.wasteTenthsMg
  );
}
