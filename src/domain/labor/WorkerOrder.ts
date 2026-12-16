import { MS_PER_DAY } from '../core/units';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { AntAgents } from './AntAgents';
import { WORK_KINDS } from './WorkKind';

/** The ants the player keeps in squads (MS-05b, `Squads`). */
export interface SquadMembers {
  readonly size: number;
  has(antId: number): boolean;
}

/**
 * The order of the colony's workers for the outside works and for nursing (M2-02, ADR-0032):
 * by how keen each is on the work at its age (the species' `taskAffinity` curves): the oldest
 * go out, the youngest nurse. Split out of `LaborAllocator` (M2-06b, ADR-0033).
 *
 * The keenness of every worker slot is worked out once per biological time and per change of
 * the workers, so ranking compares numbers; allocates nothing but when the slots grow.
 */
export class WorkerOrder {
  readonly #species: SpeciesProfile;
  #outKeen = new Float64Array(0);
  #nurseKeen = new Float64Array(0);
  #keenAt = Number.NaN;
  #keenFor: AntAgents | null = null;
  #keenCount = -1;

  constructor(species: SpeciesProfile) {
    this.#species = species;
  }

  /**
   * Whether fewer than `limit` workers come before worker `i` for nursing (`nurse`) or the
   * outside works: keener at their age, or as keen and of the age the curve favours (the
   * younger for nursing, the older outside), or of the same age and a lower id. A scan of the
   * workers, so the order is always the colony's as it is now. Those in a squad (MS-05b) are
   * not in the order: the others do the works.
   */
  among(
    agents: AntAgents,
    i: number,
    limit: number,
    bioNow: number,
    nurse: boolean,
    squads: SquadMembers | null = null,
  ): boolean {
    if (agents.caste(i) !== 'worker' || limit <= 0) return false;
    if (squads?.has(agents.ids[i] ?? 0)) return false;
    this.#keenNow(agents, bioNow);
    const worker = agents.castes[i];
    let before = 0;
    for (let j = 0; j < agents.count; j++) {
      if (j === i || agents.castes[j] !== worker) continue;
      if (!this.#ahead(agents, j, i, nurse) || squads?.has(agents.ids[j] ?? 0)) continue;
      if (++before >= limit) return false;
    }
    return true;
  }

  /** How keen a worker born at `born` is on nursing, or on the work outside it likes best. */
  keenness(born: number, bioNow: number, nurse: boolean): number {
    const ageDays = (bioNow - born) / MS_PER_DAY;
    const species = this.#species;
    if (nurse) return species.workAffinity('nurse', ageDays, 'worker');
    let best = 0;
    for (const kind of WORK_KINDS) {
      best = Math.max(best, species.workAffinity(kind, ageDays, 'worker'));
    }
    return best;
  }

  /** Whether worker `j` comes before worker `i`. */
  #ahead(agents: AntAgents, j: number, i: number, nurse: boolean): boolean {
    const keens = nurse ? this.#nurseKeen : this.#outKeen;
    const k = keens[j] ?? 0;
    const keen = keens[i] ?? 0;
    if (k !== keen) return k > keen;
    const b = agents.bornAt[j] ?? 0;
    const born = agents.bornAt[i] ?? 0;
    if (b !== born) return nurse ? b > born : b < born;
    return (agents.ids[j] ?? 0) < (agents.ids[i] ?? 0);
  }

  /** Works every worker's keenness out for `bioNow`, unless it already stands for it. */
  #keenNow(agents: AntAgents, bioNow: number): void {
    if (bioNow === this.#keenAt && agents === this.#keenFor && agents.count === this.#keenCount) {
      return;
    }
    if (this.#outKeen.length < agents.capacity) {
      this.#outKeen = new Float64Array(agents.capacity);
      this.#nurseKeen = new Float64Array(agents.capacity);
    }
    for (let j = 0; j < agents.count; j++) {
      const born = agents.bornAt[j] ?? 0;
      this.#outKeen[j] = this.keenness(born, bioNow, false);
      this.#nurseKeen[j] = this.keenness(born, bioNow, true);
    }
    this.#keenAt = bioNow;
    this.#keenFor = agents;
    this.#keenCount = agents.count;
  }
}
