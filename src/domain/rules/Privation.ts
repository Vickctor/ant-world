import type { Caste } from '../colony/Ant';
import { STAGE_EGG, STAGE_LARVA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import type { DeathCause } from '../colony/Corpses';
import { LACK_HUNGER, LACK_PROTEIN, LACK_THIRST } from '../colony/Hardship';
import type { QueenTrouble } from '../colony/Queen';
import { loseQueen, queenCanBeLost, type SuccessionBalance } from '../colony/succession';
import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import { famineSpared } from '../projects/upgradeEffects';
import { hungerPatience, queenHealing, queenHolds } from './queenCare';
import type { Rule, RuleContext } from './Rule';

/** How long the colony bears a lack, and how fast its workers then die of it. */
export interface LackBalance {
  readonly graceBioDays: number;
  /** Share of the workers that die a biological day past the patience. */
  readonly deathShareADay: number;
  /** A day without the lack heals this many days of it. */
  readonly recovery: number;
}

/** Hunger, thirst and what they do (content/balance/mortality.ts). */
export interface PrivationBalance {
  readonly hunger: LackBalance;
  readonly thirst: LackBalance;
  readonly maxGraces: number;
  readonly slowdown: number;
  readonly broodMeal: {
    readonly afterBioDays: number;
    readonly recovery: number;
    readonly shareADay: number;
    readonly minADay: number;
    readonly eggMg: { readonly sugar: number; readonly protein: number };
    readonly larvaMg: { readonly sugar: number; readonly protein: number };
  };
  readonly queen: {
    readonly weakenBioDays: number;
    readonly recoverBioDays: number;
    readonly floodBioDays: number;
  };
  readonly succession: SuccessionBalance;
  readonly corpses: { readonly massMg: Readonly<Record<Caste, number>> };
}

/**
 * Hunger and thirst (M2-03, ADR-0035), in the order of real ants: the colony bears an empty
 * store for a while (its ants slow down, the queen lays less by her meters); the workers eat
 * the eggs and the smallest larvae, which gives some food back; past its patience the oldest
 * workers die, a share of them a day; the queen is fed last, weakens slowly, and dies only
 * where the difficulty lets her. Where nobody dies (kid mode) only the clocks run. How much
 * the ants slow down is `PrivationPace`'s to say.
 *
 * The eating and drinking rules run first and note the unmet share of the step's need. The
 * clocks are linear in time and the deaths and meals an expected value with the fraction
 * carried over, so many short steps give what one long one does; nothing is drawn at random.
 */
export class Privation implements Rule {
  readonly id = 'privation';
  readonly #balance: PrivationBalance;

  /** A chamber at least this moist is waterlogged. */
  readonly #soakedFrom: number;

  constructor(balance: PrivationBalance, soakedFrom = 2) {
    this.#balance = balance;
    this.#soakedFrom = soakedFrom;
  }

  apply(context: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const days = dtBio / MS_PER_DAY;
    const { colony, difficulty } = context;
    const { hunger, thirst, broodMeal } = this.#balance;
    const scale = difficulty.graceScale;
    // The young are eaten after a shorter wait than the dying starts: read before the clock moves.
    const mealHunger = past(colony, LACK_HUNGER, days, broodMeal.afterBioDays);
    const patience = hunger.graceBioDays * scale * hungerPatience(colony);
    const hungry = this.#clock(colony, LACK_HUNGER, days, patience, hunger);
    const thirsty = this.#clock(colony, LACK_THIRST, days, thirst.graceBioDays * scale, thirst);
    const mealProtein = this.#clock(colony, LACK_PROTEIN, days, broodMeal.afterBioDays, broodMeal);
    if (difficulty.privationKills) {
      this.#eatBrood(context, Math.max(mealHunger, mealProtein));
      this.#die(context, LACK_HUNGER, 'hunger', hungry, hunger);
      this.#die(context, LACK_THIRST, 'thirst', thirsty, thirst);
    }
    this.#queen(context, days, hungry, thirsty);
  }

  /**
   * Moves the clock of lack `kind` on by `days`: it grows with the unmet share, and heals when
   * all was met. Returns the days of lack lived past the patience (`grace`) in this step.
   */
  #clock(
    colony: Colony,
    kind: number,
    days: number,
    grace: number,
    balance: { readonly recovery: number },
  ): number {
    const h = colony.hardship;
    const short = h.short[kind] ?? 0;
    const before = h.days[kind] ?? 0;
    if (!(short > 0)) {
      h.days[kind] = Math.max(0, before - days * balance.recovery);
      return 0;
    }
    const over = past(colony, kind, days, grace);
    h.days[kind] = Math.min(before + days * short, grace * this.#balance.maxGraces);
    return over;
  }

  /**
   * The hungry workers eat the young: after a while without sugar or protein, a share of the
   * eggs and larvae a day while a food store is empty. Eggs first, then the smallest larvae.
   * `time` is the days of lack this step lived past that wait (as the dying counts its own).
   */
  #eatBrood(context: RuleContext, time: number): void {
    const { colony } = context;
    const { brood, hardship } = colony;
    const meal = this.#balance.broodMeal;
    const young = brood.count(STAGE_EGG) + brood.count(STAGE_LARVA);
    if (!(time > 0) || young === 0) {
      hardship.broodMeals = 0;
      return;
    }
    const eaten = Math.max(meal.minADay * time, young * (1 - Math.exp(-meal.shareADay * time)));
    // Trophic eggs feed the larvae instead (M5-04).
    const expected = eaten * (1 - famineSpared(colony.projects));
    const credit = hardship.broodMeals + expected;
    let left = Math.min(Math.floor(credit), young);
    hardship.broodMeals = left === young ? 0 : credit - left;
    while (left > 0) {
      const k = nextMeal(colony);
      if (k < 0) break;
      const n = Math.min(left, brood.countAt(k));
      const share = brood.stageAt(k) === STAGE_EGG ? 0 : brood.progressAt(k);
      const sugar = Math.max(meal.eggMg.sugar, meal.larvaMg.sugar * share);
      const protein = Math.max(meal.eggMg.protein, meal.larvaMg.protein * share);
      brood.take(k, n);
      colony.stores.deposit('sugar', mg(sugar * n));
      colony.stores.deposit('protein', mg(protein * n));
      left -= n;
    }
  }

  /**
   * Workers die of lack `kind`: of those alive, the share that `over` days past the patience
   * takes, the oldest first; the workers the difficulty spares hold on.
   */
  #die(
    context: RuleContext,
    kind: number,
    cause: DeathCause,
    over: number,
    balance: LackBalance,
  ): void {
    if (!(over > 0)) return;
    const { colony, difficulty } = context;
    const { population, hardship } = colony;
    const rate = balance.deathShareADay * difficulty.deathRateScale;
    const workers = population.countBy('worker');
    let credit = (hardship.deaths[kind] ?? 0) + workers * (1 - Math.exp(-rate * over));
    while (credit >= 1) {
      const victim = population.oldest('worker');
      if (!victim || difficulty.spares(population.countBy('worker'), colony.heldWorkers)) {
        credit = 0;
        break;
      }
      colony.lose(
        victim,
        cause,
        context.bioMs,
        this.#balance.corpses.massMg.worker,
        context.events,
      );
      credit -= 1;
    }
    hardship.deaths[kind] = credit;
  }

  /**
   * The queen: past the colony's patience she weakens, and in a waterlogged chamber too
   * (M10-08); otherwise, with food and water back, she recovers. At the end of her strength she
   * dies where the difficulty lets her.
   */
  #queen(context: RuleContext, days: number, hungry: number, thirsty: number): void {
    const { colony, difficulty } = context;
    const queen = colony.queen;
    if (!queen || !difficulty.queenWeakens) return;
    const { weakenBioDays, recoverBioDays, floodBioDays } = this.#balance.queen;
    const soaked = this.#soaked(context, queen.chamber);
    const over = Math.max(hungry, thirsty);
    const cause: DeathCause & QueenTrouble = soaked
      ? 'flood'
      : thirsty > hungry
        ? 'thirst'
        : 'hunger';
    queen.trouble = soaked || over > 0 ? cause : null;
    const { short } = colony.hardship;
    if (soaked) queen.strain(-days / floodBioDays);
    else if (over > 0) queen.strain(-over / (weakenBioDays * queenHolds(colony)));
    else if (!((short[LACK_HUNGER] ?? 0) > 0 || (short[LACK_THIRST] ?? 0) > 0)) {
      queen.strain((days * queenHealing(colony)) / recoverBioDays);
    }
    if (queen.condition > 0 || !queenCanBeLost(colony, difficulty, this.#balance.succession)) {
      return;
    }
    const death = { cause, bioMs: context.bioMs, massMg: this.#balance.corpses.massMg.queen };
    loseQueen(colony, difficulty.queenSucceeds, this.#balance.succession, death, context.events);
  }

  #soaked({ climate }: RuleContext, chamber: number): boolean {
    return (climate?.zoneMoisture[chamber] ?? 0) >= this.#soakedFrom;
  }
}

/**
 * The days of lack `kind` that a step of `days` lives past `threshold`, read before the clock
 * moves: a step that crosses the threshold counts only its part beyond it, so the step's size
 * does not matter.
 */
function past(colony: Colony, kind: number, days: number, threshold: number): number {
  const short = colony.hardship.short[kind] ?? 0;
  if (!(short > 0)) return 0;
  const before = colony.hardship.days[kind] ?? 0;
  return Math.max(0, before + days * short - Math.max(before, threshold));
}

/** The cohort the hungry workers eat from next: an egg cohort, else the smallest larvae; −1: none. */
function nextMeal(colony: Colony): number {
  const { brood } = colony;
  let larvae = -1;
  for (let k = 0; k < brood.size; k++) {
    const stage = brood.stageAt(k);
    if (stage === STAGE_EGG) return k;
    if (stage !== STAGE_LARVA) continue;
    if (larvae < 0 || brood.progressAt(k) < brood.progressAt(larvae)) larvae = k;
  }
  return larvae;
}
