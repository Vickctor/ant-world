import type { BandBalance } from '../world/ExploredBand';
/**
 * The garden's living prey (MS-08), in the colour table's and the snapshot's order; the last one,
 * the wolf spider (MS-11), hunts the ants, and squads can set on it as on the others.
 */
export const PREY_KINDS = ['beetle', 'nymph', 'larva', 'caterpillar', 'spider'] as const;
export type PreyKind = (typeof PREY_KINDS)[number];

export function isPreyKind(value: unknown): value is PreyKind {
  return typeof value === 'string' && (PREY_KINDS as readonly string[]).includes(value);
}

/** What an insect does when an ant comes within `radiusMm`, until none has for `calmMs`. */
export interface PreyReaction {
  /** It runs (or backs) away at `speedMmPerS`, or rolls up and lies still. */
  readonly kind: 'flee' | 'curl';
  readonly radiusMm: number;
  readonly calmMs: number;
  readonly speedMmPerS: number;
}

export interface PreyKindBalance {
  /** How often this kind comes, against the others' weights; 0: never by itself (the spider). */
  readonly weight: number;
  readonly speedMmPerS: number;
  /** Its pace when it goes for an ant (the spider); none for the others. */
  readonly rushMmPerS?: number;
  readonly turnRadPerS: number;
  /** How far it walks in one go, and how long it rests after. */
  readonly reachMm: readonly [number, number];
  readonly pauseMs: readonly [number, number];
  /** Null: it takes no notice of the ants. */
  readonly reaction: PreyReaction | null;
  /** How long one stays, where it differs from the others' (garden ms). */
  readonly stayMs?: readonly [number, number];
  /**
   * A hunter's pull towards the ants' doorway (M7-02): it sets off within this angle (rad) of
   * the way there. The others wander where they will (π).
   */
  readonly driftRad?: number;
}

/** The prey's numbers (content/balance/prey.ts). */
export interface PreyBalance {
  readonly slotMs: number;
  readonly stayMs: readonly [number, number];
  readonly leaveAheadMs: number;
  readonly kinds: Readonly<Record<PreyKind, PreyKindBalance>>;
  readonly lookMs: number;
  /** The 20 m forest's insects (M7-02c2c1): the band round the known regions; none without. */
  readonly far?: BandBalance;
  readonly ground: {
    readonly edgeMarginMm: number;
    readonly entranceClearMm: number;
    /** They turn up and go no nearer the middle than this (mm, M7-02). */
    readonly spawnClearMm: number;
    /**
     * The debug panel's insects come no farther out than `debugReachMm` each way and no nearer
     * the middle than `debugFromMm` (mm, M7-02): at the clearing's edge, in view.
     */
    readonly debugReachMm: number;
    readonly debugFromMm: number;
    readonly attempts: number;
  };
  readonly aphids: {
    readonly settleMs: number;
    readonly sharePerHour: number;
  };
  readonly awayStepMs: number;
  readonly capacity: number;
}
