import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import { LACK_HUNGER, LACK_THIRST } from '../colony/Hardship';
import { MS_PER_MINUTE } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { ChronicleScribe } from './ChronicleScribe';
import type { ChronicleWatch } from './ChronicleWatch';

/** The rules of the chronicle's own lines (content/balance/chronicle.ts). */
export interface ChronicleRules {
  readonly famineBeginDays: number;
  readonly peakMarks: readonly number[];
  readonly queen: { readonly ageMarks: readonly number[]; readonly weakBelow: number };
}

/** The share of her prime the queen lays at from her age alone, 0 … 1 (QueenLaying.ageFactor). */
export type QueenAge = (colony: Colony, bioMs: number) => number;

/**
 * The chronicle's rules that are not events (M2-07c, ADR-0043), every second and in every step
 * of a catch-up alike: when a garden day ends, its row of numbers; a famine's start and end;
 * a new peak of workers; the rain's minutes; the queen's ageing and weakening (M2-07d). The garden's time decides, so a long step gives
 * the same rows as many short ones.
 */
export class ChronicleSystem implements SimSystem {
  readonly id = 'chronicle';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #scribe: ChronicleScribe;
  readonly #rules: ChronicleRules;
  readonly #queenAge: QueenAge;

  constructor(scribe: ChronicleScribe, rules: ChronicleRules, queenAge: QueenAge) {
    this.#scribe = scribe;
    this.#rules = rules;
    this.#queenAge = queenAge;
  }

  update({ state }: SystemContext): void {
    const colony = state.colony;
    if (!colony || colony.population.size === 0) return;
    const watch = state.chronicle.watch;
    const worldMs = state.clock.worldMs;
    const today = this.#scribe.dayOf(worldMs);
    if (watch.day === null) this.#start(colony, watch, today);
    if (watch.worldMs !== null && state.weather?.kind === 'rain') {
      watch.rainMs += Math.max(0, worldMs - watch.worldMs);
    }
    watch.worldMs = worldMs;
    if (watch.day !== null && today > watch.day) this.#closeDays(colony, watch, today, state);
    this.#famine(state, colony, watch);
    this.#peak(state, colony, watch);
    this.#queen(state, colony, watch);
  }

  /**
   * The chronicle's first run (a new game, or an older save): what already holds is taken as
   * known, so a loaded colony of 120 is not told it reached 10, 40 and 75 just now.
   */
  #start(colony: Colony, watch: ChronicleWatch, today: number): void {
    watch.resetDay(today);
    const begin = this.#rules.famineBeginDays;
    watch.hunger = (colony.hardship.days[LACK_HUNGER] ?? 0) >= begin;
    watch.thirst = (colony.hardship.days[LACK_THIRST] ?? 0) >= begin;
    for (const at of this.#rules.peakMarks) if (colony.record.peakWorkers >= at) watch.peak = at;
  }

  /** The days up to `today` have ended: a row for each (the ones slept through count nothing). */
  #closeDays(colony: Colony, watch: ChronicleWatch, today: number, state: SimState): void {
    const series = state.chronicle.series;
    for (let day = watch.day ?? today; day < today; day++) {
      series.add({
        day,
        workers: colony.workers,
        eggs: colony.brood.count(STAGE_EGG),
        larvae: colony.brood.count(STAGE_LARVA),
        pupae: colony.brood.count(STAGE_PUPA),
        sugarMg: colony.stores.amount('sugar'),
        proteinMg: colony.stores.amount('protein'),
        waterMg: colony.stores.amount('water'),
        hatched: watch.hatched,
        departed: watch.departed,
        foods: watch.foods,
        rainMinutes: Math.round(watch.rainMs / MS_PER_MINUTE),
      });
      watch.resetDay(day + 1);
    }
  }

  #famine(state: SimState, colony: Colony, watch: ChronicleWatch): void {
    const begin = this.#rules.famineBeginDays;
    const hunger = colony.hardship.days[LACK_HUNGER] ?? 0;
    const thirst = colony.hardship.days[LACK_THIRST] ?? 0;
    if (!watch.hunger && hunger >= begin) {
      watch.hunger = true;
      this.#scribe.write(state, 'famineBegan', { param: 'hunger' });
    } else if (watch.hunger && hunger <= 0) {
      watch.hunger = false;
      this.#scribe.write(state, 'famineEnded', { param: 'hunger' });
    }
    if (!watch.thirst && thirst >= begin) {
      watch.thirst = true;
      this.#scribe.write(state, 'famineBegan', { param: 'thirst' });
    } else if (watch.thirst && thirst <= 0) {
      watch.thirst = false;
      this.#scribe.write(state, 'famineEnded', { param: 'thirst' });
    }
  }

  #peak(state: SimState, colony: Colony, watch: ChronicleWatch): void {
    const peak = colony.record.peakWorkers;
    let mark = 0;
    for (const at of this.#rules.peakMarks) if (peak >= at && at > watch.peak) mark = at;
    if (mark === 0) return;
    watch.peak = mark;
    this.#scribe.write(state, 'peak', { count: mark });
  }

  /**
   * The queen (M2-07d, ADR-0044): a line as her age takes her laying below a mark, when she
   * weakens and when she is well again. Her first sight is taken as known.
   */
  #queen(state: SimState, colony: Colony, watch: ChronicleWatch): void {
    const queen = colony.queen;
    if (!queen) {
      // A successor is taken as known at her first sight (M10-08).
      watch.queenMark = null;
      return;
    }
    const { ageMarks, weakBelow } = this.#rules.queen;
    const share = Math.round(this.#queenAge(colony, state.clock.bioMs) * 100);
    let mark = 100;
    for (const at of ageMarks) if (share < at) mark = Math.min(mark, at);
    const weak = queen.condition < weakBelow || (watch.queenWeak && queen.condition < 1);
    if (watch.queenMark === null) {
      watch.queenMark = mark;
      watch.queenWeak = weak;
      return;
    }
    const about = { antId: queen.id, name: queen.name };
    if (mark < watch.queenMark) {
      watch.queenMark = mark;
      this.#scribe.write(state, 'queenAgeing', { ...about, count: mark });
    }
    if (weak !== watch.queenWeak) {
      watch.queenWeak = weak;
      this.#scribe.write(state, weak ? 'queenWeakened' : 'queenRecovered', about);
    }
  }
}
