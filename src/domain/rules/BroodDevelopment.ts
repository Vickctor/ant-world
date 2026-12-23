import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { type Brood, STAGE_LARVA, STAGE_PUPA } from '../colony/Brood';
import type { Hatchery } from '../colony/Hatchery';
import type { Resource } from '../colony/Stores';
import { SOLDIER_LARVA_APPETITE, SOLDIER_SLOWNESS } from '../colony/soldierLarva';
import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import type { SunChamber } from '../nest/SunChamber';
import { UNSKILLED } from '../projects/antSkills';
import { atLevel } from '../projects/Upgrade';
import { broodGrowthFactor } from '../projects/upgradeEffects';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { chamberTemperature } from './chamberTemperature';
import type { Rule, RuleContext } from './Rule';
import type { SoldierRearing } from './SoldierRearing';

/** The larvae eat these; eggs and pupae nothing. */
const LARVA_FOOD: readonly Resource[] = ['protein', 'sugar'];

/** How the larvae fared in the last run (the debug panel shows it). */
export interface DevelopmentReport {
  /** The queen's chamber's warmth, relative to the species' reference temperature. */
  warmth: number;
  /** The share of their food the larvae got, 0 … 1. */
  fed: number;
}

/**
 * The young grow (M2-01, ADR-0031): every cohort goes through its stage in the species' days
 * at the reference temperature, faster or slower with its chamber's warmth: the soil's at the
 * chamber's depth (M4-02), and the sun chamber warmer (M3-02b); below the species' lowest
 * temperature it waits. The larvae
 * eat protein and sugar from the stores, brought by the nurses (M2-02, ADR-0032): as much of
 * their food as the nurses keep up with (`Brood.care`), and they grow only as far as they got
 * it. A larva needs the same food on its way whatever the warmth: a cold one eats as much
 * slower as it grows. A pupa at the end of its stage hatches into a
 * worker with a name (`Hatchery`); without room it waits.
 *
 * Halfway through its growth a larva is settled to be a worker or a soldier (M8-01b, ADR-0110,
 * `SoldierRearing`): the soldiers go on as a cohort of their own, slower and eating more.
 *
 * Linear in time within a run, with the food clamped at an empty store like `Metabolism`, so
 * many short steps give what one long one does; a cohort that finishes a stage mid-step goes
 * on into the next with the time left over.
 */
export class BroodDevelopment implements Rule {
  readonly id = 'brood';
  readonly report: DevelopmentReport = { warmth: 1, fed: 1 };
  readonly #hatchery: Hatchery;
  readonly #sun: SunChamber | null;
  /** From this moisture on a chamber is waterlogged, and its young do not grow (MS-07). */
  readonly #soakedFrom: number;
  /** Raising soldiers (M8-01b); null: every larva becomes a worker. */
  readonly #soldiers: SoldierRearing | null;
  #zoneMoisture: Float64Array | null = null;
  /** The run's context, for the chambers' warmth. */
  #context: RuleContext | null = null;
  #growth = 1;
  /** The nurses' skills (M5-04b). */
  #skills = UNSKILLED;

  constructor(
    hatchery: Hatchery,
    sun: SunChamber | null = null,
    soakedFrom = Number.POSITIVE_INFINITY,
    soldiers: SoldierRearing | null = null,
  ) {
    this.#hatchery = hatchery;
    this.#sun = sun;
    this.#soakedFrom = soakedFrom;
    this.#soldiers = soldiers;
  }

  apply(context: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const { colony, climate } = context;
    const { brood } = colony;
    const days = dtBio / MS_PER_DAY;
    this.#context = context;
    this.#zoneMoisture = climate?.zoneMoisture ?? null;
    // Carried where it is warmest, the young grow faster (M5-04, brood carrying).
    this.#growth = broodGrowthFactor(colony.projects);
    this.#skills = colony.projects.skills;
    const warmth = this.#warmthOf(colony.queen?.chamber ?? 0);
    this.report.warmth = warmth;
    this.report.fed = 1;
    if (brood.size === 0) return;
    const fed = this.#feed(context, days, warmth);
    this.report.fed = fed;
    for (let k = 0; k < brood.size; ) {
      k += this.#grow(context, k, days, this.#warmthOf(brood.zoneAt(k)) * this.#growth, fed);
    }
  }

  /**
   * The warmth of chamber `zone`: the soil's at its depth (M4-02), the sun chamber warmer
   * (M3-02b); none in a waterlogged one (MS-07).
   */
  #warmthOf(zone: number): number {
    if ((this.#zoneMoisture?.[zone] ?? 0) >= this.#soakedFrom) return 0;
    const context = this.#context;
    if (!context) return 1;
    const { climate, species } = context;
    const sun = this.#sun;
    const warmer = sun && climate ? sun.warmerC(zone, climate.weather) : 0;
    return species.thermalRate(chamberTemperature(climate, zone, species) + warmer);
  }

  /**
   * The larvae eat: what they would at full food in this step, their growth as larvae counted
   * in days at the reference temperature (a cold larva grows and eats slower), including the
   * eggs that hatch into larvae within the step. Returns the share they got, 0 … 1.
   */
  #feed(context: RuleContext, days: number, warmth: number): number {
    const { colony, species, difficulty } = context;
    const { brood, stores } = colony;
    let larvaDays = 0;
    for (let k = 0; k < brood.size; k++) {
      larvaDays +=
        brood.countAt(k) *
        larvaMeals(
          species,
          brood,
          k,
          days,
          this.#warmthOf(brood.zoneAt(k)) * this.#growth,
          this.#skills.eggs,
        );
    }
    let fed = 1;
    if (!(larvaDays > 0)) return fed;
    const care = brood.care;
    // Well-fed larvae (M2-08): extra protein on top of their ration, once that upgrade is made.
    const feast = colony.projects.level('larvaFeast');
    const extra = atLevel(UPGRADE_BALANCE.upgrades.larvaFeast.proteinExtra, feast, 0);
    let rich = 0;
    for (const resource of LARVA_FOOD) {
      const more = resource === 'protein' ? 1 + extra : 1;
      const need =
        larvaDays *
        species.larvaNeed(resource) *
        difficulty.consumptionScale *
        this.#skills.larvaFood;
      if (!(need > 0)) continue;
      // The nurses bring what they can; the stores give what they have.
      const brought = care > 0 ? stores.withdraw(resource, mg(need * more * care)) : 0;
      fed = Math.min(fed, brought / need);
      if (extra > 0 && resource === 'protein')
        rich = Math.max(0, Math.min(1, (brought / need - 1) / extra));
    }
    // The workers they grow into are as big as they were fed over a larva's days.
    const settle = UPGRADE_BALANCE.upgrades.larvaFeast.settlePerStage;
    colony.projects.feed(
      rich,
      1 - Math.exp((-days * warmth * settle) / species.stageDays(STAGE_LARVA)),
    );
    return Math.min(1, fed);
  }

  /**
   * Cohort `k` grows for `days`, through as many stages as the time allows; a pupa at its end
   * hatches. Returns how many cohorts it leaves in its place: 0 when all of it hatched, 2 when
   * some of its larvae grow into soldiers from now on.
   */
  #grow(context: RuleContext, k: number, days: number, warmth: number, fed: number): number {
    const { species } = context;
    const { brood } = context.colony;
    if (brood.stageAt(k) === STAGE_PUPA && brood.progressAt(k) >= 1) return this.#hatch(context, k);
    // Days of growth still to spend in this run.
    let left = days;
    while (left > 0) {
      const rate = growthRate(species, brood, k, warmth, fed) * this.#haste(brood.stageAt(k));
      if (!(rate > 0)) return 1;
      const progress = brood.progressAt(k);
      const settles = this.#settles(context, k);
      const toFinish = ((settles ? SOLDIER_BALANCE.decideAt : 1) - progress) / rate;
      if (toFinish > left) {
        brood.setProgress(k, progress + rate * left);
        return 1;
      }
      left -= toFinish;
      if (settles) return this.#settle(context, k, left, warmth, fed);
      if (brood.stageAt(k) === STAGE_PUPA) {
        brood.setProgress(k, 1);
        return this.#hatch(context, k);
      }
      brood.promote(k, 0);
    }
    return 1;
  }

  /** How many times faster the nurses' care makes `stage` go: licked eggs, helped pupae (M5-04b). */
  #haste(stage: number): number {
    if (stage === STAGE_LARVA) return 1;
    return stage === STAGE_PUPA ? this.#skills.pupae : this.#skills.eggs;
  }

  /** Whether cohort `k` are larvae still to be settled as workers or soldiers (M8-01b). */
  #settles({ colony }: RuleContext, k: number): boolean {
    const { brood } = colony;
    if (brood.stageAt(k) !== STAGE_LARVA || brood.soldierAt(k)) return false;
    if (brood.progressAt(k) >= SOLDIER_BALANCE.decideAt) return false;
    return this.#soldiers?.wanted(colony) ?? false;
  }

  /** Cohort `k` is halfway: some of it become soldiers, and all grow on for the `left` days. */
  #settle(context: RuleContext, k: number, left: number, warmth: number, fed: number): number {
    const { colony } = context;
    const { brood } = colony;
    brood.setProgress(k, SOLDIER_BALANCE.decideAt);
    const soldiers = this.#soldiers?.settle(colony, brood.countAt(k)) ?? 0;
    const cohorts = soldiers > 0 ? brood.raiseSoldiers(k, soldiers) : 1;
    const first = this.#grow(context, k, left, warmth, fed);
    return cohorts === 1 ? first : first + this.#grow(context, k + first, left, warmth, fed);
  }

  /** The pupae of cohort `k` hatch, as many as there is room for; returns the cohorts left. */
  #hatch({ colony, bioMs, events }: RuleContext, k: number): number {
    const { brood } = colony;
    const count = brood.countAt(k);
    const hatched = this.#hatchery.hatch(colony, count, bioMs, events, brood.soldierAt(k));
    brood.take(k, hatched);
    return hatched === count ? 0 : 1;
  }
}

/** The share of its stage cohort `k` gets through in a day; a soldier's larva is slower (M8-01b). */
function growthRate(
  species: SpeciesProfile,
  brood: Brood,
  k: number,
  warmth: number,
  fed: number,
): number {
  const stage = brood.stageAt(k);
  if (stage !== STAGE_LARVA) return warmth / species.stageDays(stage);
  const slow = brood.soldierAt(k) ? SOLDIER_SLOWNESS : 1;
  return (warmth * fed) / (species.stageDays(stage) * slow);
}

/**
 * What cohort `k` eats as larvae in `days` at full food, each of them: in a worker larva's days at
 * the reference temperature. A soldier's larva eats more, and longer (M8-01b). `eggs`: how many
 * times faster the eggs become larvae (M5-04b).
 */
function larvaMeals(
  species: SpeciesProfile,
  brood: Brood,
  k: number,
  days: number,
  warmth: number,
  eggs: number,
): number {
  const soldier = brood.soldierAt(k);
  let left = days;
  let p = brood.progressAt(k);
  for (let s = brood.stageAt(k); s < STAGE_PUPA && left > 0; s++) {
    const slow = soldier && s === STAGE_LARVA ? SOLDIER_SLOWNESS : 1;
    const toFinish =
      ((1 - p) * species.stageDays(s) * slow) / (warmth * (s === STAGE_LARVA ? 1 : eggs));
    const spent = Math.min(left, toFinish);
    if (s === STAGE_LARVA) return spent * warmth * (soldier ? SOLDIER_LARVA_APPETITE : 1);
    left -= spent;
    p = 0;
  }
  return 0;
}
