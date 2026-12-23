import type { Rng } from '../core/Rng';
import { FOOD_KINDS, type FoodKind } from './FoodItem';
import type { FoodBalance, KindShares, SeasonFood } from './FoodSpawner';

/** A kind by its weight in the season, after rain, and in an area (`shares`). */
export function pickKind(
  rng: Rng,
  balance: FoodBalance,
  insects: number,
  season: SeasonFood,
  shares: KindShares = {},
): FoodKind {
  const weightOf = (kind: FoodKind): number => {
    const own = balance.kinds[kind].weight * (season.weights[kind] ?? 1) * (shares[kind] ?? 1);
    return kind === 'insect' ? own * insects : own;
  };
  let total = 0;
  for (const kind of FOOD_KINDS) total += weightOf(kind);
  let roll = rng.float() * total;
  for (const kind of FOOD_KINDS) {
    roll -= weightOf(kind);
    if (roll < 0) return kind;
  }
  return FOOD_KINDS[FOOD_KINDS.length - 1] ?? 'honeydew';
}

/** A size variant by its weight. */
export function pickSize(rng: Rng, balance: FoodBalance): number {
  let total = 0;
  for (const size of balance.sizes) total += size.weight;
  let roll = rng.float() * total;
  for (const size of balance.sizes) {
    roll -= size.weight;
    if (roll < 0) return size.scale;
  }
  return balance.sizes[balance.sizes.length - 1]?.scale ?? 1;
}
