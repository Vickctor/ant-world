import type { FoodKind } from '../world/FoodItem';

/** What a bird does on the clearing (MV-01), one after the other. */
export type BirdDeed = 'arrive' | 'look' | 'sing' | 'hop' | 'peck' | 'preen' | 'leave';

/**
 * One deed of a visit: times are ms from the visit's beginning, places mm, `yaw` the way it faces
 * (radians, along (sin yaw, cos yaw)). It begins at (x, z) facing `yaw`; a hop ends at (toX, toZ)
 * facing `toYaw`, a peck's beak goes down to (toX, toZ).
 */
export interface BirdAct {
  readonly deed: BirdDeed;
  readonly startMs: number;
  readonly endMs: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly toX: number;
  readonly toZ: number;
  readonly toYaw: number;
}

/** A bird's visit, all of it written before it begins: the same whoever looks, and whenever. */
export interface BirdVisit {
  readonly id: number;
  /** Garden time (ms). */
  readonly arrivesAt: number;
  readonly lengthMs: number;
  /** For what only the picture needs: the bird's glances and ruffles. */
  readonly seed: number;
  readonly acts: readonly BirdAct[];
  /** It hunts the ants (MV-02), and flies over the clearing for a while before it lands. */
  readonly hungry: boolean;
  /** What it lets fall as it leaves, or null. */
  readonly drops: FoodKind | null;
  /** Whether it leaves a feather behind. */
  readonly feather: boolean;
}

/** How a bird goes about on its visit. */
export interface BirdHabits {
  readonly landsMm: readonly [number, number];
  /** It goes no farther from the entrance than this (mm). */
  readonly strayMm: number;
  readonly places: readonly [number, number];
  readonly hopsBetween: readonly [number, number];
  readonly pecksAtPlace: readonly [number, number];
  readonly preenChance: number;
  readonly sings: boolean;
}

/** How far from its feet a beak gets (mm), and how far to a side (radians). */
export interface BeakReach {
  readonly reachMm: readonly [number, number];
  readonly sideRad: number;
}

/** A hungry bird's numbers (MV-02). */
export interface HungryBalance {
  readonly everyMs: number;
  readonly chance: number;
  readonly omenMs: number;
  readonly habits: BirdHabits;
  readonly appetite: readonly [number, number];
  readonly atMostShare: number;
  readonly minWorkers: number;
  readonly away: { readonly chance: number; readonly atMost: number };
  readonly scaredMs: number;
}

/** The bird's numbers (content/balance/bird.ts). */
export interface BirdBalance {
  readonly slotMs: number;
  readonly chance: number;
  readonly minSunDeg: number;
  readonly ground: {
    readonly entranceMm: number;
    readonly clearingMm: number;
    readonly clearanceMm: number;
  };
  readonly calm: BirdHabits;
  readonly hungry: HungryBalance;
  readonly hopMm: readonly [number, number];
  readonly peck: BeakReach & {
    readonly after: BeakReach;
    readonly hit: number;
    readonly biteMg: number;
  };
  readonly drops: {
    readonly insectShare: number;
    readonly seedsChance: number;
    readonly seedsShare: number;
  };
  readonly feather: { readonly chance: number; readonly lastsMs: number };
  readonly ms: {
    readonly arrive: number;
    readonly settle: number;
    readonly look: readonly [number, number];
    readonly hop: number;
    readonly pause: readonly [number, number];
    readonly peck: number;
    readonly preen: readonly [number, number];
    readonly sing: number;
    readonly leave: number;
  };
}
