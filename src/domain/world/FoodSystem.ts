import type { Weather } from '../climate/Weather';
import type { EventSink } from '../core/DomainEvent';
import { MS_PER_HOUR } from '../core/units';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { FOOD_KINDS, type FoodItem, type FoodKind } from './FoodItem';
import type { FoodBalance, FoodSpawner } from './FoodSpawner';
import type { SurfaceFood } from './SurfaceFood';

/** What rain does to food already lying out (content/balance/weather.ts, M1-09). */
export interface FoodRainBalance {
  /** The weather's hour slot (ms). */
  readonly weatherSlotMs: number;
  /** Hours after a rain that still count as "after rain". */
  readonly afterRainHours: number;
  /** These kinds go soggy: they spoil `soakHours` after the rain begins… */
  readonly soaks: readonly FoodKind[];
  readonly soakHours: number;
  /** …and these wash away `washHours` after it. */
  readonly washes: readonly FoodKind[];
  readonly washHours: number;
}

/**
 * The garden's food (M1-05, ADR-0023): once a second it draws every time slot that has ended
 * since the last run, and lets food spoil and go at its times. Everything follows the
 * garden's time and nothing depends on what lies there already, so live steps and one long
 * step leave the same food in the same places. Slots older than the longest-lasting food are
 * skipped: what they brought would be gone by now.
 *
 * With the weather (M1-09, ADR-0027) a slot of rain brings rain drops instead of food, the
 * hours after rain bring more insects, and rain soaks biscuits and apple slices and washes
 * honeydew away: their times come from the weather's history, so they too do not depend on
 * when the step falls.
 */
export class FoodSystem implements SimSystem {
  readonly id = 'food';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #spawner: FoodSpawner;
  readonly #slotMs: number;
  /** How many of the latest slots can still have food lying about. */
  readonly #backlogSlots: number;
  readonly #rain: FoodRainBalance | null;
  readonly #drops: FoodItem[] = [];
  readonly #weather = { raining: false, afterRain: false };

  constructor(spawner: FoodSpawner, balance: FoodBalance, rain: FoodRainBalance | null = null) {
    this.#spawner = spawner;
    this.#slotMs = balance.slotMs;
    this.#rain = rain;
    let longest = 0;
    for (const kind of FOOD_KINDS) longest = Math.max(longest, balance.kinds[kind].lastsHours);
    this.#backlogSlots = Math.ceil((longest * MS_PER_HOUR) / balance.slotMs) + 1;
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  update(context: SystemContext): void {
    const food = context.state.food;
    if (!food) return;
    const weather = context.state.weather;
    const now = context.state.clock.worldMs;
    const closed = Math.floor(now / this.#slotMs) - 1;
    const last = food.lastSlot;
    if (last === null) {
      // A new garden starts with the slot it is in (slot numbers start at 0, in 1970).
      food.drawnUpTo(Math.max(0, closed));
    } else if (closed > last) {
      const first = Math.max(last + 1, closed - this.#backlogSlots + 1);
      for (let slot = first; slot <= closed; slot++) {
        const conditions = this.#slotWeather(weather, slot);
        const item = this.#spawner.draw(slot, conditions);
        if (item) this.#add(food, item, now, context.events);
        if (conditions.raining) {
          const drops = this.#drops;
          drops.length = 0;
          this.#spawner.drops(slot, drops);
          // A debug drop may have taken a drop's id (the slot's last ones): that drop stays away.
          for (const drop of drops) {
            if (!food.byId(drop.id)) this.#add(food, drop, now, context.events);
          }
        }
      }
      food.drawnUpTo(closed);
    }
    this.#settle(food, weather, now, context.events);
  }

  #add(food: SurfaceFood, item: FoodItem, now: number, events: EventSink): void {
    if (item.goneAt <= now) return;
    food.add(item);
    events.emit({ type: 'FoodAppeared', id: item.id, kind: item.kind });
  }

  /** The weather of food slot `slot`, from the weather's history (dry without one). */
  #slotWeather(weather: Weather | null, slot: number): { raining: boolean; afterRain: boolean } {
    const out = this.#weather;
    out.raining = false;
    out.afterRain = false;
    const rain = this.#rain;
    if (!rain || !weather) return out;
    const hour = Math.floor((slot * this.#slotMs) / rain.weatherSlotMs);
    out.raining = weather.kindIn(hour) === 'rain';
    out.afterRain =
      !out.raining && weather.lastSlotOf('rain', hour - rain.afterRainHours, hour - 1) >= 0;
    return out;
  }

  /** Food spoils at its time, and goes at its time; rain brings both forward. */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  #settle(food: SurfaceFood, weather: Weather | null, now: number, events: EventSink): void {
    const items = food.items;
    for (let i = 0; i < items.length; ) {
      const item = items[i];
      if (!item) break;
      const rainAt = this.#rainOn(item, weather);
      const rain = this.#rain;
      let goneAt = item.goneAt;
      let freshUntil = item.freshUntil;
      if (rain && rainAt !== null) {
        if (rain.washes.includes(item.kind)) {
          goneAt = Math.min(goneAt, rainAt + rain.washHours * MS_PER_HOUR);
        }
        if (rain.soaks.includes(item.kind)) {
          freshUntil = Math.min(freshUntil, rainAt + rain.soakHours * MS_PER_HOUR);
        }
      }
      if (now >= goneAt) {
        food.removeAt(i);
        events.emit({ type: 'FoodGone', id: item.id, kind: item.kind, spoiled: item.spoiled });
        continue;
      }
      if (now >= freshUntil && !item.spoiled) {
        item.spoil();
        food.touch();
        events.emit({ type: 'FoodSpoiled', id: item.id, kind: item.kind });
      }
      i++;
    }
  }

  /** When rain first fell on `item` (garden time), or null. */
  #rainOn(item: FoodItem, weather: Weather | null): number | null {
    const rain = this.#rain;
    if (!rain || !weather || weather.slot === null) return null;
    if (!rain.washes.includes(item.kind) && !rain.soaks.includes(item.kind)) return null;
    const from = Math.floor(item.appearedAt / rain.weatherSlotMs);
    const hour = weather.firstSlotOf('rain', from, weather.slot);
    return hour < 0 ? null : Math.max(item.appearedAt, hour * rain.weatherSlotMs);
  }
}
