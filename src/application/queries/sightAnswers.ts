import type { Simulation } from '@domain/sim/Simulation';
import type { GardenSight } from '@domain/world/GardenSight';
import type { AphidsInfo, BarnInfo, FoodInfo, FoodItemDetail, SightInfo } from '../gardenInfo';
import { foodItemInfo } from './foodItemInfo';
import { aphidsInfo } from './laborAnswers';

/** The ground's fog is worked out anew this often at most (ms of the garden's time). */
const GROUND_EVERY_MS = 2_000;

interface Ground {
  version: number;
  side: number;
  clear: Float32Array;
  explored: Float32Array;
  /** 1 where the square is in sight. */
  seen: Uint8Array;
}

/**
 * What the player sees of the garden (MS-04; the fog of war, M5-02b, ADR-0086): the ground
 * explored and in sight, and what comes and goes (food, aphids) only where it is in sight.
 */
export class SightAnswers {
  #food: FoodInfo | null = null;
  #ground: Ground | null = null;
  #groundAt = 0;
  /** Grows when a square comes into sight or leaves it. */
  #seenVersion = 0;

  info(type: 'Food' | 'Sight', sim: Simulation): FoodInfo | SightInfo | null {
    return type === 'Food' ? this.food(sim) : this.ground(sim);
  }

  /** Grows when what is in sight changed: the aphids' answer adds it to its version. */
  seenVersion(sim: Simulation): number {
    this.#look(sim);
    return this.#seenVersion;
  }

  /** Whether place (x, z) is in sight; without a sight, everything is. */
  inSight(sim: Simulation, x: number, z: number): boolean {
    const ground = this.#look(sim);
    if (!ground || !sim.sight) return true;
    return ground.seen[sim.sight.squareAt(x, z)] === 1;
  }

  /** The aphids, shown only on plants whose foot is in sight. */
  aphids(
    sim: Simulation,
    seats: readonly Float32Array[],
    barn: BarnInfo | null,
  ): AphidsInfo | null {
    if (!sim.aphids) return null;
    return aphidsInfo(sim.aphids, seats, barn, {
      version: this.seenVersion(sim),
      seen: (_, at) => at.length < 3 || this.inSight(sim, at[0] ?? 0, at[2] ?? 0),
    });
  }

  /** The same object while neither the food nor what is in sight changed. */
  food(sim: Simulation): FoodInfo | null {
    const { food } = sim;
    if (!food) return null;
    const version = food.version + (sim.sight?.foodVersion ?? 0) + this.seenVersion(sim);
    if (this.#food?.version !== version) {
      // In sight, or known to the colony: a scout brought the news, or a squad is at it.
      const seen = food.items.filter(
        ({ id, x, z }) => (sim.sight?.seesFood(id) ?? true) || this.inSight(sim, x, z),
      );
      this.#food = { version, total: food.items.length, items: seen.map(foodItemInfo) };
    }
    return this.#food;
  }

  /** A piece of food the player sees (M5-02e), a new object every time; null when not in view. */
  foodItem(sim: Simulation, id: number): FoodItemDetail | null {
    const item = this.food(sim)?.items.some((seen) => seen.id === id) ? sim.food?.byId(id) : null;
    if (!item) return null;
    const share = item.leftShare;
    const whole = (mg: number) => (share > 0 ? mg / share : mg);
    const now = sim.clock.worldMs;
    return {
      id,
      kind: item.kind,
      spoiled: item.spoiled,
      rotting: item.rotting,
      left: { sugarMg: item.sugarMg, proteinMg: item.proteinMg, waterMg: item.waterMg },
      whole: {
        sugarMg: whole(item.sugarMg),
        proteinMg: whole(item.proteinMg),
        waterMg: whole(item.waterMg),
      },
      freshForMs:
        item.spoiled || item.rotting
          ? 0
          : Math.max(0, Math.min(item.freshUntil, item.rotsAt) - now),
      goneInMs: Math.max(0, item.goneAt - now),
    };
  }

  ground(sim: Simulation): SightInfo | null {
    return this.#look(sim);
  }

  #look({ sight, clock }: Simulation): Ground | null {
    if (!sight) return null;
    const now = clock.worldMs;
    const old = this.#ground;
    if (old && Math.abs(now - this.#groundAt) < GROUND_EVERY_MS) return old;
    const cells = sight.side * sight.side;
    const ground = old ?? {
      version: 0,
      side: sight.side,
      clear: new Float32Array(cells),
      explored: new Float32Array(cells),
      seen: new Uint8Array(cells),
    };
    if (lookOver(sight, ground, now)) this.#seenVersion++;
    ground.version++;
    this.#groundAt = now;
    this.#ground = ground;
    return ground;
  }
}

/** Works the squares out anew; whether one came into sight or left it. */
function lookOver(sight: GardenSight, ground: Ground, now: number): boolean {
  let changed = false;
  for (let k = 0; k < ground.clear.length; k++) {
    ground.clear[k] = sight.clearness(k, now);
    ground.explored[k] = sight.explored(k) ? 1 : 0;
    const seen = sight.inSight(k, now) ? 1 : 0;
    if (seen !== ground.seen[k]) changed = true;
    ground.seen[k] = seen;
  }
  return changed;
}
