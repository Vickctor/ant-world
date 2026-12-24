import type { Trails } from '../trail/Trails';
import type { AphidColonies } from '../world/AphidColony';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { HelpKind } from './CrewPlan';
import type { SquadMembers } from './WorkerOrder';
import type { ShareTable, WorkShares } from './WorkShares';

/*
 * The allocator's balance and its view of the world (docs/ARCHITECTURE.md "NPC-hangyák"),
 * apart from `LaborAllocator` (M2-06b, ADR-0033).
 */

/** How many nurses the young and the queen want (content/balance/labor.ts `nurse`). */
export interface NursingBalance {
  /** A nurse keeps up with this many larvae… */
  readonly larvaePerNurse: number;
  /** …an egg or a pupa needing this share of a larva's care. */
  readonly eggCare: number;
  readonly pupaCare: number;
  /** The queen's own nurses. */
  readonly queenNurses: number;
  /**
   * Workers at least this keen on nursing (0 … 1: the young) keep no daily rhythm: they do
   * not doze through the night or the midday rest.
   */
  readonly awakeFrom: number;
}

/** The colony's split without the player's, and how a job is weighed (content/balance/labor.ts). */
export interface AllocationBalance {
  /** The split where the game has no directives (the measurement scene, tests; M2-07f). */
  readonly crew: ShareTable;
  readonly distanceScaleMm: number;
  readonly nestDistanceMm: number;
  /** A job inside a gather mark scores this many times higher (M1-08). */
  readonly gatherBoost: number;
  /** How much more building the earthworks is wanted than digging (M8-02). */
  readonly build: { readonly demand: number };
  /** Nursing (M2-02). */
  readonly nurse: NursingBalance;
}

/** Where an ant is, for the distance to a job: on the surface (mm), or in the nest. */
export interface AntWhereabouts {
  readonly outside: boolean;
  readonly x: number;
  readonly z: number;
}

/**
 * What the jobs are about: the garden's food and the plants' aphids; and the player's
 * directives (M1-08), where there are any.
 */
export interface LaborWorld {
  /** The ants in the player's squads (MS-05b): the works are the others'. */
  readonly squads?: SquadMembers | null;
  readonly food: SurfaceFood;
  readonly aphids: AphidColonies | null;
  /** How the colony's workers are split (M2-07f); without it, the balance's default split. */
  readonly shares?: WorkShares | null;
  /** The garden's marks: no job inside an avoid mark, a gather mark's jobs come first. */
  readonly marks?: MarkRegistry | null;
  /** The pheromone trails: the jobs at their ends are wanted more (MS-06). */
  readonly trails?: Trails | null;
  /**
   * The weather keeps the ants in (rain, M1-09), or the midday rest (M1-12): nobody goes out,
   * nobody goes again.
   */
  readonly sheltering?: boolean;
  /** Only the rain keeps them in, and a covered trail leads out under it (M8-02). */
  readonly dryWays?: boolean;
  /** Share of the outside workers that go out now (M1-12): fewer at night; 1 without it. */
  readonly outsideShare?: number;
  /**
   * A decision note sent the resting reserve out too (M2-06b): as many work outside as ever
   * may, whatever the colony's needs.
   */
  readonly rally?: boolean;
  /** A meter is urgent (M2-07f): the reserve goes out for this work. */
  readonly help?: HelpKind | null;
  /** There is a marked place to dig (M3-01): without one the diggers rest in the nest. */
  readonly digging?: boolean;
  /** Biological time now (ms), for the workers' ages; 0 without it. */
  readonly bioMs?: number;
}

/** Where a garden plant stands (mm). */
export interface PlantPlace {
  readonly x: number;
  readonly z: number;
}
