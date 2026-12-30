import type { RationLevel } from '@domain/colony/Rationing';
import type { RuleData } from '@domain/colonyRules/ColonyRules';
import type { HelpKind } from '@domain/labor/CrewPlan';
import type { JobKind, ShareKind } from '@domain/labor/WorkKind';
import type { NoteOption } from '@domain/notes/NoteOption';
import type { FoodKind } from '@domain/world/FoodItem';
import type { MarkKind } from '@domain/world/MarkRegistry';

/*
 * The port's answers about the garden and the colony's work outside (M1-05 … M1-08, M2-06b),
 * apart from `SimulationPort` (ADR-0033).
 */

/** A piece of food in the garden, as plain data for the 3D view (M1-05). */
export interface FoodItemInfo {
  readonly id: number;
  readonly kind: FoodKind;
  readonly scale: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly spoiled: boolean;
  /** A fallen fruit gone soft and brown (M5-02f): still good to the ants. */
  readonly rotting: boolean;
  /** How much of it is left, 1 when untouched (the ants take from it, M1-06). */
  readonly left: number;
  /** How large it is drawn, times its model: smaller as it is eaten up (M8-19). */
  readonly size: number;
}

/** Sugar, protein and water in a piece of food (mg). */
export interface FoodNutrients {
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly waterMg: number;
}

/** A piece of food the player clicked (M5-02e, ADR-0091): what is left of it, how long it keeps. */
export interface FoodItemDetail {
  readonly id: number;
  readonly kind: FoodKind;
  readonly spoiled: boolean;
  readonly rotting: boolean;
  /** What it holds now, and what it held when it turned up. */
  readonly left: FoodNutrients;
  readonly whole: FoodNutrients;
  /** Garden ms until it starts to spoil or rot (0 once it has), and until it is gone. */
  readonly freshForMs: number;
  readonly goneInMs: number;
}

/** The garden's food the colony's ants have seen (MS-04); `version` changes whenever the list or an item's look does. */
export interface FoodInfo {
  readonly version: number;
  /** All the food lying there, what nobody has seen yet too: for the debug panel (MS-04). */
  readonly total?: number;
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
  /** Gatherers and tenders with nothing to do, looking round the nest (MS-04). */
  readonly searchers?: number;
  /** Workers hauling food (on their way, at the food, carrying, handing over). */
  readonly haulers: number;
  /** Workers tending aphids, or on their way to them or home with honeydew (M1-07). */
  readonly tenders: number;
  /** Workers taking the nest's waste out to the midden (M1-10). */
  readonly cleaners: number;
  /** Workers digging at a marked place, or carrying its soil out (M3-01). */
  readonly diggers?: number;
  /** Workers on guard outside (MS-10). */
  readonly guards?: number;
  /** Workers carrying food home now. */
  readonly carrying: number;
  /** All the workers in the garden, inside and out. */
  readonly workers: number;
  /** Workers nursing the young and the queen (M2-02). */
  readonly nurses: number;
  readonly jobs: readonly JobInfo[];
  readonly trips: Readonly<Record<JobKind, TripInfo>>;
}

/** The aphids on one garden plant (M1-07), as plain data. */
export interface AphidColonyInfo {
  /** The plant's index in the garden's blueprint. */
  readonly plant: number;
  /** Whole aphids on it. */
  readonly count: number;
  /** Whole winter eggs on it (M4-02b). */
  readonly eggs: number;
  /** Whole eggs of theirs in the nest (M10-01). */
  readonly stored: number;
  /** Fresh honeydew waiting for the ants (mg). */
  readonly honeydewMg: number;
  /** How many times the honeydew its barn and the colony's upgrades get from it (M10-05). */
  readonly yieldFactor: number;
  /** The player lets its aphids be eaten when protein is short (M10-05). */
  readonly eaten: boolean;
  /** Whether the colony's scouts have found them. */
  readonly known: boolean;
  /** Whether their plant's foot is in sight (M5-02b): under the fog they do not show. */
  readonly seen: boolean;
  /**
   * Where they sit on the plant, in the order they fill the seats: position (mm) and
   * orientation quaternion, `APHID_SEAT_FLOATS` each. The same array every time.
   */
  readonly seats: Float32Array;
}

/** The barn round the first plant's aphids (M3-02b). */
export interface BarnInfo {
  /** How much of it stands, 0 … 1. */
  readonly share: number;
  /** Its lumps of soil (x, y, z mm), in the order they are put on; the same array every time. */
  readonly lumps: Float32Array;
}

/** The garden's aphids; `version` changes whenever a colony's look does. */
export interface AphidsInfo {
  readonly version: number;
  readonly colonies: readonly AphidColonyInfo[];
  /** Null until the ants begin it. */
  readonly barn: BarnInfo | null;
}

/** A decision note's running shift (M2-06b): its option, and when it began and ends at the latest. */
export interface ShiftInfo {
  readonly option: NoteOption;
  /** Garden time (ms). */
  readonly sinceMs: number;
  readonly untilMs: number;
}

/** The player's directives on the colony's work (M1-08). */
export interface DirectivesInfo {
  /** Changes whenever the player's split does. */
  readonly version: number;
  /** How many workers the player's split gives each kind (MS-01b); the reserve is free. */
  readonly shares: Readonly<Record<ShareKind, number>>;
  /** How many of the reserve are in the player's squads (MS-05b): not free while they are. */
  readonly inSquads: number;
  /** A decision note's shift while it runs (M2-06b); the split above is still the player's. */
  readonly shift: ShiftInfo | null;
  /** A meter is urgent, and the reserve is out for this work (M2-07f); null otherwise. */
  readonly help: HelpKind | null;
  /** How sparingly the colony eats (M10-02). */
  readonly ration: RationLevel;
  /** Those at the mould keep to themselves (M10-03). */
  readonly quarantine: boolean;
  /** The player's „if … then …” rules, first to last (M10-11), and how many fit. */
  readonly rules: readonly RuleData[];
  readonly ruleSlots: number;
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

/** One of the player's pheromone trails (MS-06). */
export interface TrailInfo {
  readonly slot: number;
  /** Its line from the nest entrance: x, z, x, z … (mm); the same array while it lives. */
  readonly points: readonly number[];
  /** How strong it smells, 0 … 1; 0 while it is only planned. */
  readonly strength: number;
  /** How much of its length the ants have laid, 0 … 1. */
  readonly laid: number;
  /** How many ants lay it now. */
  readonly layers: number;
  /** How much of its roof stands, 0 … 1 (M8-02); null while the player asked for none. */
  readonly roof: number | null;
}

export interface TrailsInfo {
  /** The weather or the alarm keeps the ants in: the plans wait. */
  readonly waiting: boolean;
  /** The builders are at the earthworks (M8-02): there is soil for them. */
  readonly building: boolean;
  readonly trails: readonly TrailInfo[];
}

/** How lately the colony's ants walked the ground (MS-04), for the veil over the garden. */
export interface SightInfo {
  /** Changes when it was worked out anew. */
  readonly version: number;
  /** Squares along a side of the garden. */
  readonly side: number;
  /**
   * By square, row by row: 1 in sight … 0 under the faint fog (M5-02b). The same array every
   * time.
   */
  readonly clear: Float32Array;
  /** By square: 1 explored, 0 under the thick fog (M5-02b). The same array every time. */
  readonly explored: Float32Array;
  /** The 20 m forest's regions (M7-02c3); null without that forest. */
  readonly far: FarSightInfo | null;
}

/** How much the player sees of the 20 m forest's regions (M7-02c3, ADR-0090). */
export interface FarSightInfo {
  /** Changes when a region's level does. */
  readonly version: number;
  /** Regions along a side of the forest. */
  readonly side: number;
  /** By region, row by row: 0 unseen, 1 seen a while ago, 2 seen now. The same array every time. */
  readonly levels: Uint8Array;
}
