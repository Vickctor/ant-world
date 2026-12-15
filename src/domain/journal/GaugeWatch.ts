import { NEED_KINDS, type NeedKind } from '../colony/NeedsEvaluator';
import type { StateHasher } from '../core/StateHasher';
import { finite, flag, list, oneOf, record } from '../sim/saveFields';

/** A gauge's four levels, from good to bad (M2-07e, ADR-0045). */
export const GAUGE_LEVELS = ['fine', 'watch', 'trouble', 'urgent'] as const;
export type GaugeLevel = (typeof GAUGE_LEVELS)[number];

/** Where the levels begin (content/balance/gauges.ts). */
export interface GaugeThresholds {
  readonly watchBelow: number;
  readonly troubleBelow: number;
  readonly urgentBelow: number;
  /** How far above a line a gauge must climb to step back over it. */
  readonly recoverMargin: number;
}

/** One gauge as the save keeps it (schema 21). */
export interface SavedGauge {
  readonly kind: NeedKind;
  readonly level: GaugeLevel;
  /** The garden's time the level began. */
  readonly since: number;
  /** Whether the level came by getting worse (the news tells only those). */
  readonly worse: boolean;
}

const COUNT = NEED_KINDS.length;

/** The level of `value` (0..100), without memory. */
export function gaugeLevelOf(value: number, t: GaugeThresholds): number {
  if (value < t.urgentBelow) return 3;
  if (value < t.troubleBelow) return 2;
  return value < t.watchBelow ? 1 : 0;
}

/**
 * The levels of the colony's five gauges and since when each holds (M2-07e, ADR-0045). A level
 * changes only when the value crosses its line (and to a better one only by the margin), so
 * a lasting trouble is told once, and again only when its level changes.
 */
export class GaugeWatch {
  readonly #levels = new Uint8Array(COUNT);
  readonly #since = new Float64Array(COUNT);
  readonly #worse = new Uint8Array(COUNT);
  #seen = false;
  #version = 0;

  constructor(saved: readonly SavedGauge[] = []) {
    for (const gauge of saved) {
      const k = NEED_KINDS.indexOf(gauge.kind);
      this.#levels[k] = GAUGE_LEVELS.indexOf(gauge.level);
      this.#since[k] = gauge.since;
      this.#worse[k] = gauge.worse ? 1 : 0;
      this.#seen = true;
    }
  }

  /** Whether the gauges were read at all; before that, nothing is known of them. */
  get seen(): boolean {
    return this.#seen;
  }

  /** Changes whenever a level does. */
  get version(): number {
    return this.#version;
  }

  level(k: number): GaugeLevel {
    return GAUGE_LEVELS[this.#levels[k] ?? 0] ?? 'fine';
  }

  since(k: number): number {
    return this.#since[k] ?? 0;
  }

  worse(k: number): boolean {
    return this.#worse[k] === 1;
  }

  /**
   * Gauge `k` reads `value` at the garden's time `worldMs`. The first reading after a new game
   * or an older save is taken as known: it is not news.
   */
  observe(k: number, value: number, worldMs: number, t: GaugeThresholds): void {
    const current = this.#levels[k] ?? 0;
    const raw = gaugeLevelOf(value, t);
    const next = !this.#seen
      ? raw
      : raw >= current
        ? raw
        : Math.min(current, gaugeLevelOf(value - t.recoverMargin, t));
    if (this.#seen && next === current) return;
    this.#worse[k] = this.#seen && next > current ? 1 : 0;
    this.#levels[k] = next;
    this.#since[k] = worldMs;
    this.#version++;
  }

  /** The first readings are in. */
  settle(): void {
    this.#seen = true;
  }

  data(): SavedGauge[] {
    if (!this.#seen) return [];
    return NEED_KINDS.map((kind, k) => ({
      kind,
      level: this.level(k),
      since: this.since(k),
      worse: this.worse(k),
    }));
  }

  hashInto(hasher: StateHasher): void {
    hasher.bool(this.#seen);
    // The time a level began follows the garden's clock (as ChronicleWatch's day does).
    for (let k = 0; k < COUNT; k++) hasher.uint32(this.#levels[k] ?? 0).bool(this.worse(k));
  }
}

/** The save's gauges (schema 21): none, or all five once read. */
export function parseGauges(raw: unknown, path: string): SavedGauge[] {
  const gauges = list(raw, path).map((item, k) => {
    const at = `${path}.${k}`;
    const g = record(item, at);
    return {
      kind: oneOf(g.kind, NEED_KINDS, `${at}.kind`),
      level: oneOf(g.level, GAUGE_LEVELS, `${at}.level`),
      since: finite(g.since, `${at}.since`),
      worse: flag(g.worse, `${at}.worse`),
    };
  });
  return gauges;
}
