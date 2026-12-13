import type { NeedKind, NeedLevel, NeedStatus } from '@domain/colony/NeedsEvaluator';
import { MS_PER_DAY, MS_PER_MINUTE } from '@domain/core/units';
import type { GamePhase } from '@domain/time/GamePhase';
import { PHASE_TIME_POLICIES } from '@domain/time/TimePolicy';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export type { NeedKind, NeedStatus };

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
}

export interface HudViewModel {
  readonly phase: GamePhase;
  /** The colony's biological age in days, counted from 1. */
  readonly colonyDay: number;
  /** Biology runs faster than the normal game tempo (founding, debug accelerator). */
  readonly accelerated: boolean;
  readonly bioScale: number;
  /** Sugar and protein, in this order; empty without a colony. */
  readonly needs: readonly NeedMeter[];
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
    return {
      phase: time.phase,
      colonyDay: Math.floor(time.bioMs / MS_PER_DAY) + 1,
      accelerated: time.bioScale > PHASE_TIME_POLICIES.established.bioScale,
      bioScale: time.bioScale,
      needs: HudPresenter.#needs(port, time.bioScale, previous?.needs ?? NO_NEEDS),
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
    ];
    const same = next.length === previous.length && next.every((m, i) => sameMeter(m, previous[i]));
    return same ? previous : next;
  }
}

function meter(kind: NeedKind, need: NeedLevel, bioScale: number): NeedMeter {
  const minutesLeft = Number.isFinite(need.bioDaysLeft)
    ? Math.round((need.bioDaysLeft * MS_PER_DAY) / bioScale / MS_PER_MINUTE)
    : null;
  return { kind, level: Math.round(need.level), status: need.status, minutesLeft };
}

function sameMeter(a: NeedMeter, b: NeedMeter | undefined): boolean {
  return (
    b !== undefined &&
    a.kind === b.kind &&
    a.level === b.level &&
    a.status === b.status &&
    a.minutesLeft === b.minutesLeft
  );
}
