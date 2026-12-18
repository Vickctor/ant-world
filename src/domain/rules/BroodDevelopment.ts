import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { STAGE_LARVA, STAGE_PUPA } from '../colony/Brood';
import type { Hatchery } from '../colony/Hatchery';
import type { Resource } from '../colony/Stores';
import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import type { SunChamber } from '../nest/SunChamber';
import { atLevel } from '../projects/Upgrade';
import { broodGrowthFactor } from '../projects/upgradeEffects';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { chamberTemperature } from './chamberTemperature';
import type { Rule, RuleContext } from './Rule';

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
  #zoneMoisture: Float64Array | null = null;
  /** The run's context, for the chambers' warmth. */
  #context: RuleContext | null = null;
  #growth = 1;

  constructor(
    hatchery: Hatchery,
    sun: SunChamber | null = null,
    soakedFrom = Number.POSITIVE_INFINITY,
  ) {
    this.#hatchery = hatchery;
    this.#sun = sun;
    this.#soakedFrom = soakedFrom;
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
    const warmth = this.#warmthOf(colony.queen?.chamber ?? 0);
    this.report.warmth = warmth;
    this.report.fed = 1;
    if (brood.size === 0) return;
    const fed = this.#feed(context, days, warmth);
    this.report.fed = fed;
    for (let k = 0; k < brood.size; ) {
      if (!this.#grow(context, k, days, this.#warmthOf(brood.zoneAt(k)) * this.#growth, fed)) k++;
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
        larvaGrowth(
          species,
          brood.stageAt(k),
          brood.progressAt(k),
          days,
          this.#warmthOf(brood.zoneAt(k)) * this.#growth,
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
      const need = larvaDays * species.larvaNeed(resource) * difficulty.consumptionScale;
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
   * hatches. Returns true when the whole cohort hatched (cohort `k` is the next one then).
   */
  #grow(context: RuleContext, k: number, days: number, warmth: number, fed: number): boolean {
    const { colony, species } = context;
    const { brood } = colony;
    let stage = brood.stageAt(k);
    let progress = brood.progressAt(k);
    // Days of growth still to spend in this run.
    let left = days;
    while (left > 0) {
      const rate = (warmth * (stage === STAGE_LARVA ? fed : 1)) / species.stageDays(stage);
      if (!(rate > 0)) break;
      const toFinish = (1 - progress) / rate;
      if (toFinish > left) {
        progress += rate * left;
        left = 0;
      } else if (stage < STAGE_PUPA) {
        left -= toFinish;
        stage++;
        progress = 0;
        brood.promote(k, 0);
      } else {
        progress = 1;
        left = 0;
      }
    }
    brood.setProgress(k, progress);
    if (stage !== STAGE_PUPA || progress < 1) return false;
    const count = brood.countAt(k);
    const hatched = this.#hatchery.hatch(colony, count, context.bioMs, context.events);
    brood.take(k, hatched);
    return hatched === count;
  }
}

/**
 * How much one young ant of `stage`, `progress` through it, grows as a larva in `days` at
 * full food: days at the reference temperature.
 */
function larvaGrowth(
  species: SpeciesProfile,
  stage: number,
  progress: number,
  days: number,
  warmth: number,
): number {
  let left = days;
  let p = progress;
  for (let s = stage; s < STAGE_PUPA && left > 0; s++) {
    const stageDays = species.stageDays(s);
    const toFinish = ((1 - p) * stageDays) / warmth;
    const spent = Math.min(left, toFinish);
    if (s === STAGE_LARVA) return spent * warmth;
    left -= spent;
    p = 0;
  }
  return 0;
}
