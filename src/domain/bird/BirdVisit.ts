/** What the bird does, one thing after the other (MV-01). */
export const BIRD_DEEDS = ['arrive', 'look', 'hop', 'peck', 'preen', 'sing', 'leave'] as const;
export type BirdDeed = (typeof BIRD_DEEDS)[number];

/**
 * One deed of a visit. Times are ms from the visit's start; places are the point between the
 * bird's feet on the ground (mm), and `yaw` is where it faces: along (sin yaw, cos yaw).
 */
export interface BirdAct {
  readonly deed: BirdDeed;
  readonly startMs: number;
  readonly endMs: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /**
   * Where it ends: a hop's landing; for a peck, the point its beak hits. Else the place itself.
   */
  readonly toX: number;
  readonly toZ: number;
  readonly toYaw: number;
}

/** A bird's visit to the clearing, drawn as a whole before it begins. */
export interface BirdVisit {
  readonly id: number;
  /** When it begins (garden ms) and how long it takes. */
  readonly arrivesAt: number;
  readonly lengthMs: number;
  /** For what differs from bird to bird only in looks. */
  readonly seed: number;
  /** In order, without gaps, from 0 to `lengthMs`. */
  readonly acts: readonly BirdAct[];
}

type Range = readonly [number, number];

/** The numbers of the visits (content/balance/bird.ts). */
export interface BirdBalance {
  readonly slotMs: number;
  readonly chance: number;
  readonly minSunDeg: number;
  readonly ground: {
    readonly entranceMm: Range;
    readonly clearingMm: number;
    readonly clearanceMm: number;
  };
  readonly places: Range;
  readonly hopsBetween: Range;
  readonly hopMm: Range;
  readonly pecksAtPlace: Range;
  readonly peck: { readonly reachMm: Range; readonly sideRad: number };
  readonly preenChance: number;
  readonly ms: {
    readonly arrive: number;
    readonly settle: number;
    readonly look: Range;
    readonly hop: number;
    readonly pause: Range;
    readonly peck: number;
    readonly preen: Range;
    readonly sing: number;
    readonly leave: number;
  };
}
