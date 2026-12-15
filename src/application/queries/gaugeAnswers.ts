import type { NeedKind } from '@domain/colony/NeedsEvaluator';
import { NEED_KINDS } from '@domain/colony/NeedsEvaluator';
import type { GaugeLevel, GaugeWatch } from '@domain/journal/GaugeWatch';

export type { GaugeLevel };

/** One gauge's level and since when it holds (M2-07e, ADR-0045). */
export interface GaugeInfo {
  readonly kind: NeedKind;
  readonly level: GaugeLevel;
  /** The garden's time the level began. */
  readonly since: number;
  /** The level came by getting worse. */
  readonly worse: boolean;
}

export interface GaugesInfo {
  /** Changes whenever a level does. */
  readonly version: number;
  /** Sugar, protein, water, humidity and cleanliness, in this order. */
  readonly gauges: readonly GaugeInfo[];
}

/** The gauges as the port answers them: the same object while no level changed. */
export class GaugeAnswers {
  #info: GaugesInfo | null = null;

  info(watch: GaugeWatch): GaugesInfo | null {
    if (!watch.seen) return null;
    if (this.#info?.version === watch.version) return this.#info;
    this.#info = {
      version: watch.version,
      gauges: NEED_KINDS.map((kind, k) => ({
        kind,
        level: watch.level(k),
        since: watch.since(k),
        worse: watch.worse(k),
      })),
    };
    return this.#info;
  }
}
