import type { EventSink } from '../core/DomainEvent';
import { MS_PER_HOUR } from '../core/units';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { FOOD_KINDS } from './FoodItem';
import type { FoodBalance, FoodSpawner } from './FoodSpawner';
import type { SurfaceFood } from './SurfaceFood';

/**
 * The garden's food (M1-05, ADR-0023): once a second it draws every time slot that has ended
 * since the last run, and lets food spoil and go at its times. Everything follows the
 * garden's time and nothing depends on what lies there already, so live steps and one long
 * step leave the same food in the same places. Slots older than the longest-lasting food are
 * skipped: what they brought would be gone by now.
 */
export class FoodSystem implements SimSystem {
  readonly id = 'food';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #spawner: FoodSpawner;
  readonly #slotMs: number;
  /** How many of the latest slots can still have food lying about. */
  readonly #backlogSlots: number;

  constructor(spawner: FoodSpawner, balance: FoodBalance) {
    this.#spawner = spawner;
    this.#slotMs = balance.slotMs;
    let longest = 0;
    for (const kind of FOOD_KINDS) longest = Math.max(longest, balance.kinds[kind].lastsHours);
    this.#backlogSlots = Math.ceil((longest * MS_PER_HOUR) / balance.slotMs) + 1;
  }

  update(context: SystemContext): void {
    const food = context.state.food;
    if (!food) return;
    const now = context.state.clock.worldMs;
    const closed = Math.floor(now / this.#slotMs) - 1;
    const last = food.lastSlot;
    if (last === null) {
      // A new garden starts with the slot it is in (slot numbers start at 0, in 1970).
      food.drawnUpTo(Math.max(0, closed));
    } else if (closed > last) {
      const first = Math.max(last + 1, closed - this.#backlogSlots + 1);
      for (let slot = first; slot <= closed; slot++) {
        const item = this.#spawner.draw(slot);
        if (item && item.goneAt > now) {
          food.add(item);
          context.events.emit({ type: 'FoodAppeared', id: item.id, kind: item.kind });
        }
      }
      food.drawnUpTo(closed);
    }
    settle(food, now, context.events);
  }
}

/** Food spoils at its time, and goes at its time. */
function settle(food: SurfaceFood, now: number, events: EventSink): void {
  const items = food.items;
  for (let i = 0; i < items.length; ) {
    const item = items[i];
    if (!item) break;
    if (now >= item.goneAt) {
      food.removeAt(i);
      events.emit({ type: 'FoodGone', id: item.id, kind: item.kind, spoiled: item.spoiled });
      continue;
    }
    if (now >= item.freshUntil && !item.spoiled) {
      item.spoil();
      food.touch();
      events.emit({ type: 'FoodSpoiled', id: item.id, kind: item.kind });
    }
    i++;
  }
}
