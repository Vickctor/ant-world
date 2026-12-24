import type { EventSink } from '../core/DomainEvent';
import { MS_PER_HOUR } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { spellHolds } from '../story/WinterSpell';
import { type AirOf, ALWAYS_SUMMER } from '../time/Season';
import type { Moisture } from './Moisture';
import type { MoistureBalance, MoistureRules } from './MoistureRules';
import { snowAfter } from './SnowCover';
import type { Weather, WeatherKind } from './Weather';
import type { WeatherBalance, WeatherChain } from './WeatherChain';

/**
 * The garden's weather and the soil's moisture (M1-09, ADR-0027), once a second along the
 * garden's time:
 * 1. every garden hour that has begun since the last run draws its weather from the chain
 *    (`WeatherChanged` when it turns);
 * 2. every ten-minute slot that has ended moves the moisture on with the weather of its hour,
 *    and the snow on the ground with that weather and the air of the slot's middle (M4-01b).
 *
 * Both work through their slots in order, whatever the step, so live play, a loaded game
 * and a long step agree. After a long absence only the latest slots are worked through.
 * It runs before the food, which reads the weather of its own slots.
 */
export class ClimateSystem implements SimSystem {
  readonly id = 'climate';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #chain: WeatherChain;
  readonly #weather: WeatherBalance;
  readonly #rules: MoistureRules;
  readonly #moisture: MoistureBalance;
  readonly #air: AirOf;

  constructor(
    chain: WeatherChain,
    weather: WeatherBalance,
    rules: MoistureRules,
    moisture: MoistureBalance,
    air: AirOf = ALWAYS_SUMMER,
  ) {
    this.#chain = chain;
    this.#weather = weather;
    this.#rules = rules;
    this.#moisture = moisture;
    this.#air = air;
  }

  update(context: SystemContext): void {
    const { weather, moisture, clock } = context.state;
    if (!weather) return;
    const now = clock.worldMs;
    this.#weatherTo(weather, now, context.events);
    if (moisture) this.#moistureTo(moisture, context.state);
  }

  #weatherTo(weather: Weather, now: number, events: EventSink): void {
    const slotMs = this.#weather.slotMs;
    const current = Math.floor(now / slotMs);
    const last = weather.slot;
    if (last !== null && current <= last) return;
    const first =
      last === null ? current : Math.max(last + 1, current - this.#weather.backlogSlots + 1);
    for (let slot = first; slot <= current; slot++) {
      const from = weather.kind;
      const fresh = weather.slot === null || slot > (weather.slot ?? 0) + 1;
      const kind = fresh ? this.#chain.first(slot) : this.#chain.drawn(weather, from, slot);
      if (weather.enter(slot, kind, slot * slotMs) && last !== null) {
        events.emit({ type: 'WeatherChanged', kind: weather.kind, from });
      }
    }
  }

  /**
   * The entrance lets rain in while it is open (MS-07); a long step takes it as it is now.
   * Meltwater (M10-03) wets the soil as rain does.
   */
  #moistureTo(moisture: Moisture, { weather, story, temporary, clock, works }: SimState): void {
    if (!weather) return;
    const now = clock.worldMs;
    const open = !temporary?.seal.shut;
    const { slotMs, backlogSlots } = this.#moisture;
    const closed = Math.floor(now / slotMs) - 1;
    const last = moisture.lastSlot;
    if (last === null) {
      // A new garden starts with the slot it is in.
      moisture.doneUpTo(closed);
      return;
    }
    if (closed <= last) return;
    const weatherMs = this.#weather.slotMs;
    for (let slot = Math.max(last + 1, closed - backlogSlots + 1); slot <= closed; slot++) {
      const hour = Math.floor((slot * slotMs) / weatherMs);
      const kind = weather.kindIn(hour) ?? weather.kind;
      const wets = spellHolds(story, 'melt', slot * slotMs) ? 'rain' : kind;
      const burst = weather.storm?.burstsIn(hour) ?? false;
      this.#rules.advance(moisture, wets, open, burst, works?.keepsOut);
      this.#snow(moisture, kind, (slot + 0.5) * slotMs);
    }
    moisture.doneUpTo(closed);
  }

  #snow(moisture: Moisture, kind: WeatherKind, midMs: number): void {
    const snow = this.#moisture.snow;
    if (!snow || (kind !== 'snow' && moisture.snowMm <= 0)) return;
    const hours = this.#moisture.slotMs / MS_PER_HOUR;
    moisture.snowMm = snowAfter(moisture.snowMm, kind, this.#air.airAt(midMs, kind), hours, snow);
  }
}
