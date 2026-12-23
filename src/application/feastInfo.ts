import type { Simulation } from '@domain/sim/Simulation';
import type { FoodKind } from '@domain/world/FoodItem';

/** The feast lying in the forest (M5-03b). */
export interface FeastInfo {
  readonly foodId: number;
  readonly kind: FoodKind;
  /** Where it lies (mm). */
  readonly x: number;
  readonly z: number;
  /** How long it has lain there (garden ms). */
  readonly ageMs: number;
}

export function feastInfo({ story, food, clock }: Simulation): FeastInfo | null {
  const feast = story?.feast;
  const item = feast ? food?.byId(feast.foodId) : null;
  if (!feast || !item || item.spoiled) return null;
  const { foodId, kind, since } = feast;
  return { foodId, kind, x: item.x, z: item.z, ageMs: clock.worldMs - since };
}
