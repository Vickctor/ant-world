import type { FoodKind } from '../world/FoodItem';

/** The big harmless animals that pass through the forest (MV-05). */
export const ROAM_KINDS = ['hedgehog', 'squirrel'] as const;
export type RoamKind = (typeof ROAM_KINDS)[number];

/** `go`: from the last place to this one; `search`: turns the litter, or digs; `sit`: looks about. */
export type RoamDeed = 'go' | 'search' | 'sit';

/** One thing it does; times are ms from its coming, places mm. */
export interface RoamAct {
  readonly deed: RoamDeed;
  readonly startMs: number;
  readonly endMs: number;
  /** Where it is at the act's end, and where it went from. */
  readonly x: number;
  readonly z: number;
  readonly fromX: number;
  readonly fromZ: number;
}

/** A whole visit, written before it begins. */
export interface RoamVisit {
  /** The slot that brought it; below 0: called by the debug panel. */
  readonly id: number;
  readonly kind: RoamKind;
  /** Garden time (ms). */
  readonly arrivesAt: number;
  readonly lengthMs: number;
  readonly seed: number;
  readonly acts: readonly RoamAct[];
}

/** One kind's numbers (content/balance/bigAnimals.ts); times are the garden's, distances mm. */
export interface RoamBalance {
  readonly slotMs: number;
  readonly chance: number;
  readonly hoursMin: readonly [number, number];
  /** The days of the year it is about. */
  readonly yearDays: readonly [number, number];
  /** It comes in from so far, passes by the entrance no nearer than this, and searches so many places. */
  readonly fromMm: number;
  readonly passMm: readonly [number, number];
  readonly places: readonly [number, number];
  /** Its feet keep so far from the trunks. */
  readonly clearMm: number;
  readonly mmPerS: number;
  readonly searchMs: readonly [number, number];
  readonly sitMs: readonly [number, number];
  /** What it leaves behind at each place it searched, how likely, and how much of a whole one. */
  readonly leaves: {
    readonly kind: FoodKind;
    readonly chance: number;
    readonly share: number;
  };
  /** The ants this near it run home, for so long. */
  readonly scares: { readonly nearMm: number; readonly forMs: number };
}
