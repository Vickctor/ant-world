import type { AphidColonies } from '../world/AphidColony';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { WorkShares } from './WorkShares';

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

/** How many of the colony's workers go out, and how a job is weighed (content/balance/labor.ts). */
export interface AllocationBalance {
  readonly outside: {
    readonly baseShare: number;
    readonly maxShare: number;
    readonly foundFloor: number;
  };
  readonly scoutShare: number;
  readonly distanceScaleMm: number;
  readonly nestDistanceMm: number;
  /** A job inside a gather mark scores this many times higher (M1-08). */
  readonly gatherBoost: number;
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
  readonly food: SurfaceFood;
  readonly aphids: AphidColonies | null;
  /** How the outside work is split; without it every work may take any place outside. */
  readonly shares?: WorkShares | null;
  /** The garden's marks: no job inside an avoid mark, a gather mark's jobs come first. */
  readonly marks?: MarkRegistry | null;
  /**
   * The weather keeps the ants in (rain, M1-09), or the midday rest (M1-12): nobody goes out,
   * nobody goes again.
   */
  readonly sheltering?: boolean;
  /** Share of the outside workers that go out now (M1-12): fewer at night; 1 without it. */
  readonly outsideShare?: number;
  /**
   * A decision note sent the resting reserve out too (M2-06b): as many work outside as ever
   * may, whatever the colony's needs.
   */
  readonly rally?: boolean;
  /** Biological time now (ms), for the workers' ages; 0 without it. */
  readonly bioMs?: number;
}

/** Where a garden plant stands (mm). */
export interface PlantPlace {
  readonly x: number;
  readonly z: number;
}
