/** The web spider's numbers (content/balance/web.ts). */
export interface WebBalance {
  readonly firstDays: readonly [number, number];
  readonly gapDays: { readonly torn: number; readonly left: number };
  readonly spinMin: readonly [number, number];
  readonly minWorkers: number;
  readonly radiusMm: number;
  readonly along: readonly [number, number];
  readonly clear: { readonly entranceMm: number; readonly goalMm: number };
  readonly stayMs: number;
  readonly settleMs: number;
  readonly mealMs: number;
  readonly awayMealMs: number;
  readonly awayMost: number;
  readonly atMost: number;
  readonly atMostShare: number;
  readonly stickShare: number;
  readonly tear: { readonly strength: number; readonly ms: number; readonly nearMm: number };
}
