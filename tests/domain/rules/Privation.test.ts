import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { QUEEN_BALANCE } from '@content/balance/queen';
import { MOISTURE_BALANCE, WATER_BALANCE } from '@content/balance/weather';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import type { Colony } from '@domain/colony/Colony';
import { UNPLACED } from '@domain/colony/Corpses';
import { LACK_HUNGER, LACK_PROTEIN, LACK_THIRST } from '@domain/colony/Hardship';
import { type BioMs, bioMs, MS_PER_DAY, MS_PER_SECOND, mg } from '@domain/core/units';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { Hydration } from '@domain/rules/Hydration';
import { Metabolism } from '@domain/rules/Metabolism';
import { Privation } from '@domain/rules/Privation';
import type { ClimateNow, Rule } from '@domain/rules/Rule';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import {
  bioDays,
  departures,
  emptied,
  lacking,
  oldestFirst,
  REAL_DAY,
} from '../../support/mortalityFixtures';
import {
  applyInSteps,
  POLICIES,
  ruleContext,
  SPECIES,
  type TestRuleContext,
} from '../../support/ruleFixtures';

const { hunger, thirst, broodMeal, maxGraces } = MORTALITY_BALANCE;
const QUEEN = MORTALITY_BALANCE.queen;
const MASS = MORTALITY_BALANCE.corpses.massMg;
const LAST = POLICIES.normal.lastWorkers;

type Short = Parameters<typeof lacking>[1];

function privation(): Privation {
  return new Privation(MORTALITY_BALANCE);
}

/**
 * A colony of `workers` and a queen with empty stores, in `mode`; `short` is what the eating
 * and drinking rules would note every step (hunger unless said otherwise).
 */
function starving(
  workers: number,
  mode: DifficultyId = 'normal',
  short: Short = { hunger: 1 },
): { colony: Colony; context: TestRuleContext } {
  const colony = emptied(testColony(1, 1, workers));
  lacking(colony, short);
  return { colony, context: ruleContext(colony, null, mode) };
}

/** Lets `days` biological days pass, in steps of six hours unless said otherwise. */
function pass(context: TestRuleContext, days: number, steps = Math.ceil(days * 4)): void {
  applyInSteps(privation(), context, bioDays(days), steps);
}

const workersOf = (colony: Colony) => colony.population.countBy('worker');
const days = (colony: Colony, lack: number) => colony.hardship.days[lack] ?? 0;
const condition = (colony: Colony) => colony.queen?.condition;

/** The share of `workers` a lack takes in `over` days past the patience, at `rate` a day. */
const taken = (workers: number, rate: number, over: number) =>
  workers * (1 - Math.exp(-rate * over));

describe('Privation: the clocks', () => {
  it('counts the days of each lack, in proportion to the unmet share', () => {
    const { colony, context } = starving(12, 'normal', { hunger: 1, thirst: 0.5, protein: 0.25 });
    pass(context, 2);
    expect(days(colony, LACK_HUNGER)).toBeCloseTo(2, 9);
    expect(days(colony, LACK_THIRST)).toBeCloseTo(1, 9);
    expect(days(colony, LACK_PROTEIN)).toBeCloseTo(0.5, 9);
  });

  it('stops each clock at the balance’s multiple of the patience', () => {
    const { colony, context } = starving(12, 'kid', { hunger: 1, thirst: 1, protein: 1 });
    pass(context, 50 * REAL_DAY);
    expect(days(colony, LACK_HUNGER)).toBe(hunger.graceBioDays * maxGraces);
    expect(days(colony, LACK_THIRST)).toBe(thirst.graceBioDays * maxGraces);
    expect(days(colony, LACK_PROTEIN)).toBe(broodMeal.afterBioDays * maxGraces);
  });

  it('heals a lack by the balance’s days for every day the need is met, down to nothing', () => {
    const { colony, context } = starving(12, 'kid', {});
    colony.hardship.days[LACK_HUNGER] = 10;
    colony.hardship.days[LACK_THIRST] = 10;
    colony.hardship.days[LACK_PROTEIN] = 4;
    pass(context, 1);
    expect(days(colony, LACK_HUNGER)).toBeCloseTo(10 - hunger.recovery, 9);
    expect(days(colony, LACK_THIRST)).toBeCloseTo(10 - thirst.recovery, 9);
    expect(days(colony, LACK_PROTEIN)).toBeCloseTo(4 - broodMeal.recovery, 9);
    pass(context, 10);
    expect([...colony.hardship.days]).toEqual([0, 0, 0]);
  });

  it('heals even the longest famine in bounded time', () => {
    const { colony, context } = starving(12, 'kid', { hunger: 1, thirst: 1 });
    pass(context, 100 * REAL_DAY);
    lacking(colony, {});
    pass(context, (hunger.graceBioDays * maxGraces) / hunger.recovery);
    expect(days(colony, LACK_HUNGER)).toBeCloseTo(0, 9);
    expect(days(colony, LACK_THIRST)).toBe(0);
  });

  it('does nothing without time', () => {
    const { colony, context } = starving(12, 'realistic', { hunger: 1, thirst: 1, protein: 1 });
    colony.hardship.days[LACK_HUNGER] = 3 * hunger.graceBioDays;
    colony.brood.add(STAGE_EGG, 10, 0, 0);
    privation().apply(context, bioMs(0));
    expect(days(colony, LACK_HUNGER)).toBe(3 * hunger.graceBioDays);
    expect([workersOf(colony), colony.brood.total, condition(colony)]).toEqual([12, 10, 1]);
    expect(context.told).toEqual([]);
  });
});

describe('Privation in normal mode: hunger and thirst', () => {
  it('kills nobody while the colony’s patience lasts', () => {
    for (const [short, grace] of [
      [{ hunger: 1 }, hunger.graceBioDays],
      [{ thirst: 1 }, thirst.graceBioDays],
    ] as const) {
      const { colony, context } = starving(100, 'normal', short);
      pass(context, grace);
      expect(workersOf(colony)).toBe(100);
      expect(context.told).toEqual([]);
      expect(colony.corpses.items).toEqual([]);
    }
  });

  it('then takes about a quarter of the workers in a real day of hunger', () => {
    const { colony, context } = starving(100);
    pass(context, hunger.graceBioDays + REAL_DAY);
    const dead = 100 - workersOf(colony);
    expect(Math.abs(dead - taken(100, hunger.deathShareADay, REAL_DAY))).toBeLessThan(1);
    // The balance's share is a rate: a little less than it dies in the first day.
    const share = hunger.deathShareADay * REAL_DAY;
    expect(dead / 100).toBeGreaterThan(share * 0.8);
    expect(dead / 100).toBeLessThanOrEqual(share);
    // And of those left, the same share the day after.
    pass(context, REAL_DAY);
    const deadLater = 100 - dead - workersOf(colony);
    expect(Math.abs(deadLater - taken(100 - dead, hunger.deathShareADay, REAL_DAY))).toBeLessThan(
      1.5,
    );
  });

  it('bears thirst for a shorter time, and dies of it faster', () => {
    expect(thirst.graceBioDays).toBeLessThan(hunger.graceBioDays);
    const thirsty = starving(100, 'normal', { thirst: 1 });
    pass(thirsty.context, thirst.graceBioDays + REAL_DAY);
    const dead = 100 - workersOf(thirsty.colony);
    expect(Math.abs(dead - taken(100, thirst.deathShareADay, REAL_DAY))).toBeLessThan(1);
    expect(new Set(departures(thirsty.context.told).map((event) => event.cause))).toEqual(
      new Set(['thirst']),
    );
    // Hunger alone has killed nobody by then.
    const hungry = starving(100);
    pass(hungry.context, thirst.graceBioDays + REAL_DAY);
    expect(100 - workersOf(hungry.colony)).toBeLessThan(dead);
  });

  it('kills by each lack on its own account when the colony has neither food nor water', () => {
    const both = starving(100, 'normal', { hunger: 1, thirst: 1 });
    const thirsty = starving(100, 'normal', { thirst: 1 });
    const time = hunger.graceBioDays + REAL_DAY;
    pass(both.context, time);
    pass(thirsty.context, time);
    expect(workersOf(both.colony)).toBeLessThan(workersOf(thirsty.colony));
    expect(new Set(departures(both.context.told).map((event) => event.cause))).toEqual(
      new Set(['hunger', 'thirst']),
    );
  });

  it('takes the oldest workers first', () => {
    const { colony, context } = starving(12);
    const byAge = oldestFirst(colony).map((ant) => ant.id);
    pass(context, hunger.graceBioDays + 3 * REAL_DAY);
    const dead = departures(context.told).map((event) => event.antId);
    expect(dead.length).toBeGreaterThanOrEqual(3);
    expect(dead).toEqual(byAge.slice(0, dead.length));
    expect(oldestFirst(colony).map((ant) => ant.id)).toEqual(byAge.slice(dead.length));
  });

  it('tells of every death, and leaves a body for the work to lay down', () => {
    const { colony, context } = starving(12);
    const known = oldestFirst(colony)[1];
    known?.meet();
    pass(context, hunger.graceBioDays + 2 * REAL_DAY);
    const dead = departures(context.told);
    expect(dead.length).toBeGreaterThanOrEqual(2);
    expect(context.told).toEqual(dead);
    for (const event of dead) {
      expect(event).toEqual({
        type: 'AntDeparted',
        antId: event.antId,
        caste: 'worker',
        cause: 'hunger',
        familiar: event.antId === known?.id,
        favourite: false,
      });
    }
    expect(colony.corpses.items.map((corpse) => corpse.id)).toEqual(dead.map((e) => e.antId));
    for (const corpse of colony.corpses.items) {
      expect(corpse).toMatchObject({ caste: 'worker', massMg: MASS.worker, region: UNPLACED });
      expect(corpse.diedAt).toBeGreaterThan(bioDays(hunger.graceBioDays));
      expect(corpse.diedAt).toBeLessThanOrEqual(context.bioMs);
    }
    // Only the one the player knew is remembered.
    expect(colony.departed.items.map((ant) => ant.id)).toEqual([known?.id]);
    expect(colony.departed.items[0]?.cause).toBe('hunger');
  });

  it('spares the last three workers in normal mode, however long the famine', () => {
    const { colony, context } = starving(12, 'normal', { hunger: 1, thirst: 1 });
    const youngest = oldestFirst(colony)
      .slice(-LAST)
      .map((ant) => ant.id);
    pass(context, 100 * REAL_DAY, 400);
    expect(workersOf(colony)).toBe(LAST);
    expect(oldestFirst(colony).map((ant) => ant.id)).toEqual(youngest);
    expect(departures(context.told)).toHaveLength(12 - LAST);
    expect(context.told.some((event) => event.type === 'ColonyEnded')).toBe(false);
    // No death is owed to the ones that hold on: the save takes only a fraction.
    expect(colony.hardship.deaths[LACK_HUNGER]).toBeLessThan(1);
    expect(colony.hardship.deaths[LACK_THIRST]).toBeLessThan(1);
  });

  it('spares a colony that starts the famine with no more than the last workers', () => {
    const { colony, context } = starving(LAST);
    pass(context, 20 * REAL_DAY);
    expect(workersOf(colony)).toBe(LAST);
    expect(context.told).toEqual([]);
  });

  it('keeps the fraction of a death for the next step', () => {
    const { colony, context } = starving(12);
    colony.hardship.days[LACK_HUNGER] = hunger.graceBioDays;
    /** The days past the patience that take `deaths` of the twelve. */
    const daysFor = (deaths: number) => -Math.log(1 - deaths / 12) / hunger.deathShareADay;
    privation().apply(context, bioDays(daysFor(0.5)));
    expect(workersOf(colony)).toBe(12);
    expect(colony.hardship.deaths[LACK_HUNGER]).toBeCloseTo(0.5, 9);
    privation().apply(context, bioDays(daysFor(0.6)));
    expect(workersOf(colony)).toBe(11);
    expect(colony.hardship.deaths[LACK_HUNGER]).toBeCloseTo(0.1, 9);
  });

  it('stops the dying when food is back, and nobody dies of the lack of protein', () => {
    const { colony, context } = starving(100);
    pass(context, hunger.graceBioDays + REAL_DAY);
    const left = workersOf(colony);
    expect(left).toBeLessThan(100);
    lacking(colony, { protein: 1 });
    pass(context, 30 * REAL_DAY);
    expect(workersOf(colony)).toBe(left);
    expect(days(colony, LACK_HUNGER)).toBe(0);
    expect(condition(colony)).toBe(1);
  });

  it('kills only for the unmet share: a colony on half rations bears it twice as long', () => {
    const { colony, context } = starving(100, 'normal', { hunger: 0.5 });
    pass(context, 2 * hunger.graceBioDays);
    expect(workersOf(colony)).toBe(100);
    pass(context, 2 * REAL_DAY);
    const dead = 100 - workersOf(colony);
    expect(Math.abs(dead - taken(100, hunger.deathShareADay, REAL_DAY))).toBeLessThan(1);
  });
});

describe('Privation in normal mode: the queen', () => {
  it('weakens past the colony’s patience, to nothing in the balance’s days, and does not die', () => {
    const { colony, context } = starving(12);
    pass(context, hunger.graceBioDays);
    expect(condition(colony)).toBeCloseTo(1, 9);
    pass(context, QUEEN.weakenBioDays / 2);
    expect(condition(colony)).toBeCloseTo(0.5, 9);
    pass(context, QUEEN.weakenBioDays);
    expect(condition(colony)).toBe(0);
    pass(context, 10 * REAL_DAY);
    expect(colony.queen).not.toBeNull();
    expect(departures(context.told).every((event) => event.caste === 'worker')).toBe(true);
  });

  it('weakens by the worse of hunger and thirst, not by both', () => {
    const { colony, context } = starving(12, 'normal', { hunger: 1, thirst: 1 });
    pass(context, hunger.graceBioDays + REAL_DAY);
    const over = hunger.graceBioDays + REAL_DAY - thirst.graceBioDays;
    expect(condition(colony)).toBeCloseTo(1 - over / QUEEN.weakenBioDays, 9);
  });

  it('neither weakens nor recovers while the colony still bears a lack', () => {
    const { colony, context } = starving(12);
    colony.queen?.strain(-0.5);
    pass(context, hunger.graceBioDays / 2);
    expect(condition(colony)).toBe(0.5);
  });

  it('is her old self the balance’s days after food and water are back', () => {
    const { colony, context } = starving(12, 'normal', { hunger: 1, thirst: 1 });
    pass(context, hunger.graceBioDays + QUEEN.weakenBioDays);
    expect(condition(colony)).toBe(0);
    lacking(colony, {});
    pass(context, QUEEN.recoverBioDays / 2);
    expect(condition(colony)).toBeCloseTo(0.5, 9);
    pass(context, QUEEN.recoverBioDays);
    expect(condition(colony)).toBe(1);
  });

  it('is not weakened by the lack of protein alone', () => {
    const { colony, context } = starving(12, 'normal', { protein: 1 });
    pass(context, 20 * REAL_DAY);
    expect(condition(colony)).toBe(1);
  });
});

describe('Privation in kid mode', () => {
  it('lets nobody die, even after a month of empty stores', () => {
    const { colony, context } = starving(12, 'kid', { hunger: 1, thirst: 1, protein: 1 });
    colony.brood.add(STAGE_EGG, 20, 0, 0);
    colony.brood.add(STAGE_LARVA, 10, 1, 0);
    const ants = colony.population.agents.map((ant) => ant.id);
    pass(context, 30 * REAL_DAY);
    expect(colony.population.agents.map((ant) => ant.id)).toEqual(ants);
    expect(context.told).toEqual([]);
    expect(colony.corpses.items).toEqual([]);
    expect(colony.departed.items).toEqual([]);
    // The young are not eaten, the queen is not weakened, no death is owed.
    expect([colony.brood.count(STAGE_EGG), colony.brood.count(STAGE_LARVA)]).toEqual([20, 10]);
    expect(condition(colony)).toBe(1);
    expect([...colony.hardship.deaths]).toEqual([0, 0, 0]);
    expect(colony.hardship.broodMeals).toBe(0);
  });

  it('still counts the hungry days: the ants slow down, and the colony heals when fed', () => {
    const { colony, context } = starving(12, 'kid');
    pass(context, hunger.graceBioDays / 2);
    expect(days(colony, LACK_HUNGER)).toBeCloseTo(hunger.graceBioDays / 2, 9);
    lacking(colony, {});
    pass(context, hunger.graceBioDays);
    expect(days(colony, LACK_HUNGER)).toBe(0);
  });

  it('lets nobody die with the eating and drinking rules running too', () => {
    const colony = emptied(testColony());
    const context = ruleContext(colony, null, 'kid');
    applyInSteps(economy(), context, bioDays(30 * REAL_DAY), 30 * 24);
    expect(colony.population.size).toBe(testColony().population.size);
    expect(context.told).toEqual([]);
    expect(condition(colony)).toBe(1);
    expect(days(colony, LACK_HUNGER)).toBe(hunger.graceBioDays * maxGraces);
    expect(days(colony, LACK_THIRST)).toBe(thirst.graceBioDays * maxGraces);
  });
});

describe('Privation in realistic mode', () => {
  const scale = POLICIES.realistic.graceScale;
  const rate = hunger.deathShareADay * POLICIES.realistic.deathRateScale;

  it('has half the patience, and then dies faster', () => {
    const { colony, context } = starving(100, 'realistic');
    pass(context, hunger.graceBioDays * scale);
    expect(workersOf(colony)).toBe(100);
    pass(context, REAL_DAY);
    const dead = 100 - workersOf(colony);
    expect(Math.abs(dead - taken(100, rate, REAL_DAY))).toBeLessThan(1);
    expect(dead).toBeGreaterThan(taken(100, hunger.deathShareADay, REAL_DAY) + 1);
    // The clock stops at the multiple of its own, shorter patience.
    pass(context, 10 * REAL_DAY);
    expect(days(colony, LACK_HUNGER)).toBe(hunger.graceBioDays * scale * maxGraces);
  });

  it('lets the queen die at the end of her strength, of the lack that wore her down', () => {
    for (const [short, cause, grace] of [
      [{ hunger: 1 }, 'hunger', hunger.graceBioDays],
      [{ thirst: 1 }, 'thirst', thirst.graceBioDays],
    ] as const) {
      const { colony, context } = starving(12, 'realistic', short);
      const queen = colony.queen;
      pass(context, grace * scale + QUEEN.weakenBioDays - 1);
      expect(colony.queen).toBe(queen);
      expect(condition(colony)).toBeGreaterThan(0);
      pass(context, 2);
      expect(colony.queen).toBeNull();
      expect(departures(context.told).filter((event) => event.caste === 'queen')).toEqual([
        {
          type: 'AntDeparted',
          antId: queen?.id,
          caste: 'queen',
          cause,
          familiar: true,
          favourite: false,
        },
      ]);
      expect(colony.corpses.byId(queen?.id ?? 0)).toMatchObject({ massMg: MASS.queen });
      expect(colony.departed.byId(queen?.id ?? 0)).toMatchObject({ caste: 'queen', cause });
    }
  });

  it('spares nobody: the colony dies out, and that is told once, at the end', () => {
    const { colony, context } = starving(12, 'realistic', { hunger: 1, thirst: 1 });
    pass(context, 20 * REAL_DAY);
    expect(colony.population.size).toBe(0);
    expect(departures(context.told)).toHaveLength(13);
    expect(context.told.filter((event) => event.type === 'ColonyEnded')).toHaveLength(1);
    expect(context.told.at(-1)).toEqual({ type: 'ColonyEnded' });
    // Nothing more happens to an empty colony.
    pass(context, REAL_DAY);
    expect(context.told).toHaveLength(14);
  });
});

describe('Privation: the hungry workers eat the young', () => {
  /**
   * A hungry colony at the point where its workers turn to the young, with a cohort for each
   * `[stage, count, progress]`, in that order.
   */
  function withYoung(
    cohorts: readonly (readonly [number, number, number])[],
    mode: DifficultyId = 'normal',
    short: Short = { hunger: 1 },
  ): { colony: Colony; context: TestRuleContext } {
    const made = starving(12, mode, short);
    cohorts.forEach(([stage, count, progress], k) => {
      made.colony.brood.add(stage, count, k, 0);
      made.colony.brood.setProgress(k, progress);
    });
    made.colony.hardship.days[LACK_HUNGER] = short.hunger ? broodMeal.afterBioDays : 0;
    made.colony.hardship.days[LACK_PROTEIN] = short.protein ? broodMeal.afterBioDays : 0;
    return made;
  }

  /** The young left in the cohort of `stage` at `progress`. */
  function left(colony: Colony, stage: number, progress: number): number {
    const { brood } = colony;
    for (let k = 0; k < brood.size; k++) {
      if (brood.stageAt(k) === stage && brood.progressAt(k) === progress) return brood.countAt(k);
    }
    return 0;
  }

  const eggs = (colony: Colony) => colony.brood.count(STAGE_EGG);

  it('leaves the young alone until the colony has gone without food for a while', () => {
    const { colony, context } = starving(12);
    colony.brood.add(STAGE_EGG, 50, 0, 0);
    pass(context, broodMeal.afterBioDays * 0.95, 40);
    expect(eggs(colony)).toBe(50);
    expect(colony.stores.amount('sugar')).toBe(0);
    pass(context, broodMeal.afterBioDays * 0.05 + 1, 40);
    expect(eggs(colony)).toBeLessThan(50);
  });

  it('then eats the balance’s share of them a day', () => {
    const { colony, context } = withYoung([[STAGE_EGG, 100, 0]]);
    pass(context, 1, 24);
    expect(Math.abs(100 - eggs(colony) - taken(100, broodMeal.shareADay, 1))).toBeLessThan(1);
    pass(context, 9, 9 * 24);
    expect(Math.abs(100 - eggs(colony) - taken(100, broodMeal.shareADay, 10))).toBeLessThan(1.5);
  });

  it('eats fewer of them with the queen’s trophic eggs (M5-04)', () => {
    const { colony, context } = withYoung([[STAGE_EGG, 100, 0]]);
    colony.projects.start('trophicEggs');
    colony.projects.advance(1);
    pass(context, 1, 24);
    const spared = taken(100, broodMeal.shareADay, 1) * (1 - 0.3);
    expect(Math.abs(100 - eggs(colony) - spared)).toBeLessThan(1);
  });

  it('eats at least the balance’s minimum a day while any are left', () => {
    const few = 3 * broodMeal.minADay;
    const { colony, context } = withYoung([[STAGE_EGG, few, 0]]);
    expect(taken(few, broodMeal.shareADay, 1)).toBeLessThan(broodMeal.minADay);
    pass(context, 1.5);
    expect(few - eggs(colony)).toBe(broodMeal.minADay);
    pass(context, 1);
    expect(few - eggs(colony)).toBe(2 * broodMeal.minADay);
    pass(context, 1);
    expect(eggs(colony)).toBe(0);
    expect(colony.brood.size).toBe(0);
    // Nothing is owed once nothing is left.
    expect(colony.hardship.broodMeals).toBe(0);
  });

  it('eats the eggs first, then the smallest larvae, and never the pupae', () => {
    const { colony, context } = withYoung([
      [STAGE_LARVA, 4, 0.8],
      [STAGE_EGG, 5, 0],
      [STAGE_PUPA, 6, 0.1],
      [STAGE_LARVA, 4, 0.2],
    ]);
    const seen = new Set<string>();
    // Short steps, so they go one at a time.
    for (let step = 0; step < 30 * 20; step++) {
      privation().apply(context, bioDays(0.05));
      const small = left(colony, STAGE_LARVA, 0.2);
      const big = left(colony, STAGE_LARVA, 0.8);
      seen.add(`${eggs(colony)}/${small}/${big}`);
      if (eggs(colony) > 0) expect([small, big]).toEqual([4, 4]);
      if (small > 0) expect(big).toBe(4);
      expect(colony.brood.count(STAGE_PUPA)).toBe(6);
    }
    // The eggs were gone before a larva was touched, the small larvae before a big one.
    expect(seen.has('0/4/4')).toBe(true);
    expect(seen.has('0/0/4')).toBe(true);
    expect([eggs(colony), colony.brood.count(STAGE_LARVA)]).toEqual([0, 0]);
    expect(colony.brood.total).toBe(6);
  });

  it('gives back some of the food the young took in', () => {
    const { eggMg, larvaMg } = broodMeal;
    const fromEggs = withYoung([[STAGE_EGG, 5, 0.5]]);
    pass(fromEggs.context, 10);
    expect(eggs(fromEggs.colony)).toBe(0);
    expect(fromEggs.colony.stores.amount('sugar')).toBeCloseTo(5 * eggMg.sugar, 9);
    expect(fromEggs.colony.stores.amount('protein')).toBeCloseTo(5 * eggMg.protein, 9);

    // A larva gives its share of a grown one's by its progress; a tiny one, what an egg gives.
    for (const progress of [0.8, 0.02]) {
      const { colony, context } = withYoung([[STAGE_LARVA, 4, progress]]);
      pass(context, 10);
      expect(colony.brood.total).toBe(0);
      expect(colony.stores.amount('sugar')).toBeCloseTo(
        4 * Math.max(eggMg.sugar, larvaMg.sugar * progress),
        9,
      );
      expect(colony.stores.amount('protein')).toBeCloseTo(
        4 * Math.max(eggMg.protein, larvaMg.protein * progress),
        9,
      );
    }
    expect(larvaMg.sugar * 0.8).toBeGreaterThan(eggMg.sugar);
    expect(fromEggs.colony.stores.amount('water')).toBe(0);
  });

  it('eats them for the lack of protein too, though no worker dies of that', () => {
    const { colony, context } = withYoung([[STAGE_EGG, 50, 0]], 'normal', { protein: 1 });
    pass(context, 5);
    expect(eggs(colony)).toBeLessThan(50);
    pass(context, 30 * REAL_DAY);
    expect(colony.brood.total).toBe(0);
    expect(workersOf(colony)).toBe(12);
    expect(context.told).toEqual([]);
  });

  it('eats in proportion to the unmet share', () => {
    const half = withYoung([[STAGE_EGG, 100, 0]], 'normal', { hunger: 0.5 });
    const full = withYoung([[STAGE_EGG, 100, 0]]);
    pass(half.context, 4, 96);
    pass(full.context, 2, 48);
    expect(eggs(half.colony)).toBe(eggs(full.colony));
  });

  it('stops when the colony is fed, and forgets the fraction of a meal', () => {
    const { colony, context } = withYoung([[STAGE_EGG, 100, 0]]);
    pass(context, 1.3, 13);
    const leftOver = eggs(colony);
    expect(colony.hardship.broodMeals).toBeGreaterThan(0);
    lacking(colony, {});
    pass(context, 1);
    expect(eggs(colony)).toBe(leftOver);
    expect(colony.hardship.broodMeals).toBe(0);
  });

  it('eats none where nobody dies (kid mode)', () => {
    const { colony, context } = withYoung(
      [
        [STAGE_EGG, 20, 0],
        [STAGE_LARVA, 10, 0.5],
      ],
      'kid',
      { hunger: 1, protein: 1 },
    );
    pass(context, 30 * REAL_DAY);
    expect(colony.brood.total).toBe(30);
    expect(colony.stores.amount('sugar')).toBe(0);
  });
});

/** The eating and drinking rules and Privation, in the game's order (no garden: no soil water). */
function economy(): Rule[] {
  return [
    new Metabolism(['sugar', 'protein']),
    new Hydration({
      ...WATER_BALANCE,
      chambers: MOISTURE_BALANCE.chambers,
      fullBioDays: NEEDS_BALANCE.fullBioDays,
    }),
    privation(),
  ];
}

describe('Privation after the eating and drinking rules', () => {
  it('lets a fed colony be', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    applyInSteps(economy(), context, bioDays(NEEDS_BALANCE.fullBioDays * 0.9), 100);
    expect([...colony.hardship.days]).toEqual([0, 0, 0]);
    expect(colony.population.size).toBe(testColony().population.size);
    expect(condition(colony)).toBe(1);
    expect(context.told).toEqual([]);
  });

  it('starts the clocks when the stores run out, and the dying a patience later', () => {
    const colony = testColony(1, 1, 100);
    const context = ruleContext(colony);
    const full = NEEDS_BALANCE.fullBioDays;
    // The stores last a full meter, and nobody dies for the shorter patience after it.
    applyInSteps(economy(), context, bioDays(full + thirst.graceBioDays), 200);
    expect(days(colony, LACK_THIRST)).toBeCloseTo(thirst.graceBioDays, 6);
    expect(days(colony, LACK_HUNGER)).toBeCloseTo(thirst.graceBioDays, 6);
    expect(workersOf(colony)).toBe(100);
    // Thirst kills first; hunger joins when its own patience is over.
    const untilHunger = hunger.graceBioDays - thirst.graceBioDays;
    applyInSteps(economy(), context, bioDays(untilHunger * 0.95), 200);
    const first = departures(context.told);
    expect(first.length).toBeGreaterThan(0);
    expect(first.every((event) => event.cause === 'thirst')).toBe(true);
    applyInSteps(economy(), context, bioDays(untilHunger * 0.05 + REAL_DAY), 200);
    const later = departures(context.told).slice(first.length);
    expect(later.some((event) => event.cause === 'hunger')).toBe(true);
  });

  it('ends a long famine with the last workers and a queen at the end of her strength', () => {
    const colony = emptied(testColony());
    const context = ruleContext(colony);
    applyInSteps(economy(), context, bioDays(30 * REAL_DAY), 30 * 24);
    expect(workersOf(colony)).toBe(LAST);
    expect(condition(colony)).toBe(0);
    // Fed and watered again, the colony recovers.
    for (const resource of ['sugar', 'protein', 'water'] as const) {
      colony.stores.deposit(resource, mg(SPECIES.colonyNeed(colony.population, resource) * 100));
    }
    const told = context.told.length;
    applyInSteps(economy(), context, bioDays(Math.max(QUEEN.recoverBioDays, 2 * REAL_DAY)), 100);
    expect(condition(colony)).toBe(1);
    expect([...colony.hardship.days]).toEqual([0, 0, 0]);
    expect(context.told).toHaveLength(told);
  });
});

// The rules' contract (docs/ARCHITECTURE.md "Szabályok"): live play and the catch-up after an
// absence run the same code with different steps, and must agree within about 2 %.
describe('Privation is step-size independent', () => {
  /** What a famine has cost of `start` workers: the dead, and the fractions of the next deaths. */
  function loss(colony: Colony, start: number): number {
    const { deaths } = colony.hardship;
    return start - workersOf(colony) + (deaths[LACK_HUNGER] ?? 0) + (deaths[LACK_THIRST] ?? 0);
  }

  /** A big colony at the end of its patience with both lacks, in `mode`. */
  function atTheEdge(mode: DifficultyId): { colony: Colony; context: TestRuleContext } {
    const made = starving(200, mode, { hunger: 1, thirst: 1 });
    const scale = POLICIES[mode].graceScale;
    made.colony.hardship.days[LACK_HUNGER] = hunger.graceBioDays * scale;
    made.colony.hardship.days[LACK_THIRST] = thirst.graceBioDays * scale;
    return made;
  }

  function expectSame(fine: Colony, coarse: Colony, start: number): void {
    expect(Math.abs(loss(fine, start) - loss(coarse, start))).toBeLessThanOrEqual(
      0.02 * loss(coarse, start),
    );
    for (const lack of [LACK_HUNGER, LACK_THIRST, LACK_PROTEIN]) {
      expect(days(fine, lack)).toBeCloseTo(days(coarse, lack), 6);
    }
    expect(condition(fine)).toBeCloseTo(condition(coarse) ?? Number.NaN, 6);
  }

  const cases: readonly [string, number, BioMs][] = [
    ['300 × 1 s against 1 × 300 s', 300, bioMs(300 * MS_PER_SECOND)],
    ['a day in seconds against one step', 86_400, bioMs(MS_PER_DAY)],
    ['ten days in hours against one step', 240, bioMs(10 * MS_PER_DAY)],
    ['two real days in hours against one step', 2 * REAL_DAY * 24, bioDays(2 * REAL_DAY)],
  ];

  describe.each(['normal', 'realistic'] as const)('past the patience, in %s mode', (mode) => {
    it.each(cases)('%s', (_name, steps, total) => {
      const fine = atTheEdge(mode);
      const coarse = atTheEdge(mode);
      applyInSteps(privation(), fine.context, total, steps);
      applyInSteps(privation(), coarse.context, total, 1);
      expect(loss(coarse.colony, 200)).toBeGreaterThan(0);
      expectSame(fine.colony, coarse.colony, 200);
    });
  });

  it('across the end of the patience: only the days past it count', () => {
    const fine = starving(200, 'normal', { hunger: 1, thirst: 1 });
    const coarse = starving(200, 'normal', { hunger: 1, thirst: 1 });
    const total = hunger.graceBioDays + 2 * REAL_DAY;
    applyInSteps(privation(), fine.context, bioDays(total), total * 24);
    applyInSteps(privation(), coarse.context, bioDays(total), 1);
    expect(workersOf(coarse.colony)).toBeLessThan(150);
    expectSame(fine.colony, coarse.colony, 200);
    expect(Math.abs(workersOf(fine.colony) - workersOf(coarse.colony))).toBeLessThanOrEqual(1);
  });

  it('kills the same ants of the starting colony in any steps', () => {
    const dead = (steps: number) => {
      const { context } = starving(12, 'normal', { hunger: 1, thirst: 1 });
      const total = hunger.graceBioDays + 2 * REAL_DAY;
      applyInSteps(privation(), context, bioDays(total), steps);
      return departures(context.told).map((event) => event.antId);
    };
    const inOne = dead(1);
    expect(inOne.length).toBeGreaterThan(2);
    expect(dead(60)).toEqual(inOne);
    expect(dead(60 * 24)).toEqual(inOne);
  });

  it('also with the eating rule, when the store runs out in between', () => {
    const run = (steps: number) => {
      const colony = emptied(testColony(1, 1, 200));
      const use = SPECIES.colonyNeed(colony.population, 'sugar');
      // Sugar for two and a half days; the run goes on two real days past the patience.
      colony.stores.deposit('sugar', mg(use * 2.5));
      colony.stores.deposit('protein', mg(1_000_000));
      const context = ruleContext(colony);
      const rules = [new Metabolism(['sugar', 'protein']), privation()];
      applyInSteps(rules, context, bioDays(2.5 + hunger.graceBioDays + 2 * REAL_DAY), steps);
      return colony;
    };
    const coarse = run(1);
    const fine = run(4 * 24 * 60);
    expect(workersOf(coarse)).toBeLessThan(150);
    expectSame(fine, coarse, 200);
    expect(fine.stores.amount('sugar')).toBe(0);
  });

  it('eats as many young in many short steps as in one long one, once it has begun', () => {
    const run = (steps: number) => {
      const colony = emptied(testColony());
      lacking(colony, { hunger: 1 });
      colony.hardship.days[LACK_HUNGER] = broodMeal.afterBioDays;
      colony.brood.add(STAGE_EGG, 200, 0, 0);
      const context = ruleContext(colony);
      applyInSteps(privation(), context, bioDays(10), steps);
      return colony;
    };
    const coarse = run(1);
    const fine = run(10 * 24 * 60);
    const eaten = (colony: Colony) => 200 - colony.brood.total + colony.hardship.broodMeals;
    expect(eaten(coarse)).toBeGreaterThan(100);
    expect(Math.abs(eaten(fine) - eaten(coarse))).toBeLessThanOrEqual(0.02 * eaten(coarse));
    expect(fine.stores.amount('sugar')).toBeCloseTo(coarse.stores.amount('sugar'), 6);
  });

  // A long step of the time away crosses the wait in one go: only its part past the wait eats.
  it.each([
    ['hunger', { hunger: 1 }],
    ['protein', { protein: 1 }],
    ['half a lack of both', { hunger: 0.5, protein: 0.5 }],
  ] as const)('eats the same from a full store of patience in any steps (%s)', (_name, short) => {
    const total = 2 * broodMeal.afterBioDays;
    const run = (steps: number) => {
      const colony = emptied(testColony());
      lacking(colony, short);
      colony.brood.add(STAGE_EGG, 100, 0, 0);
      applyInSteps(privation(), ruleContext(colony), bioDays(total), steps);
      return 100 - colony.brood.total + colony.hardship.broodMeals;
    };
    // The clock runs at the lack's share, and the meals count the days of lack past the wait.
    const share = Math.max(...Object.values(short));
    const beyond = total * share - broodMeal.afterBioDays;
    const expected = beyond > 0 ? 100 * (1 - Math.exp(-broodMeal.shareADay * beyond)) : 0;
    for (const steps of [1, 10, 300, 3_000]) {
      expect(Math.abs(run(steps) - expected), `${steps} steps`).toBeLessThanOrEqual(
        Math.max(1, 0.03 * expected),
      );
    }
  });
});

describe('Privation: a queen lost (M10-08)', () => {
  const soaked = { zoneMoisture: new Float64Array(8).fill(1) } as unknown as ClimateNow;

  it('loses the normal queen to a waterlogged chamber, and sets a successor’s young aside', () => {
    const colony = testColony(1, 1, 10);
    colony.brood.add(STAGE_LARVA, 2, 0, 1);
    colony.stores.deposit('protein', mg(20));
    const context = ruleContext(colony, soaked, 'normal');
    applyInSteps(new Privation(MORTALITY_BALANCE, 0.9), context, bioDays(QUEEN.floodBioDays), 8);
    expect(colony.queen).toBeNull();
    expect(colony.succession).not.toBeNull();
    expect(context.told).toContainEqual(expect.objectContaining({ cause: 'flood' }));
  });

  it('keeps her at the end of her strength where nobody could follow her', () => {
    const colony = testColony(1, 1, 10);
    const context = ruleContext(colony, soaked, 'normal');
    applyInSteps(
      new Privation(MORTALITY_BALANCE, 0.9),
      context,
      bioDays(QUEEN.floodBioDays * 2),
      8,
    );
    expect(colony.queen?.condition).toBe(0);
  });

  it('never weakens the kid mode’s queen', () => {
    const colony = testColony(1, 1, 10);
    const context = ruleContext(colony, soaked, 'kid');
    applyInSteps(
      new Privation(MORTALITY_BALANCE, 0.9),
      context,
      bioDays(QUEEN.floodBioDays * 2),
      8,
    );
    expect(colony.queen?.condition).toBe(1);
  });
});

describe('Privation: what the player asks for the queen (M8-21)', () => {
  const need = hunger.graceBioDays + QUEEN.weakenBioDays / 2;

  it('fed first she holds out longer, and the workers starve sooner', () => {
    const usual = starving(200);
    const first = starving(200);
    first.colony.rearing.setQueenFirst(true);
    pass(usual.context, need);
    pass(first.context, need);
    expect(condition(first.colony)).toBeGreaterThan(condition(usual.colony) ?? 1);
    expect(workersOf(first.colony)).toBeLessThan(workersOf(usual.colony));
    expect(first.colony.queen?.trouble).toBe('hunger');
  });

  it('an escort heals her faster, as far as the nurses reach', () => {
    const healed = (escort: number, nurses: number) => {
      const colony = testColony(1, 1, 10);
      colony.queen?.strain(-1);
      colony.rearing.setEscort(escort);
      colony.brood.setNursing(nurses, 4);
      applyInSteps(privation(), ruleContext(colony), bioDays(QUEEN.recoverBioDays / 4), 8);
      expect(colony.queen?.trouble).toBeNull();
      return condition(colony) ?? 0;
    };
    const { healsEach } = QUEEN_BALANCE.escort;
    expect(healed(0, 4)).toBeCloseTo(0.25, 9);
    expect(healed(4, 4)).toBeCloseTo(0.25 * (1 + 4 * healsEach), 9);
    expect(healed(4, 2)).toBeCloseTo(0.25 * (1 + 2 * healsEach), 9);
  });
});
