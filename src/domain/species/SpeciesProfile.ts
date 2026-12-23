import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import { type ThermalCurve, thermalRate } from '../climate/ThermalResponse';
import { CASTES, type Caste } from '../colony/Ant';
import { BROOD_STAGES, type BroodStage, STAGE_LARVA } from '../colony/Brood';
import { RESOURCES, type Resource, type ResourceAmounts } from '../colony/Stores';
import { SOLDIER_LARVA_APPETITE } from '../colony/soldierLarva';
import { AGE_WORKS, type AgeWork } from '../labor/WorkKind';

/**
 * A logistic curve over age: half keen at `midDays`, changing over about `widthDays`. A
 * positive width rises with age (the outside works), a negative one falls (nursing, M2-02).
 */
export interface AgeCurve {
  readonly midDays: number;
  readonly widthDays: number;
}

/** Anything that can count its ants by caste (the population). */
export interface CasteCounts {
  countBy(caste: Caste): number;
  /** How many of the workers are soldiers, who eat more (M8-01b). */
  readonly soldiers?: number;
}

/** Anything that can count its young by stage (the brood: STAGE_* indices). */
export interface StageCounts {
  count(stage: number): number;
  /** How many of the larvae grow into soldiers, and eat more (M8-01b). */
  readonly soldierLarvae?: number;
}

/**
 * How a queen's laying grows with her colony (M2-01): a slow constant rate, rising towards a
 * ceiling as the workers grow, half way at `halfWorkers`; then her age: still coming into lay
 * until `primeDays`, laying less from `declineFromDays` to `floor` of it at `declineToDays`.
 */
export interface LayingData {
  readonly minPerDay: number;
  readonly maxPerDay: number;
  readonly halfWorkers: number;
  readonly primeDays: number;
  /** Share of her full laying on her first day. */
  readonly youngShare: number;
  readonly declineFromDays: number;
  readonly declineToDays: number;
  readonly floor: number;
}

/** The young's biology (M2-01, ADR-0031). */
export interface BroodData {
  /** Biological days a stage takes at the reference temperature, the larvae well fed. */
  readonly stageDays: Readonly<Record<BroodStage, number>>;
  /** What one larva eats per biological day (mg); eggs and pupae eat nothing. */
  readonly larvaDailyMg: ResourceAmounts;
  readonly thermal: ThermalCurve;
  readonly laying: LayingData;
}

/** A caste's lifespan as a Weibull curve: 63% are dead by `scaleDays`; a higher `shape` is narrower. */
export interface LifespanCurve {
  readonly scaleDays: number;
  readonly shape: number;
}

/** How long the species' ants live (M2-03, ADR-0035), over their worn age. */
export interface LifespanData {
  readonly worker: LifespanCurve;
  readonly queen: LifespanCurve;
  /** Days of wear a day spent outside the nest adds to an ant's age. */
  readonly outsideWear: number;
}

/** A species' biology as numbers (content/species); the profile checks and serves them. */
export interface SpeciesData {
  readonly id: string;
  /**
   * Food one ant uses per biological day, in mg, by caste: sugar for energy, protein for
   * the queen's eggs (and, from M2-01, the larvae's growth).
   */
  readonly dailyFoodMg: Readonly<Record<Caste, ResourceAmounts>>;
  /** The share of a worker's daily food a worker of the resting reserve eats, 0 … 1 (M2-07g). */
  readonly restingAppetite: number;
  /**
   * How keen a worker is on each kind of work by its age (docs/ARCHITECTURE.md "NPC-hangyák"):
   * the outside works and nursing (M2-02).
   */
  readonly workAffinity: Readonly<Record<AgeWork, AgeCurve>>;
  readonly brood: BroodData;
  readonly lifespan: LifespanData;
}

/**
 * What a species is like (docs/ARCHITECTURE.md "Stratégiák"): how much its ants eat, and
 * which work they take up at which age (M1-06); development, laying and lifespan join with
 * the rules that use them (M2-01, M2-03). A new species is a new data file, not a new branch
 * in the rules.
 */
export class SpeciesProfile {
  readonly id: string;
  /** How the queen lays (M2-01). */
  readonly laying: LayingData;
  readonly thermal: ThermalCurve;
  /** Days of wear a day outside the nest adds to an ant's age (M2-03). */
  readonly outsideWear: number;
  /** The share of a worker's food a resting reserve worker eats (M2-07g, ADR-0048). */
  readonly restingAppetite: number;
  readonly #lifespan: LifespanData;
  readonly #daily: Float64Array;
  readonly #affinity: Float64Array;
  readonly #stageDays: Float64Array;
  readonly #larvaDaily: Float64Array;

  constructor(data: SpeciesData) {
    this.id = data.id;
    const { brood } = data;
    this.#stageDays = Float64Array.from(BROOD_STAGES, (stage) => {
      const days = brood.stageDays[stage];
      if (!(days > 0)) throw new RangeError(`${data.id}: bad ${stage} duration ${days}`);
      return days;
    });
    this.#larvaDaily = Float64Array.from(RESOURCES, (resource) => {
      const amount = brood.larvaDailyMg[resource];
      if (!(amount >= 0)) throw new RangeError(`${data.id}: bad larva ${resource}: ${amount}`);
      return amount;
    });
    const { minC, referenceC, optimumC, maxC } = brood.thermal;
    if (!(minC < referenceC && referenceC <= optimumC && optimumC < maxC)) {
      throw new RangeError(`${data.id}: bad thermal curve`);
    }
    const lay = brood.laying;
    if (
      !(lay.minPerDay >= 0 && lay.maxPerDay >= lay.minPerDay && lay.halfWorkers > 0) ||
      !(lay.primeDays > 0 && lay.youngShare >= 0 && lay.youngShare <= 1) ||
      !(lay.declineToDays > lay.declineFromDays && lay.floor >= 0 && lay.floor <= 1)
    ) {
      throw new RangeError(`${data.id}: bad laying data`);
    }
    this.laying = lay;
    this.thermal = brood.thermal;
    this.#lifespan = checkedLifespan(data);
    this.outsideWear = data.lifespan.outsideWear;
    this.restingAppetite = checkedShare(data.id, 'resting appetite', data.restingAppetite);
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
    this.#affinity = new Float64Array(AGE_WORKS.length * 2);
    AGE_WORKS.forEach((kind, k) => {
      const { midDays, widthDays } = data.workAffinity[kind];
      if (!Number.isFinite(midDays) || !Number.isFinite(widthDays) || widthDays === 0) {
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
  workAffinity(kind: AgeWork, ageDays: number, caste: Caste): number {
    if (caste !== 'worker') return 0;
    const k = AGE_WORKS.indexOf(kind);
    const mid = this.#affinity[k * 2] ?? 0;
    const width = this.#affinity[k * 2 + 1] ?? 1;
    return 1 / (1 + Math.exp(-(ageDays - mid) / width));
  }

  /**
   * mg of `resource` a whole population uses per biological day; `resting` of its workers
   * rest as the reserve and eat only `restingAppetite` of a worker's share (M2-07g).
   */
  colonyNeed(population: CasteCounts, resource: Resource, resting = 0): number {
    let perDay = 0;
    for (const caste of CASTES)
      perDay += population.countBy(caste) * this.dailyNeed(caste, resource);
    const extra = (population.soldiers ?? 0) * (SOLDIER_BALANCE.appetite - 1);
    if (extra > 0) perDay += extra * this.dailyNeed('worker', resource);
    const idle = Math.min(Math.max(0, resting), population.countBy('worker'));
    return perDay - idle * this.dailyNeed('worker', resource) * (1 - this.restingAppetite);
  }

  /**
   * mg of `resource` the colony uses per biological day, the larvae with the ants (M2-01): what
   * the meters measure the stores against.
   */
  dailyUse(
    population: CasteCounts,
    brood: StageCounts | null,
    resource: Resource,
    resting = 0,
  ): number {
    const larvae = brood ? brood.count(STAGE_LARVA) + this.#soldierMeals(brood) : 0;
    return this.colonyNeed(population, resource, resting) + larvae * this.larvaNeed(resource);
  }

  /** What the soldiers' larvae eat above the others, in worker larvae (M8-01b). */
  #soldierMeals(brood: StageCounts): number {
    return (brood.soldierLarvae ?? 0) * (SOLDIER_LARVA_APPETITE - 1);
  }

  /** mg of `resource` one larva eats per biological day. */
  larvaNeed(resource: Resource): number {
    return this.#larvaDaily[RESOURCES.indexOf(resource)] ?? 0;
  }

  /** Biological days `stage` (STAGE_* index) takes at the reference temperature, well fed. */
  stageDays(stage: number): number {
    return this.#stageDays[stage] ?? 1;
  }

  /** The development and laying rate at `tempC`, relative to the reference temperature. */
  thermalRate(tempC: number): number {
    return thermalRate(tempC, this.thermal);
  }

  /**
   * The worn age (days) at which an ant of `caste` dies of old age, from its `luck` (0 … 1,
   * its own draw): the Weibull curve's quantile.
   */
  lifespanDays(caste: Caste, luck: number): number {
    const { scaleDays, shape } = this.#lifespan[caste];
    const u = Math.min(Math.max(luck, 0), 1 - 1e-9);
    return scaleDays * (-Math.log(1 - u)) ** (1 / shape);
  }

  /** mg of `resource` one ant of `caste` uses per biological day. */
  dailyNeed(caste: Caste, resource: Resource): number {
    return this.#daily[this.#slot(caste, resource)] ?? 0;
  }

  #slot(caste: Caste, resource: Resource): number {
    return CASTES.indexOf(caste) * RESOURCES.length + RESOURCES.indexOf(resource);
  }
}

/** A species' lifespan data, or an error naming what is wrong with it. */
function checkedLifespan(data: SpeciesData): LifespanData {
  const life = data.lifespan;
  for (const caste of CASTES) {
    const { scaleDays, shape } = life[caste];
    if (!(scaleDays > 0 && shape > 0)) throw new RangeError(`${data.id}: bad ${caste} lifespan`);
  }
  if (!(life.outsideWear >= 0)) throw new RangeError(`${data.id}: bad outside wear`);
  return life;
}

/** `value` if it is a share, 0 … 1; otherwise the species' data is wrong. */
function checkedShare(id: string, what: string, value: number): number {
  if (!(value >= 0 && value <= 1)) throw new RangeError(`${id}: bad ${what} ${value}`);
  return value;
}
