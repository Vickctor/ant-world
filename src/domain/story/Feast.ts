import type { StateHasher } from '../core/StateHasher';
import type { FoodKind } from '../world/FoodItem';

/** A feast lying in the forest as plain data (M5-03b, schema 58). */
export interface SavedFeast {
  readonly foodId: number;
  readonly kind: FoodKind;
  /** Garden times (ms): when it fell, and until when the ants want it. */
  readonly since: number;
  readonly until: number;
  /** What it held, and what the ants have taken (mg). */
  readonly wholeMg: number;
  readonly takenMg: number;
  /** When the spider comes for it (garden ms); null once it did, or did not. */
  readonly spiderAt: number | null;
}

export function hashFeast(hasher: StateHasher, feast: SavedFeast): void {
  hasher
    .float64(feast.foodId)
    .string(feast.kind)
    .float64(feast.since)
    .float64(feast.until)
    .float64(feast.wholeMg)
    .float64(feast.takenMg)
    .float64(feast.spiderAt ?? -1);
}
