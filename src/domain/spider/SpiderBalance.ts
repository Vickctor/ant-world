/** The wandering wolf spider's numbers (content/balance/spider.ts). */
export interface SpiderBalance {
  readonly arriveMin: readonly [number, number];
  readonly settleMs: number;
  readonly mealMs: number;
  readonly hungryAgainMs: number;
  readonly appetite: readonly [number, number];
  readonly atMostShare: number;
  readonly awayAppetite: number;
  readonly sightMm: number;
  readonly strikeMm: number;
  readonly company: { readonly radiusMm: number; readonly ants: number };
  readonly scaredMs: number;
  readonly peaceDays: { readonly drivenOff: number; readonly killed: number };
}
