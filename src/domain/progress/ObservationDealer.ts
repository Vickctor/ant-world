import { BROOD_STAGES } from '../colony/Brood';
import type { Rng } from '../core/Rng';
import { epochMs, MS_PER_DAY, MS_PER_MINUTE } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { Calendar } from '../time/Calendar';
import type { ObservationDefinition, ObservationId, ObservationNeed } from './Observation';
import type { ObservationLog } from './ObservationLog';

/** The random stream the observations are dealt from. */
export const OBSERVATION_STREAM = 'observations';

/**
 * Deals the journal's observations (M2-07b, ADR-0042): an empty place gets one at random of
 * those not made, not open, and possible now (their needs hold), once its day has come. The
 * garden's day is the player's local day: a place emptied today is dealt anew after midnight,
 * and one swap is allowed a day. Pure on the model's state, the calendar and the seeded
 * stream, so a catch-up deals as the live game would.
 */
export class ObservationDealer {
  readonly #book: readonly ObservationDefinition[];
  readonly #calendar: Calendar;
  /** Filled anew in every deal (no allocation on the tick's path). */
  readonly #candidates: ObservationId[] = [];

  constructor(book: readonly ObservationDefinition[], calendar: Calendar) {
    this.#book = book;
    this.#calendar = calendar;
  }

  /** The book's entry for `id`. */
  definition(id: ObservationId): ObservationDefinition | null {
    for (const entry of this.#book) if (entry.id === id) return entry;
    return null;
  }

  /** The garden day at `worldMs`: local days since 1 January 1970. */
  dayOf(worldMs: number): number {
    const midnight = worldMs - this.#calendar.minuteOfDay(epochMs(worldMs)) * MS_PER_MINUTE;
    return Math.round(midnight / MS_PER_DAY);
  }

  /** Fills every empty place whose day has come, as far as the possible observations go. */
  deal(state: SimState, log: ObservationLog, rng: Rng): void {
    const today = this.dayOf(state.clock.worldMs);
    for (let slot = 0; slot < log.slots.length; slot++) {
      const place = log.slots[slot];
      if (!place || place.id !== null || place.fromDay > today) continue;
      const id = this.#draw(state, log, rng);
      if (id === null) return;
      log.open(slot, id);
    }
  }

  /**
   * Another possible observation, for a swap, or null when there is none: the open ones are
   * not drawn, so it differs from the one it replaces.
   */
  replacement(state: SimState, log: ObservationLog, rng: Rng): ObservationId | null {
    return this.#draw(state, log, rng);
  }

  /** Whether a swap would find another (no draw, so no randomness used). */
  hasReplacement(state: SimState, log: ObservationLog): boolean {
    return this.#fill(state, log) > 0;
  }

  #draw(state: SimState, log: ObservationLog, rng: Rng): ObservationId | null {
    const count = this.#fill(state, log);
    if (count === 0) return null;
    return this.#candidates[rng.int(count)] ?? null;
  }

  #fill(state: SimState, log: ObservationLog): number {
    const candidates = this.#candidates;
    candidates.length = 0;
    for (const entry of this.#book) {
      if (log.has(entry.id) || log.isOpen(entry.id)) continue;
      if (needsHold(entry.needs, state)) candidates.push(entry.id);
    }
    return candidates.length;
  }
}

/** Whether every need holds in the model now. */
export function needsHold(needs: readonly ObservationNeed[], state: SimState): boolean {
  for (const need of needs) if (!needHolds(need, state)) return false;
  return true;
}

function needHolds(need: ObservationNeed, state: SimState): boolean {
  const colony = state.colony;
  switch (need.kind) {
    case 'brood':
      return (colony?.brood.count(BROOD_STAGES.indexOf(need.stage)) ?? 0) > 0;
    case 'aphids':
      return anyKnown(state);
    case 'corpses':
      return (colony?.corpses.inNest ?? 0) > 0;
    case 'waste':
      return (colony?.waste.nestMg ?? 0) > 0;
    case 'food':
      return lying(state, need.food) || (need.food === 'honeydew' && anyKnown(state));
  }
}

function lying(state: SimState, kind: string): boolean {
  const items = state.food?.items;
  if (!items) return false;
  for (const item of items) if (item.kind === kind && !item.eaten) return true;
  return false;
}

function anyKnown(state: SimState): boolean {
  const herds = state.aphids?.colonies;
  if (!herds) return false;
  for (const herd of herds) if (herd.known) return true;
  return false;
}
