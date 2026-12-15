import type { AntActivity } from '@domain/agents/AntActivity';
import type { WeatherKind } from '@domain/climate/Weather';
import type { Caste } from '@domain/colony/Ant';
import type { BroodStage } from '@domain/colony/Brood';
import type { DepartureCause } from '@domain/colony/Departed';
import type { NeedsReport } from '@domain/colony/NeedsEvaluator';
import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { Unsubscribe } from '@domain/core/EventBus';
import type { BioMs, EpochMs, SimMs } from '@domain/core/units';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';
import type { JobKind, WorkKind } from '@domain/labor/WorkKind';
import type { LayingFactors } from '@domain/rules/QueenLaying';
import type { Command } from '@domain/sim/Command';
import type { DayPhase } from '@domain/time/DayCycle';
import type { GamePhase } from '@domain/time/GamePhase';
import type { TimePolicy } from '@domain/time/TimePolicy';
import type { FoodKind } from '@domain/world/FoodItem';
import type { MarkKind } from '@domain/world/MarkRegistry';
import type { ColonyLifeInfo } from './queries/journalAnswers';
import type { SnapshotBuffer } from './SnapshotBuffer';

/** The aphid seats' layout, for the view (which may import only types from the domain). */
export { APHID_SEAT_FLOATS } from '@domain/world/PlantStem';

/** Time settings and clocks, as plain data. */
export interface TimeInfo {
  readonly tick: number;
  readonly simMs: SimMs;
  readonly bioMs: BioMs;
  readonly wallMs: EpochMs;
  /** The garden's time (M1-05). */
  readonly worldMs: EpochMs;
  readonly phase: GamePhase;
  readonly bioScale: number;
  readonly bioScaleOverride: number | null;
  readonly worldScale: number;
  readonly worldScaleOverride: number | null;
  readonly offline: TimePolicy['offline'];
}

/** One ant of the colony, as plain data. */
export interface AntInfo {
  readonly id: number;
  readonly caste: Caste;
  readonly name: string;
  readonly bornAt: BioMs;
}

/** The colony's ants, as plain data, in the order they joined (the queen first). */
export interface ColonyInfo {
  readonly ants: readonly AntInfo[];
}

/** What an ant has done so far (M2-03): its card's life story. */
export interface LifeInfo {
  /** Loads of food carried home, trips to the aphids, rounds of feeding, loads carried out. */
  readonly loads: number;
  readonly milkings: number;
  readonly feedings: number;
  readonly cleanings: number;
  /** Biological time of its first trip outside, first load and first milking; null: not yet. */
  readonly firstOutAt: BioMs | null;
  readonly firstLoadAt: BioMs | null;
  readonly firstMilkingAt: BioMs | null;
}

/**
 * One ant and what it is doing now, for its card (M1-03), with its life story (M2-03). An ant
 * the player knew that is gone is still answered, from the colony's memory: `gone` says when
 * and how it left.
 */
export interface AntDetail extends AntInfo {
  /** Null while nothing moves it. */
  readonly activity: AntActivity | null;
  readonly life: LifeInfo;
  /** The player knows it: renamed, picked or followed. */
  readonly familiar: boolean;
  /** On its way out of the garden for good (where nobody dies). */
  readonly leaving: boolean;
  readonly gone: { readonly at: BioMs; readonly cause: DepartureCause } | null;
}

/** What the game was started with (M2-03): it keeps them for its whole life. */
export interface GameInfo {
  readonly seed: number;
  readonly difficulty: DifficultyId;
  /** Empty when the colony has no name (a save from before M2-03). */
  readonly colonyName: string;
}

/** One lack the colony bears: biological days of it behind, and its patience with it. */
export interface LackInfo {
  readonly days: number;
  readonly graceDays: number;
}

/** Hunger, thirst and what they have cost (M2-03); the debug panel shows it. */
export interface LossesInfo {
  readonly hunger: LackInfo;
  readonly thirst: LackInfo;
  /** How fast the ants walk now, 0 … 1. */
  readonly pace: number;
  /** 0 … 1; null without a queen. */
  readonly queenCondition: number | null;
  /** The bodies lying about, and those of them in the nest. */
  readonly bodies: number;
  readonly bodiesInNest: number;
  /** The ants the colony remembers. */
  readonly remembered: number;
}

/** A piece of food in the garden, as plain data for the 3D view (M1-05). */
export interface FoodItemInfo {
  readonly id: number;
  readonly kind: FoodKind;
  readonly scale: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly spoiled: boolean;
  /** How much of it is left, 1 when untouched (the ants take from it, M1-06). */
  readonly left: number;
}

/** The garden's food; `version` changes whenever the list or an item's look does. */
export interface FoodInfo {
  readonly version: number;
  readonly items: readonly FoodItemInfo[];
}

/** One job on the colony's board, as plain data. */
export interface JobInfo {
  readonly id: number;
  readonly kind: JobKind;
  /** The food it is about, if it still lies there; null for cleaning. */
  readonly food: FoodKind | null;
  readonly slots: number;
  readonly taken: number;
}

/** One kind of trip: how many brought food home, and their average (ms; null before one). */
export interface TripInfo {
  readonly count: number;
  readonly meanMs: number | null;
}

/** The colony's work at a glance (M1-06): who is out, the jobs, the trip times. */
export interface LaborInfo {
  /** Workers scouting the garden. */
  readonly scouts: number;
  /** Workers hauling food (on their way, at the food, carrying, handing over). */
  readonly haulers: number;
  /** Workers tending aphids, or on their way to them or home with honeydew (M1-07). */
  readonly tenders: number;
  /** Workers taking the nest's waste out to the midden (M1-10). */
  readonly cleaners: number;
  /** Workers carrying food home now. */
  readonly carrying: number;
  readonly jobs: readonly JobInfo[];
  readonly trips: Readonly<Record<JobKind, TripInfo>>;
}

/** The aphids on one garden plant (M1-07), as plain data. */
export interface AphidColonyInfo {
  /** The plant's index in the garden's blueprint. */
  readonly plant: number;
  /** Whole aphids on it. */
  readonly count: number;
  /** Fresh honeydew waiting for the ants (mg). */
  readonly honeydewMg: number;
  /** Whether the colony's scouts have found them. */
  readonly known: boolean;
  /**
   * Where they sit on the plant, in the order they fill the seats: position (mm) and
   * orientation quaternion, `APHID_SEAT_FLOATS` each. The same array every time.
   */
  readonly seats: Float32Array;
}

/** The garden's aphids; `version` changes whenever a colony's look does. */
export interface AphidsInfo {
  readonly version: number;
  readonly colonies: readonly AphidColonyInfo[];
}

/** The player's split of the colony's outside work (M1-08): whole percent per work kind. */
export interface DirectivesInfo {
  /** Changes whenever the split does. */
  readonly version: number;
  readonly shares: Readonly<Record<WorkKind, number>>;
}

/** One of the player's marks on the garden (M1-08): a circle (mm). */
export interface MarkInfo {
  readonly id: number;
  readonly kind: MarkKind;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
}

/** The garden's marks, in the order they were made; `version` changes with every change. */
export interface MarksInfo {
  readonly version: number;
  readonly marks: readonly MarkInfo[];
}

/** The garden's weather (M1-09). */
export interface WeatherInfo {
  readonly kind: WeatherKind;
  /** Garden time (ms) it turned to `kind`, and the garden time now. */
  readonly since: number;
  readonly worldMs: number;
  /** The weather the debug panel holds, if any. */
  readonly forced: WeatherKind | null;
  /** The coming hours' weather, one per hour after the current one. */
  readonly forecast: readonly WeatherKind[];
  /** The hours of each kind since the game was made here (M2-06; not saved). */
  readonly hoursSeen: Readonly<Record<WeatherKind, number>>;
  /** When the current hour began, and how long an hour of weather is (ms, garden time). */
  readonly slotStart: number;
  readonly slotMs: number;
  /** Whether it keeps the ants in. */
  readonly sheltering: boolean;
}

/**
 * The soil's moisture (M1-09), 0 … 1 per cell, row by row: the garden's ground (rows along
 * +z from −half, columns along +x) and the nest slice (rows from the top down). The arrays
 * are copies, the same ones while `version` stays.
 */
export interface MoistureInfo {
  readonly version: number;
  readonly surface: Float32Array;
  readonly surfaceCols: number;
  readonly surfaceRows: number;
  readonly surfaceCellMm: number;
  readonly nest: Float32Array;
  readonly nestCols: number;
  readonly nestRows: number;
  readonly nestCellVoxels: number;
  /** The brood and store chambers' soil. */
  readonly brood: number;
  readonly store: number;
}

/** The colony's waste (M1-10, mg): in the nest, and on the midden. */
export interface WasteInfo {
  /** Grows when the midden does. */
  readonly version: number;
  readonly nestMg: number;
  readonly middenMg: number;
}

/** The garden's time of day (M1-12, ADR-0030). */
export interface DayInfo {
  /** The local clock's time of day, minutes since midnight (the debug hold, if any). */
  readonly minuteOfDay: number;
  readonly phase: DayPhase;
  /** The sun's height (degrees; under 0 it has set) and compass bearing (from north). */
  readonly sunElevationDeg: number;
  readonly sunAzimuthDeg: number;
  /** 0 by day, 1 at night. */
  readonly nightness: number;
  /** Today's sunrise and sunset on the local clock (minutes since midnight). */
  readonly sunriseMin: number;
  readonly sunsetMin: number;
  /** How much dew lies on the grass, 0 … 1. */
  readonly dew: number;
  /** Whether the ants' behaviour follows the time of day (the player's setting). */
  readonly follow: boolean;
  /** The time of day the debug panel holds, if any. */
  readonly overrideMin: number | null;
  /** Share of the outside workers that go out now. */
  readonly outsideShare: number;
  /** The ants keep in for the midday rest (drought or heat). */
  readonly middayRest: boolean;
}

/** One cohort of the young, as plain data (M2-01). */
export interface BroodCohortInfo {
  readonly stage: BroodStage;
  readonly count: number;
  /** How far through its stage, 0 … 1 (a larva grows with it). */
  readonly progress: number;
  /** The chamber it lies in (Zone.id, M2-02). */
  readonly zone: number;
}

/** A brood chamber (M2-02): its zone, depth below the ground (mm) and soil moisture now. */
export interface BroodChamberInfo {
  readonly zone: number;
  readonly depthMm: number;
  /** 0 … 1; null without a garden. */
  readonly moisture: number | null;
}

/** The colony's young and the queen's laying (M2-01, ADR-0031). */
export interface BroodInfo {
  /** Grows whenever a cohort comes, goes, grows or moves on (the view rebuilds then). */
  readonly version: number;
  readonly eggs: number;
  readonly larvae: number;
  readonly pupae: number;
  /** Oldest first. */
  readonly cohorts: readonly BroodCohortInfo[];
  /** The laying of the last economy step and what it is made of. */
  readonly laying: Readonly<LayingFactors>;
  /** The brood chamber's warmth (relative to the reference) and the larvae's share of food. */
  readonly warmth: number;
  readonly fed: number;
  /** The colony's adults now, and how many it may have for now (COLONY_LIMITS). */
  readonly ants: number;
  readonly maxAnts: number;
  /** Nurses at work and those wanted, and how well they keep up, 0 … 1 (M2-02). */
  readonly nurses: number;
  readonly nursesWanted: number;
  readonly care: number;
  /** The chamber each stage belongs in (Zone.id), −1 before the colony chose. */
  readonly sites: Readonly<Record<BroodStage, number>>;
  /** The brood chambers, shallowest first. */
  readonly chambers: readonly BroodChamberInfo[];
}

/** Serializable read requests, so the simulation can later move to a worker unchanged. */
export type Query =
  | { readonly type: 'Time' }
  | { readonly type: 'StateHash' }
  | { readonly type: 'Colony' }
  | { readonly type: 'Ant'; readonly id: number }
  | { readonly type: 'Needs' }
  | { readonly type: 'Food' }
  | { readonly type: 'Aphids' }
  | { readonly type: 'Labor' }
  | { readonly type: 'Directives' }
  | { readonly type: 'Marks' }
  | { readonly type: 'Weather' }
  | { readonly type: 'Day' }
  | { readonly type: 'Moisture' }
  | { readonly type: 'Waste' }
  | { readonly type: 'Brood' }
  | { readonly type: 'Game' }
  | { readonly type: 'Losses' }
  | { readonly type: 'Absence' }
  | { readonly type: 'ColonyLife' };

export interface QueryResults {
  readonly Time: TimeInfo;
  readonly StateHash: number;
  /** Null where there is no colony (the measurement scene). */
  readonly Colony: ColonyInfo | null;
  /** Null when there is no such ant. */
  readonly Ant: AntDetail | null;
  /** The colony's meters, worked out from its stores (M1-04); null without a colony. */
  readonly Needs: NeedsReport | null;
  /** The same object while nothing changed; null without a garden. */
  readonly Food: FoodInfo | null;
  /** A new object every time (the honeydew flows); null without a garden. */
  readonly Aphids: AphidsInfo | null;
  /** Null where the ants do not work (the measurement scene). */
  readonly Labor: LaborInfo | null;
  /** The same object while the split stays; null without a colony. */
  readonly Directives: DirectivesInfo | null;
  /** The same object while the marks stay; null without a garden. */
  readonly Marks: MarksInfo | null;
  /** A new object every time; null without a garden. */
  readonly Weather: WeatherInfo | null;
  /** A new object every time; null without a garden. */
  readonly Day: DayInfo | null;
  /** The same object while the moisture stays; null without a garden. */
  readonly Moisture: MoistureInfo | null;
  /** A new object every time; null without a colony. */
  readonly Waste: WasteInfo | null;
  /** The same cohorts while the brood's version stays; null without a colony (M2-01). */
  readonly Brood: BroodInfo | null;
  readonly Game: GameInfo;
  /** A new object every time; null without a colony (M2-03). */
  readonly Losses: LossesInfo | null;
  /** The latest absence's summary, if one is kept (M2-06). */
  readonly Absence: AbsenceRecord | null;
  /** The colony's life in brief; null without a colony (M2-06). */
  readonly ColonyLife: ColonyLifeInfo | null;
}

export type QueryResult<Q extends Query> = QueryResults[Q['type']];

/**
 * The only way views and controllers reach the model: commands in, queries and events out.
 * Views never hold live model objects; the 3D view reads the ants from the render snapshots.
 */
export interface SimulationPort {
  /** The last two render snapshots; null where nothing is simulated to draw yet. */
  readonly snapshots: SnapshotBuffer | null;
  /** Queues a command for the next tick; a rejection arrives as a `CommandRejected` event. */
  send(command: Command): void;
  query<Q extends Query>(query: Q): QueryResult<Q>;
  on<K extends DomainEventType>(type: K, handler: (event: DomainEventOf<K>) => void): Unsubscribe;
}
