/** The garden's living prey (MS-08), in the colour table's and the snapshot's order. */
export const PREY_KINDS = ['beetle', 'nymph', 'larva', 'caterpillar'] as const;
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
  /** How often this kind comes, against the others' weights. */
  readonly weight: number;
  readonly speedMmPerS: number;
  readonly turnRadPerS: number;
  /** How far it walks in one go, and how long it rests after. */
  readonly reachMm: readonly [number, number];
  readonly pauseMs: readonly [number, number];
  /** Null: it takes no notice of the ants. */
  readonly reaction: PreyReaction | null;
}

/** The prey's numbers (content/balance/prey.ts). */
export interface PreyBalance {
  readonly slotMs: number;
  readonly stayMs: readonly [number, number];
  readonly leaveAheadMs: number;
  readonly kinds: Readonly<Record<PreyKind, PreyKindBalance>>;
  readonly lookMs: number;
  readonly ground: {
    readonly edgeMarginMm: number;
    readonly entranceClearMm: number;
    readonly attempts: number;
  };
  readonly aphids: {
    readonly settleMs: number;
    readonly sharePerHour: number;
  };
  readonly awayStepMs: number;
  readonly capacity: number;
}
