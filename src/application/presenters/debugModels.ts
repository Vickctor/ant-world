import type { WeatherKind } from '@domain/climate/Weather';
import type { BroodStage } from '@domain/colony/Brood';
import type { LayingFactors } from '@domain/rules/QueenLaying';
import type { DayPhase } from '@domain/time/DayCycle';
import type { SaveProblem } from '../ports/SaveRepository';

/** The young and the laying, rounded so the panel changes only when something shows. */
export interface BroodDebugModel {
  readonly eggs: number;
  readonly larvae: number;
  readonly pupae: number;
  /** Adults now, and how many ants and young the nest has room for (M2-07). */
  readonly ants: number;
  readonly room: number;
  /** Eggs a biological day, to 0.1. */
  readonly perDay: number;
  /** The laying's factors (0 … 1, to 0.01; `size` in eggs a day, to 0.1), in their order. */
  readonly factors: readonly { readonly key: LayingFactorKey; readonly value: number }[];
  /** The brood chamber's warmth and the larvae's share of food, to 0.01. */
  readonly warmth: number;
  readonly fed: number;
  /** Nurses at work and wanted, and how well they keep up, to 0.01 (M2-02). */
  readonly nurses: number;
  readonly nursesWanted: number;
  readonly care: number;
  /** The brood chambers, shallowest first (M2-02). */
  readonly chambers: readonly BroodChamberDebugModel[];
}

/** A brood chamber (M2-02): how deep, how moist (to 0.01), whose site it is, its young. */
export interface BroodChamberDebugModel {
  readonly depthMm: number;
  readonly moisture: number | null;
  readonly sites: readonly BroodStage[];
  readonly young: number;
}

/** The laying's factors the panel lists. */
export const LAYING_FACTOR_KEYS = [
  'size',
  'age',
  'protein',
  'sugar',
  'water',
  'humidity',
  'warmth',
  'load',
  'care',
  'room',
  'growth',
  'plenty',
] as const satisfies readonly (keyof LayingFactors)[];
export type LayingFactorKey = (typeof LAYING_FACTOR_KEYS)[number];

export interface DayDebugModel {
  /** The local clock's time of day, in whole minutes. */
  readonly minute: number;
  readonly phase: DayPhase;
  /** The debug panel holds it. */
  readonly held: boolean;
  /** Dew on the grass and the share of the outside workers that go out, to 0.01. */
  readonly dew: number;
  readonly outsideShare: number;
  readonly middayRest: boolean;
  readonly follow: boolean;
}

export interface ClimateDebugModel {
  readonly kind: WeatherKind;
  readonly forced: WeatherKind | null;
  /** Moisture, to 0.01: the garden's ground on average, and the two chambers' soil. */
  readonly ground: number;
  readonly brood: number;
  readonly store: number;
}

export interface LaborDebugModel {
  readonly scouts: number;
  readonly haulers: number;
  readonly tenders: number;
  readonly carrying: number;
  readonly jobs: number;
  /** Hauling trips home, and their average. */
  readonly trips: number;
  readonly meanTripMs: number | null;
  /** Trips home from the aphids (M1-07), and their average. */
  readonly tendTrips: number;
  readonly meanTendTripMs: number | null;
  /** Workers cleaning, and their trips to the midden (M1-10). */
  readonly cleaners: number;
  readonly cleanTrips: number;
  readonly meanCleanTripMs: number | null;
  /** The colony's waste, to 0.01 mg: in the nest and on the midden. */
  readonly wasteNestMg: number;
  readonly wasteMiddenMg: number;
}

export interface AphidsDebugModel {
  /** Whole aphids. */
  readonly count: number;
  /** Honeydew waiting for the ants, to 0.01 mg. */
  readonly honeydewMg: number;
  /** Colonies the scouts have found. */
  readonly known: number;
  /** Plants with aphids on them (M2-08b). */
  readonly plants: number;
}

/** Who is in the colony, until the ant card arrives (M1-03). */
export interface ColonyDebugModel {
  readonly queen: string | null;
  readonly workers: readonly string[];
  /** Ants in the garden now, from the render snapshot. */
  readonly outside: number;
}

/** How this session began: a new game, or which save it continues. */
export interface StartInfo {
  readonly source: 'new' | 'save';
  /** 0: the latest save; 1, 2…: an older copy. */
  readonly copy: number;
  readonly problems: readonly SaveProblem[];
  readonly loadMs: number;
  /** Tick and state hash right after loading, before the first step. */
  readonly tick: number;
  readonly hash: number;
}

export interface SaveViewModel {
  readonly count: number;
  readonly failures: number;
  readonly tick: number;
  readonly hash: number;
  readonly savedAt: number;
  readonly snapshotMs: number;
  readonly writeMs: number;
  readonly bytes: number;
}
