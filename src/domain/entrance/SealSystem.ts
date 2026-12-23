import type { Weather } from '../climate/Weather';
import type { EventSink } from '../core/DomainEvent';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { EntranceSeal } from './EntranceSeal';

/** The entrance's times (content/balance/entrance.ts). */
export interface SealTimes {
  readonly waitMs: number;
  readonly fillMs: number;
  readonly openMs: number;
  readonly autoOpenMs: number;
}

export interface SealParts {
  readonly times: SealTimes;
  /** How long a garden hour of weather is (ms). */
  readonly hourMs: number;
  /** How many workers are in the garden now (live); away nobody waits for them. */
  outside(state: SimState): number;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * Moves the entrance on (MS-07, ADR-0073): when it is to be closed, the ants come in, and once
 * the last one is in (or after `waitMs`) the workers fill it in `fillMs`; sealed, it is dug
 * open in `openMs` when the player asks, or by itself `autoOpenMs` after the last rain. The
 * times follow from when each phase began, so a long step ends where many short ones do.
 */
export class SealSystem implements SimSystem {
  readonly id = 'seal';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: SealParts;

  constructor(parts: SealParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { state, events } = context;
    const seal = state.temporary?.seal;
    if (!seal || seal.phase === 'open') return;
    const now = state.clock.worldMs;
    if (seal.phase === 'closing') this.#close(context, seal, now);
    if (seal.phase === 'sealed') this.#keep(seal, state.weather, now);
    if (seal.phase === 'opening') this.#open(seal, now, events);
  }

  #close({ state, dtSim, events }: SystemContext, seal: EntranceSeal, now: number): void {
    const { times, awayStepMs } = this.#parts;
    if (seal.fillFromMs === null) {
      const late = seal.sinceMs + times.waitMs;
      // Away nobody is watched coming in: they were in at once.
      if (dtSim > awayStepMs) seal.fillFrom(seal.sinceMs);
      else if (now >= late) seal.fillFrom(late);
      else if (this.#parts.outside(state) === 0) seal.fillFrom(now);
    }
    const from = seal.fillFromMs;
    if (from === null || now < from + times.fillMs) return;
    seal.enter('sealed', from + times.fillMs, seal.byColony);
    events.emit({ type: 'EntranceSealed' });
  }

  /**
   * Sealed: it is dug open `autoOpenMs` after the last rain, or after it was sealed. One the
   * colony closed by itself it opens by itself (`AutoSealSystem`, MS-07b).
   */
  #keep(seal: EntranceSeal, weather: Weather | null, now: number): void {
    if (seal.byColony) return;
    const opensAt = autoOpenAt(seal.sinceMs, weather, now, this.#parts);
    if (opensAt !== null && now >= opensAt) seal.enter('opening', opensAt);
  }

  #open(seal: EntranceSeal, now: number, events: EventSink): void {
    const opensAt = seal.sinceMs + this.#parts.times.openMs;
    if (now < opensAt) return;
    seal.enter('open', opensAt);
    events.emit({ type: 'EntranceOpened' });
  }
}

/**
 * When an entrance sealed at `sinceMs` is dug open by itself: `autoOpenMs` after the last rain
 * since then, or after it was sealed; null while it rains.
 */
export function autoOpenAt(
  sinceMs: number,
  weather: Weather | null,
  now: number,
  { hourMs, times }: { readonly hourMs: number; readonly times: Pick<SealTimes, 'autoOpenMs'> },
): number | null {
  // A cloudburst on its way counts as rain already: nobody digs it open just before (M5-03a).
  if (weather?.storm && !weather.storm.over) return null;
  const dryFrom = lastRainEnd(sinceMs, weather, now, hourMs);
  return dryFrom === null ? null : Math.max(sinceMs, dryFrom) + times.autoOpenMs;
}

/**
 * When the last rain since `sinceMs` ended: null while it rains, −∞ when it has not rained
 * since then (as far as the weather's history reaches).
 */
export function lastRainEnd(
  sinceMs: number,
  weather: Weather | null,
  now: number,
  hourMs: number,
): number | null {
  if (!weather) return Number.NEGATIVE_INFINITY;
  if (weather.kind === 'rain') return null;
  const current = weather.slot ?? Math.floor(now / hourMs);
  for (let slot = current - 1; slot * hourMs + hourMs > sinceMs; slot--) {
    const kind = weather.kindIn(slot);
    if (kind === null) break;
    if (kind === 'rain') return Math.max(sinceMs, (slot + 1) * hourMs);
  }
  return Number.NEGATIVE_INFINITY;
}
