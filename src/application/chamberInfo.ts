import type { BroodStage } from '@domain/colony/Brood';
import type { RejectionCode } from '@domain/sim/Command';
import type { ChamberPurpose, StoredFood, StoreKeeps, ZonePurpose } from '@domain/world/Zone';

/** What a chamber is used for: its purpose, or nothing yet (two of the starting nest's). */
export type ChamberUse = ZonePurpose | 'hollow';
/** `plenty`: full of sugar the colony makes good use of (M8-25), no shortage of room. */
export type ChamberState = 'ok' | 'filling' | 'full' | 'plenty';

/** One food in a store chamber, and how much of it fits there (mg). */
export interface ChamberFood {
  readonly mg: number;
  readonly roomMg: number;
  /** What of it the chamber keeps no more: the ants are carrying it out (M8-25b). */
  readonly leavingMg: number;
  /** A full heap of it, however little the chamber may keep. */
  readonly heapMg: number;
}

/** What the player has a store chamber keep (M8-25b). */
export interface StorePlan {
  readonly keeps: StoreKeeps;
  /** The food only this chamber keeps: it cannot give that up. */
  readonly last: readonly StoredFood[];
}

/** What a chamber could be for instead (M8-23), and why it cannot; null: it can. */
export interface ChamberTurn {
  readonly purpose: ChamberPurpose;
  readonly refused: RejectionCode | null;
}

/** A chamber being emptied for another use (M8-23). */
export interface ChamberTurningInfo {
  readonly to: ChamberPurpose;
  /** The young still to be carried out of it. */
  readonly young: number;
}

/** A chamber of the nest for its card (M3-02c), in nest grid coordinates. */
export interface ChamberInfo {
  /** Its Zone.id; below zero for a chamber without a purpose. */
  readonly id: number;
  readonly use: ChamberUse;
  /** The sun chamber (M3-02b): a brood chamber under the garden's flat stone. */
  readonly sunny: boolean;
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly depthMm: number;
  /** The queen is here now. */
  readonly queen: boolean;
  /** A brood chamber's young by stage, and how many fit there. */
  readonly young: (Readonly<Record<BroodStage, number>> & { readonly room: number }) | null;
  readonly food: { readonly sugar: ChamberFood; readonly protein: ChamberFood } | null;
  /** What a store chamber is set to keep; null in every other chamber. */
  readonly plan: StorePlan | null;
  /** What it is being made into (M8-23), or null. */
  readonly turning: ChamberTurningInfo | null;
  /** What else it could be for; empty where it always stays what it is. */
  readonly turns: readonly ChamberTurn[];
  /** What is to leave it has nowhere to go for now: the other chambers are full. */
  readonly stuck: boolean;
  /** How many ants a rest chamber gives room for (M8-23); null in every other. */
  readonly restRoom: number | null;
  /** What lies in a waste chamber (M8-24), mg; null elsewhere. */
  readonly wasteMg: number | null;
  /** The soil's moisture, 0 … 1; null where it is not followed. */
  readonly moisture: number | null;
  readonly tempC: number | null;
  readonly state: ChamberState;
  /** The player picked it to winter in (M10-02). */
  readonly chosen: boolean;
  /** The player may pick it: a dug chamber, not a treasury (M10-02). */
  readonly pickable: boolean;
  /** Mould lies among the waste here (M10-03). */
  readonly mouldy: boolean;
  /** The colony winters here (M4-02b): its workers, and how many the chamber has room for. */
  readonly winter: { readonly ants: number; readonly room: number } | null;
}

export interface ChambersInfo {
  readonly chambers: readonly ChamberInfo[];
  /** The young in all the brood chambers, and how many fit; 0 without a brood chamber. */
  readonly young: number;
  readonly youngRoom: number;
  /** The queen lays less for want of room for the young. */
  readonly crowded: boolean;
  /** The store chambers have no room for more of it. */
  readonly full: { readonly sugar: boolean; readonly protein: boolean };
  /** There is more sugar than the colony keeps back, and it thrives on it (M8-25). */
  readonly plenty: boolean;
  /** The rare materials in the treasuries and their room (mg; M5-05a); null without one. */
  readonly treasury: TreasuryInfo | null;
  /** What breeds the mould in the nest; null without any. */
  readonly mould: MouldInfo | null;
}

/** What mould grows from (`rules/Mould`): a chamber too wet, or too much waste. */
export interface MouldInfo {
  /** A chamber this wet (0 … 1) breeds it. */
  readonly wetFrom: number;
  /** The waste in the nest, and from how much on it breeds mould (mg). */
  readonly wasteMg: number;
  readonly wasteFromMg: number;
}

/** What the treasuries hold (M5-05a), mg to 0.1, and how much fits. */
export interface TreasuryInfo {
  readonly resinMg: number;
  readonly needlesMg: number;
  readonly violetSeedMg: number;
  readonly chitinMg: number;
  readonly roomMg: number;
}
