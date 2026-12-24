import type { Colony } from '../../colony/Colony';
import type { EventSink } from '../../core/DomainEvent';
import type { Season } from '../../time/Season';
import type { Trails } from '../../trail/Trails';
import type { AphidColonies } from '../../world/AphidColony';
import type { MarkRegistry } from '../../world/MarkRegistry';
import type { SurfaceFood } from '../../world/SurfaceFood';
import type { JobBoard } from '../JobBoard';
import { JOB_KINDS, type JobKind } from '../WorkKind';

/** A place on the garden (mm). */
export interface Spot {
  readonly x: number;
  readonly z: number;
}

/**
 * What the time-away labour works with in one catch-up step (M2-05): the world as it is, the
 * step's length and pace. One object, filled in place every step.
 */
export interface AwayStep {
  colony: Colony;
  food: SurfaceFood;
  aphids: AphidColonies | null;
  marks: MarkRegistry | null;
  /** The player's pheromone trails (MS-06). */
  trails: Trails | null;
  /** Rain, and only the covered trails lead out (M8-02). */
  sheltering?: boolean;
  dryWays?: boolean;
  jobs: JobBoard;
  events: EventSink;
  /** The step's motion time (ms): what the trips take. */
  dtMs: number;
  /** Biological time now and in the step (ms): the life stories and the wear. */
  bioMs: number;
  dtBio: number;
  /** How fast the ants walk, 0 … 1 (M2-03). */
  pace: number;
  /** …and on trips outside, snow on the ground slowing them too (M4-01b). */
  outdoorPace: number;
  /** The garden's season (M10-01); null without seasons. */
  season: Season | null;
}

/** How many workers do each work this step (fractions: an expected number). */
export class WorkCounts {
  readonly byJob = new Float64Array(JOB_KINDS.length);
  scouts = 0;
  /** Gatherers and tenders with nothing to do, looking round the nest (MS-04). */
  searchers = 0;

  of(kind: JobKind): number {
    return this.byJob[JOB_KINDS.indexOf(kind)] ?? 0;
  }

  set(kind: JobKind, n: number): void {
    this.byJob[JOB_KINDS.indexOf(kind)] = n;
  }

  /** The workers busy outside, scouts and all. */
  get outside(): number {
    let n = this.scouts + this.searchers;
    for (let k = 0; k < this.byJob.length; k++) n += this.byJob[k] ?? 0;
    return n;
  }

  clear(): void {
    this.byJob.fill(0);
    this.scouts = 0;
    this.searchers = 0;
  }
}
