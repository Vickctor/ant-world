import { drawRng } from '../core/drawRng';
import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import type { Rng } from '../core/Rng';
import type { Season, SeasonOf } from '../time/Season';
import type { FarCells } from './ExploredBand';
import type { FoodItem } from './FoodItem';
import type { FoodBalance, FoodSpawner } from './FoodSpawner';
import type { ForageGrounds } from './ForageGrounds';
import type { ForestAreas } from './ForestAreas';
import { pickKind, pickSize } from './foodPick';
import { FOOD_IDS_PER_SLOT, SLOT_IDS, type SlotWeather } from './foodSlots';
import type { FruitKind } from './forestSpecies';

const CHOSEN_SALT = hashString('chosen-food-slot');
const CHOSEN_FRUIT_SALT = hashString('chosen-fruit-slot');
const KEEP_SALT = hashString('ground-keep');
const UINT32 = 2 ** 32;

/** What the grounds' food is drawn from. */
export interface GroundFoodParts {
  readonly seed: number;
  readonly spawner: FoodSpawner;
  readonly balance: FoodBalance;
  readonly seasons: SeasonOf;
  readonly areas: ForestAreas | null;
  /** The 20 m forest's cells beyond the fine forest's half side; null without it. */
  readonly far: { readonly cells: FarCells; readonly innerHalfMm: number } | null;
  /** How much more insects weigh after rain. */
  readonly insectsAfterRain: number;
}

/**
 * The food by the foraging grounds (MJ-01, ADR-0143): the slots' scattered food stays away the
 * more, the poorer its area is, and the area the player chose brings a piece of its own.
 * Both draw from streams of their own, so the rest of the garden's food stays what it was.
 */
export class GroundFood {
  readonly #parts: GroundFoodParts;
  readonly #spot = { x: 0, z: 0, yaw: 0 };

  constructor(parts: GroundFoodParts) {
    this.#parts = parts;
  }

  /**
   * Whether the scattered piece `item` comes, by its area's richness (`share` of it at 1). Where
   * nothing wears the grounds (kid mode) their luck does not count either.
   */
  comes(item: FoodItem, grounds: ForageGrounds, share: number): boolean {
    const worn = grounds.rules.wear > 0;
    const chance = share * (worn ? grounds.richness(grounds.areaAt(item.x, item.z)) : 1);
    const seed = fnvWord(fnvWord(FNV_START ^ KEEP_SALT, this.#parts.seed), item.id);
    return (mix32(seed) + 0.5) / UINT32 < chance;
  }

  /** The chosen area's piece of slot `slot`, or null. Rain stops it as it stops the rest. */
  draw(slot: number, grounds: ForageGrounds, weather: SlotWeather): FoodItem | null {
    const { seed, spawner, balance, seasons, areas, insectsAfterRain } = this.#parts;
    const area = grounds.chosen;
    if (area === null || weather.raining) return null;
    const rng = drawRng(CHOSEN_SALT, seed, slot);
    const season = balance.seasons[seasons.seasonAt(slot * balance.slotMs)];
    const rate = grounds.balance.chosenChance * grounds.richness(area);
    if (!rng.chance(Math.min(1, balance.chancePerSlot * rate * season.chance))) return null;
    const size = pickSize(rng, balance);
    const spot = this.#place(rng, area, grounds);
    if (!spot) return null;
    const insects = weather.afterRain ? insectsAfterRain : 1;
    const shares = balance.areas?.[areas?.at(spot.x, spot.z) ?? 'plain'];
    const kind = pickKind(rng, balance, insects, season, shares);
    const id = slot * FOOD_IDS_PER_SLOT + SLOT_IDS.chosen;
    const share = size ** 3 * grounds.plenty;
    return spawner.leave(kind, id, spot, (slot + 1) * balance.slotMs, share);
  }

  /**
   * The fruit slot `slot` brings a big colony on its chosen area (M8-05), or null: one in season,
   * from a stream of its own, so the rest stays what it was.
   */
  drawFruit(slot: number, grounds: ForageGrounds, weather: SlotWeather): FoodItem | null {
    const { seed, spawner, balance, seasons } = this.#parts;
    const area = grounds.chosen;
    if (area === null || weather.raining || !balance.fruit || grounds.fruitChance <= 0) return null;
    const rng = drawRng(CHOSEN_FRUIT_SALT, seed, slot);
    const season = seasons.seasonAt(slot * balance.slotMs);
    const chance = grounds.fruitChance * grounds.richness(area) * balance.seasons[season].chance;
    if (!rng.chance(Math.min(1, chance))) return null;
    const kind = fruitInSeason(rng, balance.fruit.seasons, season);
    const size = pickSize(rng, balance);
    const spot = kind && this.#place(rng, area, grounds);
    if (!kind || !spot) return null;
    const id = slot * FOOD_IDS_PER_SLOT + SLOT_IDS.chosenFruit;
    return spawner.leave(kind, id, spot, (slot + 1) * balance.slotMs, size ** 3);
  }

  /** A free spot in `area` (the result is reused), or null when the tries met none. */
  #place(rng: Rng, area: number, grounds: ForageGrounds) {
    const { far, spawner } = this.#parts;
    const { areaMm, tries } = grounds.balance;
    const spot = this.#spot;
    for (let t = 0; t < tries; t++) {
      spot.x = grounds.middleX(area) + (rng.float() - 0.5) * areaMm;
      spot.z = grounds.middleZ(area) + (rng.float() - 0.5) * areaMm;
      spot.yaw = rng.float() * 2 * Math.PI;
      const outer = far && Math.max(Math.abs(spot.x), Math.abs(spot.z)) >= far.innerHalfMm;
      const free = outer
        ? far.cells.nearestWalkable(spot.x, spot.z, 0) >= 0
        : spawner.isFree(spot.x, spot.z);
      if (free) return spot;
    }
    return null;
  }
}

/** One of the fruits, by its share in `season`; null when none is in season. */
function fruitInSeason(
  rng: Rng,
  seasons: Readonly<Record<FruitKind, Readonly<Record<Season, number>>>>,
  season: Season,
): FruitKind | null {
  const kinds = Object.keys(seasons) as FruitKind[];
  let total = 0;
  for (const kind of kinds) total += seasons[kind][season];
  let roll = rng.float() * total;
  for (const kind of kinds) {
    roll -= seasons[kind][season];
    if (roll < 0) return kind;
  }
  return null;
}
