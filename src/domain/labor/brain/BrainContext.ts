import type { BroodStage } from '../../colony/Brood';
import type { Colony } from '../../colony/Colony';
import type { EventSink } from '../../core/DomainEvent';
import type { HuntBalance } from '../../hunt/HuntBalance';
import type { PreyKind } from '../../prey/PreyBalance';
import type { PreyHerd } from '../../prey/PreyHerd';
import type { Squads } from '../../squad/Squads';
import type { Season } from '../../time/Season';
import type { Trails } from '../../trail/Trails';
import type { AphidColonies } from '../../world/AphidColony';
import type { MarkRegistry } from '../../world/MarkRegistry';
import type { SurfaceFood } from '../../world/SurfaceFood';
import type { HelpKind } from '../CrewPlan';
import type { WorkShares } from '../WorkShares';

/** The brain's numbers (content/balance/labor.ts, colony.ts). */
export interface BrainBalance {
  readonly carry: { readonly speedFactor: number; readonly cropMg: number };
  readonly work: {
    readonly biteMs: number;
    readonly drinkMs: number;
    readonly unloadMs: number;
  };
  readonly scout: {
    readonly detectMm: number;
    readonly patrolWaypoints: readonly [number, number];
    readonly restMs: readonly [number, number];
    readonly markSpread: number;
    readonly avoidRedraws: number;
    readonly reach: {
      readonly fewWorkers: number;
      readonly fewMm: number;
      readonly manyWorkers: number;
      readonly manyMm: number;
    };
    readonly farShare: number;
    readonly farTries: number;
  };
  /** At a squad's place, how long an ant waits before it looks again (ms, MS-05). */
  readonly rally: { readonly waitMs: readonly [number, number] };
  /** The hunt, and each insect's body as a circle (mm, MS-09). */
  readonly hunt: HuntBalance;
  readonly preyRadiusMm: Readonly<Record<PreyKind, number>>;
  readonly tend: {
    readonly roundMs: number;
    readonly fullShare: number;
    readonly maxTripMs: number;
    /** Putting an aphid down on a new plant (M2-08c). */
    readonly placeAphidMs: number;
    /** Taking a pellet from the mound for the aphids' barn, and putting it on (M3-02b). */
    readonly takeSoilMs: number;
    readonly placeSoilMs: number;
  };
  /** Digging (M3-01). */
  readonly dig: { readonly digMs: number; readonly dropMs: number };
  /** Building the earthworks (M8-02). */
  readonly build: { readonly takeMs: number; readonly placeMs: number };
  /** Carrying the nest's waste out (M1-10). */
  readonly clean: {
    readonly loadMg: number;
    readonly pickMs: number;
    readonly dumpMs: number;
  };
  /** Nursing the young and the queen (M2-02). */
  readonly nurse: {
    readonly queenNurses: number;
    readonly carryShare: number;
    readonly fillMs: number;
    readonly feedMs: number;
    readonly feedQueenMs: number;
    readonly pickMs: number;
    readonly dropMs: number;
    /** How many young of each stage a nurse carries at once. */
    readonly carry: Readonly<Record<BroodStage, number>>;
  };
  readonly reachMm: number;
  /** Where an ant stands to eat (M8-19). */
  readonly eating: {
    readonly mouthMm: number;
    readonly soldier: number;
    readonly biteMm: number;
    readonly sipMm: number;
    readonly apartMm: number;
  };
  readonly workerPauseMs: readonly [number, number];
  readonly queenPauseMs: readonly [number, number];
  /** A worker's long rest in the nest at night or in the midday rest (M1-12). */
  readonly dozeMs: readonly [number, number];
  /** Resting in a big colony (M8-05, content/balance/colony.ts). */
  readonly rest: {
    readonly from: number;
    readonly pauseMs: readonly [number, number];
    readonly steps: number;
    /** With a rest chamber, this share of the idle ones' strolls leads there (M8-23). */
    readonly chamberShare: number;
  };
}

/** How fast the ground lets the ants walk (M7-04), a share of their pace. */
export interface GroundPace {
  paceAt(x: number, z: number): number;
}

/** What the brain needs of the world in one tick (the system reuses one object). */
export interface BrainContext {
  colony: Colony;
  food: SurfaceFood;
  /** The plants' aphids (M1-07); null where the garden has none. */
  aphids: AphidColonies | null;
  /** The player's split of the outside work and marks on the garden (M1-08), if any. */
  shares: WorkShares | null;
  marks: MarkRegistry | null;
  /** The player's squads (MS-05b): their ants go where they are sent before anything else. */
  squads: Squads | null;
  /** The player's pheromone trails (MS-06). */
  trails: Trails | null;
  /** The garden's living insects, which a squad may hunt (MS-09). */
  prey: PreyHerd | null;
  /**
   * The weather keeps the ants in (rain, M1-09), or the midday rest in drought or heat (M1-12):
   * those outside go home.
   */
  sheltering: boolean;
  /** Only the rain keeps them in, and a covered trail leads out under it (M8-02). */
  dryWays?: boolean;
  /** Share of the outside workers that go out now: fewer at night (M1-12). */
  outsideShare: number;
  /** A decision note sent the resting reserve out too (M2-06b). */
  rally: boolean;
  /** There is a marked place to dig (M3-01). */
  digging: boolean;
  /**
   * The young are being rescued (MS-07b): every worker in the nest carries them before any
   * other work, as many at once as find young to carry.
   */
  rescuing: boolean;
  /**
   * How many times faster a squad's ants and those the player's alarm calls home walk: the
   * alarm scent (M5-04); 1 without it.
   */
  hurry: number;
  /** The player's alarm calls everyone home (MS-11). */
  alarmed: boolean;
  /** A meter is urgent: the reserve goes out for this work (M2-07f). */
  help: HelpKind | null;
  /**
   * Night or the midday rest (M1-12): the workers in the nest doze between their strolls; from
   * M2-02 not those of nursing age.
   */
  resting: boolean;
  /** How fast the ants walk now, 0 … 1: hunger and thirst slow them (M2-03). */
  pace: number;
  /** How fast they walk outside, 0 … 1: snow on the ground slows them (M4-01b). */
  outdoorPace: number;
  events: EventSink;
  tick: number;
  /** Motion time now, and since the last tick (ms). */
  simMs: number;
  dtMs: number;
  bioMs: number;
  /** Biological time since the last tick (ms): the time outside the nest wears an ant (M2-03). */
  dtBio: number;
  /** The garden's season (M10-01: which way the aphids' eggs go); null without seasons. */
  season: Season | null;
}
