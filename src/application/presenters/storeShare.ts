import type { SimulationPort } from '../SimulationPort';

/** The three stores a piece of food or a squad's haul adds to (M5-02g). */
export type StoreNutrient = 'protein' | 'sugar' | 'water';

/** Each store's mg at 100% on the HUD; 0 where there is no colony. */
export type StoreFulls = Readonly<Record<StoreNutrient, number>>;

const NO_FULLS: StoreFulls = { protein: 0, sugar: 0, water: 0 };

/** What fills each HUD store meter now (M5-02g): food elsewhere is told against it. */
export function storeFulls(port: SimulationPort): StoreFulls {
  const needs = port.query({ type: 'Needs' });
  if (!needs) return NO_FULLS;
  return { protein: needs.protein.fullMg, sugar: needs.sugar.fullMg, water: needs.water.fullMg };
}

/**
 * How much of its HUD meter `mg` would fill (M5-02g), in percent to a tenth, so a card shows
 * mg and % side by side; 0 without a meter.
 */
export function shareOf(mg: number, fullMg: number): number {
  return fullMg > 0 ? Math.round((mg / fullMg) * 1_000) / 10 : 0;
}

/** Mg to a tenth, as the cards show it. */
export function tenthMg(mg: number): number {
  return Math.round(mg * 10) / 10;
}
