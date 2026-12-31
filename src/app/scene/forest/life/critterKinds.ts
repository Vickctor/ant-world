import type { Homes } from './homes';

/** The forest's small animals nobody minds (M7-04, MV-03): neither the ants nor the game's rules. */
export const CRITTERS = [
  'butterfly',
  'ladybird',
  'snail',
  'bumblebee',
  'bee',
  'dragonfly',
  'midges',
  'firefly',
  'earthworm',
  'woodlice',
  'millipede',
  'springtails',
  'bushCricket',
] as const;
export type CritterKind = (typeof CRITTERS)[number];

/** How one gets about: from blossom to blossom, over a place in the air, on foot, or by leaps. */
export type CritterWay = 'blossoms' | 'air' | 'foot' | 'leaps';

export interface CritterTraits {
  readonly way: CritterWay;
  /** What it lives by, and at what share of those places. */
  readonly home: keyof Homes;
  readonly livedIn: number;
  /** Each blossom is one kind's: theirs are numbered from that to that, so none sit on another. */
  readonly blossoms?: readonly [number, number];
  /** So many live together at one place. */
  readonly many: number;
  /** The most drawn at once. */
  readonly capacity: number;
  /** What a click finds it by: how far round and how high (mm). */
  readonly reach: readonly [number, number];
  /** Touched, it keeps still or is off this long (s). */
  readonly startledS: number;
  readonly roughness: number;
}

const FLYER = { many: 1, capacity: 64, startledS: 14 } as const;
const WALKER = { way: 'foot', many: 1, capacity: 64 } as const;

export const TRAITS: Readonly<Record<CritterKind, CritterTraits>> = {
  butterfly: {
    ...FLYER,
    ...{ way: 'blossoms', home: 'flowers', livedIn: 1, reach: [16, 14], roughness: 0.7 },
    blossoms: [0, 0.45],
  },
  // More than its body: it is small, and walks on.
  ladybird: {
    ...WALKER,
    ...{ home: 'flowers', livedIn: 0.25, reach: [10, 9], startledS: 4, roughness: 0.22 },
  },
  snail: {
    ...WALKER,
    ...{ home: 'damp', livedIn: 0.1, reach: [14, 18], startledS: 6, roughness: 0.38 },
  },
  bumblebee: {
    ...FLYER,
    ...{ way: 'blossoms', home: 'flowers', livedIn: 0.7, reach: [13, 13], roughness: 0.85 },
    blossoms: [0.45, 0.72],
  },
  bee: {
    ...FLYER,
    ...{ way: 'blossoms', home: 'flowers', livedIn: 0.9, reach: [10, 10], roughness: 0.7 },
    blossoms: [0.72, 1],
  },
  dragonfly: {
    ...FLYER,
    ...{ way: 'air', home: 'water', livedIn: 1, reach: [24, 16], roughness: 0.35 },
  },
  midges: {
    ...{ way: 'air', home: 'air', livedIn: 0.4, many: 26, capacity: 156 },
    ...{ reach: [42, 55], startledS: 3, roughness: 0.7 },
  },
  firefly: {
    ...FLYER,
    ...{ way: 'air', home: 'open', livedIn: 0.7, reach: [14, 12], roughness: 0.5 },
  },
  earthworm: {
    ...WALKER,
    ...{ home: 'open', livedIn: 0.4, reach: [26, 9], startledS: 9, roughness: 0.42 },
  },
  woodlice: {
    ...{ way: 'foot', home: 'wood', livedIn: 0.6, many: 3, capacity: 48 },
    ...{ reach: [26, 9], startledS: 6, roughness: 0.45 },
  },
  millipede: {
    ...WALKER,
    ...{ home: 'wood', livedIn: 0.35, reach: [20, 8], startledS: 8, roughness: 0.3 },
  },
  springtails: {
    ...{ way: 'leaps', home: 'damp', livedIn: 0.5, many: 5, capacity: 160 },
    ...{ reach: [18, 8], startledS: 1, roughness: 0.6 },
  },
  bushCricket: {
    ...{ way: 'leaps', home: 'open', livedIn: 0.45, many: 1, capacity: 32 },
    ...{ reach: [15, 14], startledS: 1.6, roughness: 0.5 },
  },
};
