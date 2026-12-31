import type { BirdSystem, PeckAim } from '@domain/bird/BirdSystem';
import type { BirdVisit } from '@domain/bird/BirdVisit';
import type { BirdVisits, Feather } from '@domain/bird/BirdVisits';
import type { RoamVisit } from '@domain/roam/RoamVisit';
import type { RoamVisits } from '@domain/roam/RoamVisits';
import type { SimState } from '@domain/sim/SimState';
import type { BirdDanger } from './alarmInfo';
import { type BeastsInfo, beastsInfo } from './beastInfo';
import type { Query } from './SimulationPort';

/** The bird on the clearing (MV-01), or the hungry one flying over it (MV-02): all it will do. */
export interface BirdInfo {
  readonly visit: BirdVisit;
  /** When it lands, on the simulated clock (ms): the 3D view reads that every frame. */
  readonly beganAtSimMs: number;
}

/** The hedgehog or the squirrel passing through (MV-05): all it will do. */
export interface RoamerInfo {
  readonly visit: RoamVisit;
  /** When it came, on the simulated clock (ms). */
  readonly beganAtSimMs: number;
}

/** The queries about the forest's visitors: the birds, the beasts (MV-04), the roamers (MV-05). */
export type BirdQuery = Extract<
  Query,
  { type: 'Bird' | 'BirdAim' | 'Feather' | 'Beasts' | 'Roamer' }
>;

/** What the port tells of the birds. */
export class BirdAnswers {
  readonly #visits: BirdVisits;
  readonly #system: BirdSystem;
  readonly #roams: RoamVisits;
  readonly #state: SimState;

  constructor(visits: BirdVisits, system: BirdSystem, roams: RoamVisits, state: SimState) {
    this.#roams = roams;
    this.#visits = visits;
    this.#system = system;
    this.#state = state;
  }

  answer(query: BirdQuery): BirdInfo | PeckAim | Feather | BeastsInfo | RoamerInfo | null {
    const { clock } = this.#state;
    if (query.type === 'Beasts') return beastsInfo(this.#state);
    if (query.type === 'Roamer') return this.#roamer();
    if (query.type === 'Feather') return this.#visits.featherAt(clock.worldMs);
    const visit = this.#visits.near(clock.worldMs);
    if (!visit) return null;
    if (query.type === 'BirdAim') return this.#system.aimAt(this.#state, visit, query.act);
    return { visit, beganAtSimMs: clock.simMs - (clock.worldMs - visit.arrivesAt) };
  }

  #roamer(): RoamerInfo | null {
    const { clock } = this.#state;
    const visit = this.#roams.at(clock.worldMs);
    return visit && { visit, beganAtSimMs: clock.simMs - (clock.worldMs - visit.arrivesAt) };
  }

  /** The hungry bird about, for the warning; null for none, once it flies off, or with nobody out. */
  get danger(): BirdDanger | null {
    const { worldMs } = this.#state.clock;
    const visit = this.#visits.near(worldMs);
    if (!visit?.hungry || !this.#system.threatens(this.#state)) return null;
    const { id, arrivesAt, acts } = visit;
    if (worldMs >= arrivesAt + (acts.at(-1)?.startMs ?? 0)) return null;
    return { id, landed: worldMs >= arrivesAt };
  }
}

const TYPES: readonly Query['type'][] = ['Bird', 'BirdAim', 'Feather', 'Beasts', 'Roamer'];

/** Whether `query` is one of the birds' or the beasts'. */
export function isBirdQuery(query: Query): query is BirdQuery {
  return TYPES.includes(query.type);
}
