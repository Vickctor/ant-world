import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { Colony } from '@domain/colony/Colony';
import { Stores } from '@domain/colony/Stores';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { ProjectWork } from '@domain/projects/ProjectWork';
import { SurplusLedger } from '@domain/projects/SurplusLedger';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, POLICIES, ruleContext, SPECIES } from '../../support/ruleFixtures';

const LEDGER = new SurplusLedger(SPECIES, UPGRADE_BALANCE.keepBioDays, 1);
const COST = UPGRADE_BALANCE.upgrades.larvaFeast;

/** The starting colony with `days` of its use in the stores, beyond what it keeps back. */
function stocked(surplusFactor: number): Colony {
  const { population } = testColony();
  const colony = new Colony(population, new Stores({ sugar: 0, protein: 0, water: 0 }));
  for (const resource of ['sugar', 'protein'] as const) {
    const kept = LEDGER.keptMg(colony, resource);
    colony.stores.deposit(resource, (kept + COST.cost[resource] * surplusFactor) as never);
  }
  return colony;
}

const dayMs = bioMs(MS_PER_DAY);

describe('SurplusLedger', () => {
  it('counts only what lies above the colony’s use for the days it keeps', () => {
    const colony = stocked(0);
    expect(LEDGER.surplusMg(colony, 'sugar')).toBeCloseTo(0, 9);
    const daily = SPECIES.dailyUse(colony.population, colony.brood, 'sugar');
    expect(LEDGER.keptMg(colony, 'sugar')).toBeCloseTo(daily * UPGRADE_BALANCE.keepBioDays, 9);
    colony.stores.withdraw('sugar', 1 as never);
    expect(LEDGER.surplusMg(colony, 'sugar')).toBe(0);
  });
});

describe('ProjectWork', () => {
  it('builds with the workers’ time and takes its material from the surplus', () => {
    const colony = stocked(2);
    colony.projects.start('larvaFeast');
    const sugar = colony.stores.amount('sugar');
    new ProjectWork(LEDGER).apply(ruleContext(colony), dayMs);
    const step = (colony.workers * UPGRADE_BALANCE.workShare) / COST.workerDays;
    expect(colony.projects.progressOf('larvaFeast')).toBeCloseTo(step, 9);
    expect(sugar - colony.stores.amount('sugar')).toBeCloseTo(COST.cost.sugar * step, 9);
  });

  it('never spends the food the colony needs: without surplus it waits', () => {
    const colony = stocked(0.1);
    colony.projects.start('larvaFeast');
    applyInSteps(new ProjectWork(LEDGER), ruleContext(colony), bioMs(30 * MS_PER_DAY), 30);
    expect(colony.projects.progressOf('larvaFeast')).toBeCloseTo(0.1, 6);
    expect(LEDGER.surplusMg(colony, 'protein')).toBeCloseTo(0, 6);
    expect(colony.stores.amount('protein')).toBeCloseTo(LEDGER.keptMg(colony, 'protein'), 6);
  });

  it('builds alike in one long step and many short ones, and tells when it is done', () => {
    const one = stocked(2);
    const many = stocked(2);
    one.projects.start('larvaFeast');
    many.projects.start('larvaFeast');
    const total = bioMs(2 * MS_PER_DAY);
    applyInSteps(new ProjectWork(LEDGER), ruleContext(one), total, 1);
    applyInSteps(new ProjectWork(LEDGER), ruleContext(many), total, 48);
    expect(many.projects.progressOf('larvaFeast')).toBeCloseTo(
      one.projects.progressOf('larvaFeast'),
      9,
    );
    const context = ruleContext(stocked(2));
    context.colony.projects.start('larvaFeast');
    applyInSteps(new ProjectWork(LEDGER), context, bioMs(10 * MS_PER_DAY), 10);
    expect(context.colony.projects.done('larvaFeast')).toBe(true);
    expect(context.told).toContainEqual({ type: 'UpgradeDone', upgrade: 'larvaFeast' });
  });

  it('feeds the queen her extra ration once her care is made', () => {
    const colony = stocked(2);
    const context = ruleContext(colony);
    new ProjectWork(LEDGER).apply(context, dayMs);
    expect(colony.projects.queenFed).toBe(0);
    colony.projects.start('queenCare');
    colony.projects.advance(1);
    const protein = colony.stores.amount('protein');
    new ProjectWork(LEDGER).apply(context, dayMs);
    expect(colony.projects.queenFed).toBe(1);
    const { upkeep } = UPGRADE_BALANCE.upgrades.queenCare;
    expect(protein - colony.stores.amount('protein')).toBeCloseTo(
      upkeep.protein * POLICIES.normal.consumptionScale,
      9,
    );
  });
});
