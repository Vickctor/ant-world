import type { Weather } from '../climate/Weather';
import type { EventSink } from '../core/DomainEvent';
import { MS_PER_HOUR } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { FOOD_KINDS, type FoodItem, type FoodKind } from './FoodItem';
import type { FoodBalance, FoodSpawner } from './FoodSpawner';
import type { SlotWeather } from './foodSlots';
import type { GroundFood } from './GroundFood';
import type { MaterialSpawner } from './MaterialSpawner';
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
/** When a piece spoils and goes, after the rain (garden ms). */
interface FoodTimes {
  goneAt: number;
  freshUntil: number;
}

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
  readonly #times: FoodTimes = { goneAt: 0, freshUntil: 0 };
  readonly #kinds: FoodBalance['kinds'];
  /** The forest's rare materials (M5-05a); none without. */
  readonly #materials: MaterialSpawner | null;
  /** What the foraging grounds bring and keep back (MJ-01); none without. */
  readonly #ground: GroundFood | null;

  constructor(
    spawner: FoodSpawner,
    balance: FoodBalance,
    rain: FoodRainBalance | null = null,
    materials: MaterialSpawner | null = null,
    ground: GroundFood | null = null,
  ) {
    this.#ground = ground;
    this.#spawner = spawner;
    this.#materials = materials;
    this.#kinds = balance.kinds;
    this.#slotMs = balance.slotMs;
    this.#rain = rain;
    let longest = 0;
    for (const kind of FOOD_KINDS) longest = Math.max(longest, balance.kinds[kind].lastsHours);
    this.#backlogSlots = Math.ceil((longest * MS_PER_HOUR) / balance.slotMs) + 1;
  }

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
      const { grounds } = context.state;
      // The grounds rest slot by slot, so a long step finds them as the short ones would.
      if (first > last + 1) grounds?.recover((first - last - 1) * this.#slotMs);
      for (let slot = first; slot <= closed; slot++) {
        this.#drawSlot(food, weather, slot, context);
        grounds?.recover(this.#slotMs);
      }
      food.drawnUpTo(closed);
    }
    this.#settle(food, weather, now, context.events);
  }

  /**
   * What slot `slot` brings: pieces in the clearing, the forest and beyond, a fallen fruit, a rare
   * material, rain's drops.
   */
  #drawSlot(
    food: SurfaceFood,
    weather: Weather | null,
    slot: number,
    { state, events }: SystemContext,
  ): void {
    const now = state.clock.worldMs;
    const conditions = this.#slotWeather(weather, slot);
    const item = this.#spawner.draw(slot, conditions);
    if (item && this.#comes(item, state, 1)) this.#add(food, item, now, events);
    const scattered = state.grounds?.rules.scattered ?? 1;
    const wild = this.#spawner.drawForest(slot, conditions);
    if (wild && this.#comes(wild, state, scattered)) this.#add(food, wild, now, events);
    const fruit = this.#spawner.drawFruit(slot, conditions);
    if (fruit && this.#comes(fruit, state, 1)) this.#add(food, fruit, now, events);
    const far = this.#spawner.drawFar(slot, state.sight?.far ?? null, conditions);
    if (far && this.#comes(far, state, scattered)) this.#add(food, far, now, events);
    this.#drawChosen(food, slot, conditions, state, events);
    const material = this.#materials?.draw(slot, conditions);
    if (material) this.#add(food, material, now, events);
    if (!conditions.raining) return;
    const drops = this.#drops;
    drops.length = 0;
    this.#spawner.drops(slot, drops);
    for (const drop of drops) this.#add(food, drop, now, events);
  }

  /** What slot `slot` brings to the area the player chose (MJ-01), a big colony's fruit too (M8-05). */
  #drawChosen(
    food: SurfaceFood,
    slot: number,
    conditions: SlotWeather,
    { grounds, clock }: SimState,
    events: EventSink,
  ): void {
    if (!grounds || !this.#ground) return;
    const chosen = this.#ground.draw(slot, grounds, conditions);
    if (chosen) this.#add(food, chosen, clock.worldMs, events);
    const fruit = this.#ground.drawFruit(slot, grounds, conditions);
    if (fruit) this.#add(food, fruit, clock.worldMs, events);
  }

  /** Whether the scattered piece `item` comes, by how rich its ground is (MJ-01). */
  #comes(item: FoodItem, { grounds }: SimState, share: number): boolean {
    return !grounds || !this.#ground || this.#ground.comes(item, grounds, share);
  }

  /** A debug drop or a kill may have taken the piece's id (the slot's spare ones): it stays away. */
  #add(food: SurfaceFood, item: FoodItem, now: number, events: EventSink): void {
    if (item.goneAt <= now || food.byId(item.id)) return;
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
  #settle(food: SurfaceFood, weather: Weather | null, now: number, events: EventSink): void {
    const items = food.items;
    const times = this.#times;
    for (let i = 0; i < items.length; ) {
      const item = items[i];
      if (!item) break;
      this.#timesOf(item, weather, times);
      const { goneAt, freshUntil } = times;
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
      this.#rot(food, item, now);
      i++;
    }
  }

  /** A fallen fruit rots at its age (M5-02f); after a load, on the first run. */
  #rot(food: SurfaceFood, item: FoodItem, now: number): void {
    const hours = this.#kinds[item.kind].rotsHours;
    if (hours === undefined || item.rotting) return;
    if (item.rotsAt === Number.POSITIVE_INFINITY) {
      item.willRot(item.appearedAt + hours * MS_PER_HOUR);
    }
    if (now < item.rotsAt) return;
    item.rot();
    food.touch();
  }

  /** When `item` spoils and goes, rain brought forward (into `out`). */
  #timesOf(item: FoodItem, weather: Weather | null, out: FoodTimes): void {
    out.goneAt = item.goneAt;
    out.freshUntil = item.freshUntil;
    const rain = this.#rain;
    const rainAt = this.#rainOn(item, weather);
    if (!rain || rainAt === null) return;
    if (rain.washes.includes(item.kind)) {
      out.goneAt = Math.min(out.goneAt, rainAt + rain.washHours * MS_PER_HOUR);
    }
    if (rain.soaks.includes(item.kind)) {
      out.freshUntil = Math.min(out.freshUntil, rainAt + rain.soakHours * MS_PER_HOUR);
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
