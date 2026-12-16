import type { NeedKind } from '@domain/colony/NeedsEvaluator';

/**
 * Why a gauge may be low (M2-07e, ADR-0045). `rain`, `heat` and `night` are what the model
 * itself does (the foragers stay in); the others the journal can only suspect.
 */
export const GAUGE_CAUSES = [
  'storeFull',
  'rain',
  'heat',
  'night',
  'noFood',
  'fewForagers',
  'fewTenders',
  'hungryBrood',
  'dryWeather',
  'fewCleaners',
] as const;
export type GaugeCause = (typeof GAUGE_CAUSES)[number];

/** The causes the model itself makes; the rest are told as possible ones. */
export const CERTAIN_CAUSES: ReadonlySet<GaugeCause> = new Set([
  'storeFull',
  'rain',
  'heat',
  'night',
]);

/** What the player can do about each gauge, in the order the bubble lists it. */
export const GAUGE_ADVICE = {
  sugar: ['digStore', 'raiseForage', 'raiseTend', 'gatherMark', 'squad'],
  protein: ['digStore', 'raiseForage', 'gatherMark', 'squad'],
  water: ['digDeeper', 'dewWalk', 'restMore', 'gatherDrops'],
  humidity: ['digDeepBrood', 'waitRain'],
  cleanliness: ['raiseClean'],
} as const satisfies Record<NeedKind, readonly string[]>;
export type GaugeAdvice = (typeof GAUGE_ADVICE)[NeedKind][number];

/** The advice for gauge `kind` that can help now, of `GAUGE_ADVICE`. */
export function adviceFor(
  kind: NeedKind,
  mask: number,
  dryNow: boolean,
  urgent: boolean,
): GaugeAdvice[] {
  const all: readonly GaugeAdvice[] = GAUGE_ADVICE[kind];
  return all.filter((tip) => {
    // A new store chamber only helps where the ones there are full (M3-02c).
    if (tip === 'digStore') return causesOf(mask).includes('storeFull');
    // No dew falls in a drought or a heat wave (DAY_BALANCE.dew); then resting saves more.
    if (tip === 'dewWalk') return !dryNow;
    // At the urgent level the free ants go out to help (`helpOf`), so they do not rest.
    if (tip === 'restMore') return dryNow && !urgent;
    return true;
  });
}

/** Which causes can stand behind which gauge. */
const CAUSES_OF: Record<NeedKind, readonly GaugeCause[]> = {
  sugar: ['storeFull', 'rain', 'heat', 'night', 'noFood', 'fewForagers', 'fewTenders'],
  protein: ['storeFull', 'rain', 'heat', 'night', 'noFood', 'fewForagers', 'hungryBrood'],
  water: ['dryWeather'],
  humidity: ['dryWeather'],
  cleanliness: ['fewCleaners'],
};

/** What the journal sees around the colony now: the facts the causes are read from. */
export interface CauseFacts {
  /** The store chambers have no room for more of it (M3-02c). */
  readonly full: { readonly sugar: boolean; readonly protein: boolean };
  readonly sheltering: boolean;
  readonly middayRest: boolean;
  readonly nightness: number;
  /** Food carried home today so far, and on the last whole day (null: none yet). */
  readonly foodsToday: number;
  readonly foodsYesterday: number | null;
  /** The works' shares of the workers who go out, in percent (M2-07f). */
  readonly shares: { readonly forage: number; readonly tend: number; readonly clean: number };
  readonly workers: number;
  readonly larvae: number;
  /** Rain now or today, or on the last whole day. */
  readonly rainLately: boolean;
  readonly dryNow: boolean;
}

export interface CauseRules {
  readonly fewForagersBelow: number;
  readonly fewTendersBelow: number;
  readonly fewCleanersBelow: number;
  readonly nightAbove: number;
  readonly hungryBroodPerWorker: number;
}

/** Whether `cause` holds now for gauge `kind`. */
function holds(kind: NeedKind, cause: GaugeCause, f: CauseFacts, r: CauseRules): boolean {
  switch (cause) {
    case 'storeFull':
      return kind === 'protein' ? f.full.protein : f.full.sugar;
    case 'rain':
      return f.sheltering;
    case 'heat':
      return f.middayRest;
    case 'night':
      return f.nightness > r.nightAbove;
    case 'noFood':
      return f.foodsToday === 0 && (f.foodsYesterday ?? 0) === 0;
    case 'fewForagers':
      return f.shares.forage < r.fewForagersBelow;
    case 'fewTenders':
      return f.shares.tend < r.fewTendersBelow;
    case 'hungryBrood':
      return f.larvae > f.workers * r.hungryBroodPerWorker;
    case 'dryWeather':
      return f.dryNow || !f.rainLately;
    case 'fewCleaners':
      return f.shares.clean < r.fewCleanersBelow;
  }
}

/** The causes that hold for gauge `kind`, as one bit each (GAUGE_CAUSES' order). */
export function causeMask(kind: NeedKind, facts: CauseFacts, rules: CauseRules): number {
  let mask = 0;
  for (const cause of CAUSES_OF[kind]) {
    if (holds(kind, cause, facts, rules)) mask |= 1 << GAUGE_CAUSES.indexOf(cause);
  }
  return mask;
}

/** The causes of `mask`, in GAUGE_CAUSES' order. */
export function causesOf(mask: number): GaugeCause[] {
  return GAUGE_CAUSES.filter((_, bit) => (mask & (1 << bit)) !== 0);
}
