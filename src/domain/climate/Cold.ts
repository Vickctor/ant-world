import type { WinterBalance } from './WinterQuarters';

/** How the colony answers the cold (content/balance/cold.ts, M4-02). */
export interface ColdBalance {
  readonly appetite: { readonly q10: number; readonly fullFromC: number };
  readonly activity: {
    readonly restC: number;
    readonly fullC: number;
    readonly slowestPace: number;
  };
  readonly outdoorStopBelowC: number;
  readonly brood: { readonly chillBelowC: number; readonly lossPerDay: number };
  readonly winter: WinterBalance;
}

/**
 * The share of a summer's food the ants burn at `tempC`, and the pace they age at (M4-02):
 * 1 from `fullFromC` up, falling by Q10 below it.
 */
export function appetiteAt(tempC: number, balance: ColdBalance): number {
  const { q10, fullFromC } = balance.appetite;
  return tempC >= fullFromC ? 1 : q10 ** ((tempC - fullFromC) / 10);
}

/** How fast the ants move at `tempC`, `slowestPace` … 1 (M4-02). */
export function activityAt(tempC: number, balance: ColdBalance): number {
  const { restC, fullC, slowestPace } = balance.activity;
  const share = Math.max(0, Math.min(1, (tempC - restC) / (fullC - restC)));
  return slowestPace + (1 - slowestPace) * share;
}
