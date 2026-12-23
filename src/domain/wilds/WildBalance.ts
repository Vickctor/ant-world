import type { Season } from '../time/Season';
import type { FoodKind } from '../world/FoodItem';
import type { WildId } from './Wilds';

/**
 * What takes ants in a special area (ADR-0131): a `centipede` hunts whoever comes, unless enough
 * ants guard the place; midday `heat` on bare sand and the `flood` of rain in a hollow take them
 * guarded or not, but only in their time.
 */
export type WildPerilKind = 'centipede' | 'heat' | 'flood';

/** When the perils that come and go are about. */
export interface WildPerilRules {
  /** Between these minutes of the day, in air at least so warm (°C). */
  readonly heat: { readonly fromMin: number; readonly toMin: number; readonly airC: number };
  /** While it rains, and so many hours after. */
  readonly flood: { readonly hours: number };
}

/** What one special area gives and asks (content/balance/wilds.ts). */
export interface WildPlaceBalance {
  /** Its own food: a piece of `kind` in a slot with `chance`, by the season. */
  readonly food: {
    readonly kind: FoodKind;
    readonly chance: number;
    readonly scale: readonly [number, number];
    readonly seasons: Readonly<Record<Season, number>>;
  };
  readonly peril: {
    readonly kind: WildPerilKind;
    /** From one ant taken to the next (garden ms), and the most a garden day. */
    readonly everyMs: number;
    readonly mostADay: number;
  };
}

export interface WildBalance {
  /** How often a piece of food may come (garden ms). */
  readonly slotMs: number;
  /** From the opening to the first ant taken. */
  readonly settleMs: number;
  /** Never more in a garden day than this share of the workers. */
  readonly mostShare: number;
  /** The most one absence costs, all areas together apart. */
  readonly awayMost: number;
  /** So many ants together (a soldier counts for more) this near its middle keep it safe. */
  readonly guard: { readonly strength: number; readonly nearMm: number };
  readonly scaredMs: number;
  readonly perils: WildPerilRules;
  /** Tries at a free spot for a piece of food. */
  readonly attempts: number;
  readonly places: Readonly<Record<WildId, WildPlaceBalance>>;
}
