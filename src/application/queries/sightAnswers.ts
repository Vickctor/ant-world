import type { Simulation } from '@domain/sim/Simulation';
import type { FoodInfo, SightInfo } from '../gardenInfo';
import { foodItemInfo } from './foodItemInfo';

/** The ground's veil is worked out anew this often at most (ms of the garden's time). */
const GROUND_EVERY_MS = 2_000;

/** What the player sees of the garden (MS-04): the food found and the ground walked. */
export class SightAnswers {
  #food: FoodInfo | null = null;
  #ground: { version: number; side: number; clear: Float32Array } | null = null;
  #groundAt = 0;

  info(type: 'Food' | 'Sight', sim: Simulation): FoodInfo | SightInfo | null {
    return type === 'Food' ? this.food(sim) : this.ground(sim);
  }

  /** The same object while neither the food nor what was seen of it changed. */
  food({ food, sight }: Simulation): FoodInfo | null {
    if (!food) return null;
    const version = food.version + (sight?.foodVersion ?? 0);
    if (this.#food?.version !== version) {
      const seen = food.items.filter(({ id }) => sight?.seesFood(id) ?? true);
      this.#food = { version, total: food.items.length, items: seen.map(foodItemInfo) };
    }
    return this.#food;
  }

  ground({ sight, clock }: Simulation): SightInfo | null {
    if (!sight) return null;
    const now = clock.worldMs;
    const old = this.#ground;
    if (old && Math.abs(now - this.#groundAt) < GROUND_EVERY_MS) return old;
    const clear = old?.clear ?? new Float32Array(sight.side * sight.side);
    for (let k = 0; k < clear.length; k++) clear[k] = sight.clearness(k, now);
    this.#groundAt = now;
    this.#ground = { version: (old?.version ?? 0) + 1, side: sight.side, clear };
    return this.#ground;
  }
}
