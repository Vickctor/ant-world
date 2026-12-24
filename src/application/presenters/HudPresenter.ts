import type { WeatherKind } from '@domain/climate/Weather';
import type { NeedLevel } from '@domain/colony/NeedsEvaluator';
import type { NeedKind, NeedStatus } from '@domain/colony/needKinds';
import { MS_PER_DAY, MS_PER_MINUTE } from '@domain/core/units';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { GamePhase } from '@domain/time/GamePhase';
import type { Season, SeasonPart } from '@domain/time/Season';
import { PHASE_TIME_POLICIES } from '@domain/time/TimePolicy';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import { type WeatherBadge, weatherBadge } from './weatherBadge';

export type { DewBadge, DewLevel, ForecastHour, WeatherBadge } from './weatherBadge';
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
  /** A store meter's store, whole mg, shown beside the percent (M5-02g); null for the others. */
  readonly storeMg: number | null;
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
    super(HudPresenter.#build(port));
    this.#port = port;
  }

  protected compute(): HudViewModel {
    return HudPresenter.#build(this.#port);
  }

  static #build(port: SimulationPort): HudViewModel {
    const time = port.query({ type: 'Time' });
    const game = port.query({ type: 'Game' });
    return {
      colonyName: game.colonyName,
      difficulty: game.difficulty,
      phase: time.phase,
      colonyDay: Math.floor(time.bioMs / MS_PER_DAY) + 1,
      accelerated: time.bioScale > PHASE_TIME_POLICIES.established.bioScale,
      bioScale: time.bioScale,
      needs: HudPresenter.#needs(port, time.bioScale),
      weather: weatherBadge(port),
      season: HudPresenter.#season(port),
      census: HudPresenter.#census(port),
    };
  }

  /** The head count. */
  static #census(port: SimulationPort): Census | null {
    const info = port.query({ type: 'Brood' });
    if (!info) return null;
    const youngRoom = port.query({ type: 'Chambers' })?.youngRoom ?? 0;
    const { ants, eggs, larvae, pupae, room } = info;
    return { ants, eggs, larvae, pupae, room, youngRoom };
  }

  /** The season, in whole degrees. */
  static #season(port: SimulationPort): SeasonBadge | null {
    const info = port.query({ type: 'Season' });
    if (!info) return null;
    // `|| 0`: no "−0 °C" for a whisker below freezing.
    const airC = Math.round(info.airC) || 0;
    const nestC = info.nestC === null ? null : Math.round(info.nestC) || 0;
    const { season, part, month, dayOfMonth, tooCold } = info;
    return { season, part, month, dayOfMonth, airC, nestC, tooCold };
  }

  /** The meters. */
  static #needs(port: SimulationPort, bioScale: number): readonly NeedMeter[] {
    const report = port.query({ type: 'Needs' });
    if (!report) return NO_NEEDS;
    return [
      meter('sugar', report.sugar, bioScale),
      meter('protein', report.protein, bioScale),
      meter('water', report.water, bioScale),
      meter('humidity', report.humidity, bioScale),
      meter('cleanliness', report.cleanliness, bioScale),
    ];
  }
}

function meter(kind: NeedKind, need: NeedLevel, bioScale: number): NeedMeter {
  const minutesLeft = Number.isFinite(need.bioDaysLeft)
    ? Math.round((need.bioDaysLeft * MS_PER_DAY) / bioScale / MS_PER_MINUTE)
    : null;
  const wasteTenthsMg = kind === 'cleanliness' ? Math.round(need.storeMg * 10) : 0;
  const storeMg = need.fullMg > 0 ? Math.round(need.storeMg) : null;
  const level = Math.round(need.level);
  return { kind, level, status: need.status, minutesLeft, wasteTenthsMg, storeMg };
}
