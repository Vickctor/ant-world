import { CASTES, type Caste } from '../colony/Ant';
import { RESOURCES, type Resource, type ResourceAmounts } from '../colony/Stores';
import { WORK_KINDS, type WorkKind } from '../labor/WorkKind';

/** A logistic curve over age: half keen at `midDays`, rising over about `widthDays`. */
export interface AgeCurve {
  readonly midDays: number;
  readonly widthDays: number;
}

/** Anything that can count its ants by caste (the population). */
export interface CasteCounts {
  countBy(caste: Caste): number;
}

/** A species' biology as numbers (content/species); the profile checks and serves them. */
export interface SpeciesData {
  readonly id: string;
  /**
   * Food one ant uses per biological day, in mg, by caste: sugar for energy, protein for
   * the queen's eggs (and, from M2-01, the larvae's growth).
   */
  readonly dailyFoodMg: Readonly<Record<Caste, ResourceAmounts>>;
  /** How keen a worker is on each kind of work by its age (docs/ARCHITECTURE.md "NPC-hangyák"). */
  readonly workAffinity: Readonly<Record<WorkKind, AgeCurve>>;
}

/**
 * What a species is like (docs/ARCHITECTURE.md "Stratégiák"): how much its ants eat, and
 * which work they take up at which age (M1-06); development, laying and lifespan join with
 * the rules that use them (M2-01, M2-03). A new species is a new data file, not a new branch
 * in the rules.
 */
export class SpeciesProfile {
  readonly id: string;
  readonly #daily: Float64Array;
  readonly #affinity: Float64Array;

  constructor(data: SpeciesData) {
    this.id = data.id;
    this.#daily = new Float64Array(CASTES.length * RESOURCES.length);
    for (const caste of CASTES) {
      for (const resource of RESOURCES) {
        const amount = data.dailyFoodMg[caste][resource];
        if (!Number.isFinite(amount) || amount < 0) {
          throw new RangeError(`${data.id}: bad daily ${resource} for a ${caste}: ${amount}`);
        }
        this.#daily[this.#slot(caste, resource)] = amount;
      }
    }
    this.#affinity = new Float64Array(WORK_KINDS.length * 2);
    WORK_KINDS.forEach((kind, k) => {
      const { midDays, widthDays } = data.workAffinity[kind];
      if (!Number.isFinite(midDays) || !(widthDays > 0)) {
        throw new RangeError(`${data.id}: bad ${kind} affinity curve`);
      }
      this.#affinity[k * 2] = midDays;
      this.#affinity[k * 2 + 1] = widthDays;
    });
  }

  /**
   * How keen a worker of `ageDays` is on `kind` of work, 0..1 (`taskAffinity` of
   * docs/ARCHITECTURE.md): the age curve of the division of labour. Other castes do not work.
   */
  workAffinity(kind: WorkKind, ageDays: number, caste: Caste): number {
    if (caste !== 'worker') return 0;
    const k = WORK_KINDS.indexOf(kind);
    const mid = this.#affinity[k * 2] ?? 0;
    const width = this.#affinity[k * 2 + 1] ?? 1;
    return 1 / (1 + Math.exp(-(ageDays - mid) / width));
  }

  /** mg of `resource` a whole population uses per biological day. */
  colonyNeed(population: CasteCounts, resource: Resource): number {
    let perDay = 0;
    for (const caste of CASTES)
      perDay += population.countBy(caste) * this.dailyNeed(caste, resource);
    return perDay;
  }

  /** mg of `resource` one ant of `caste` uses per biological day. */
  dailyNeed(caste: Caste, resource: Resource): number {
    return this.#daily[this.#slot(caste, resource)] ?? 0;
  }

  #slot(caste: Caste, resource: Resource): number {
    return CASTES.indexOf(caste) * RESOURCES.length + RESOURCES.indexOf(resource);
  }
}
