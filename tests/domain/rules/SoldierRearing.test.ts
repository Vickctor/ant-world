import { NEEDS_BALANCE } from '@content/balance/needs';
import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { STAGE_LARVA } from '@domain/colony/Brood';
import type { Colony } from '@domain/colony/Colony';
import { ColonyHatchery } from '@domain/colony/Hatchery';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { RearingDirection } from '@domain/colony/Rearing';
import { SeededRng } from '@domain/core/SeededRng';
import { bioMs, MS_PER_DAY, mg } from '@domain/core/units';
import { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { SoldierRearing } from '@domain/rules/SoldierRearing';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, ruleContext, SPECIES } from '../../support/ruleFixtures';

const STAGES = LASIUS_NIGER.brood.stageDays;
const [, , MOST = 0] = UPGRADE_BALANCE.upgrades.soldierRearing.mostShare;
const LARVAE = 20;
const rearing = () => new SoldierRearing(new NeedsEvaluator(SPECIES, NEEDS_BALANCE), SPECIES);
const days = (n: number) => bioMs(n * MS_PER_DAY);

/** A rich colony at the upgrade's last level, asked for `direction`, with fresh larvae. */
function rich(direction: RearingDirection, larvae = LARVAE): Colony {
  const colony = testColony();
  colony.stores.deposit('protein', mg(1000));
  colony.stores.deposit('sugar', mg(1000));
  for (let level = 0; level < 3; level++) {
    colony.projects.start('soldierRearing');
    colony.projects.advance(1);
  }
  colony.rearing.setSoldiers(direction);
  colony.brood.add(STAGE_LARVA, larvae, 0, 1);
  return colony;
}

function grow(colony: Colony, total: number, steps: number) {
  const names = new NameGenerator(ANT_NAMES_HU, new SeededRng(9).fork('names'));
  const rule = new BroodDevelopment(
    new ColonyHatchery(names, 1000),
    undefined,
    undefined,
    rearing(),
  );
  const context = ruleContext(colony);
  const before = colony.stores.amount('protein');
  applyInSteps(rule, context, days(total), steps);
  return before - colony.stores.amount('protein');
}

const soldierLarvae = ({ brood }: Colony) => {
  let n = 0;
  for (let k = 0; k < brood.size; k++) if (brood.soldierAt(k)) n += brood.countAt(k);
  return n;
};

describe('SoldierRearing', () => {
  it('raises none for workers only, nor before the colony has learnt it', () => {
    expect(rearing().wanted(rich('workers'))).toBe(false);
    const untaught = testColony();
    untaught.rearing.setSoldiers('many');
    expect(rearing().wanted(untaught)).toBe(false);
    expect(rearing().wanted(rich('many'))).toBe(true);
  });

  it('settles the asked share halfway through the larvae’s growth, not before', () => {
    const colony = rich('many');
    grow(colony, STAGES.larva * 0.45, 5);
    expect(soldierLarvae(colony)).toBe(0);
    grow(colony, STAGES.larva * 0.1, 5);
    expect(soldierLarvae(colony)).toBe(Math.round(LARVAE * MOST));
    expect(colony.brood.count(STAGE_LARVA)).toBe(LARVAE);
  });

  it('raises fewer for a few, and none without protein', () => {
    const few = rich('few');
    grow(few, STAGES.larva * 0.6, 5);
    expect(soldierLarvae(few)).toBe(
      Math.floor(LARVAE * MOST * SOLDIER_BALANCE.direction.few + 1e-9),
    );
    const poor = rich('many');
    poor.stores.withdraw('protein', poor.stores.amount('protein'));
    expect(rearing().factors(poor).protein).toBe(0);
    expect(rearing().settle(poor, LARVAE)).toBe(0);
  });

  it('does the same in one long step as in many short ones (time away)', () => {
    const total = STAGES.larva * 1.2;
    const [live, away] = [rich('many'), rich('many')];
    grow(live, total, 200);
    grow(away, total, 1);
    expect(soldierLarvae(away)).toBe(soldierLarvae(live));
    expect(away.brood.count(STAGE_LARVA)).toBe(live.brood.count(STAGE_LARVA));
    expect(away.brood.size).toBe(live.brood.size);
  });

  it('takes a soldier’s larva longer, and about twice the protein in all', () => {
    const { larvaStage, larvaFood } = SOLDIER_BALANCE;
    const long = STAGES.larva * (larvaStage + 0.1);
    const spent = (soldier: boolean) => {
      const colony = rich('workers', 10);
      if (soldier) colony.brood.raiseSoldiers(0, 10);
      if (soldier) colony.brood.setProgress(0, SOLDIER_BALANCE.decideAt);
      return grow(colony, long, 100);
    };
    const half = SOLDIER_BALANCE.decideAt;
    // The soldiers' second half against a worker's whole: food in all, less the half before.
    expect(spent(true) / spent(false)).toBeCloseTo(larvaFood - half, 1);
  });

  it('hatches soldiers: big workers who eat and carry more and count for two', () => {
    const colony = rich('many');
    const workers = colony.population.countBy('worker');
    grow(colony, STAGES.larva * SOLDIER_BALANCE.larvaStage + STAGES.pupa + 1, 50);
    const soldiers = colony.population.agents.filter((ant) => ant.soldier);
    expect(soldiers).toHaveLength(Math.round(LARVAE * MOST));
    expect(colony.population.soldiers).toBe(soldiers.length);
    expect(colony.population.countBy('worker')).toBe(workers + LARVAE);
    for (const ant of soldiers) {
      expect([ant.caste, ant.strength]).toEqual(['worker', SOLDIER_BALANCE.fight]);
      expect(ant.size).toBeCloseTo(SOLDIER_BALANCE.carryGain);
    }
  });

  it('tells when the first is due: sooner the further it is', () => {
    const colony = rich('many');
    expect(rearing().firstDueBioDays(colony)).toBeNull();
    grow(colony, STAGES.larva * 0.55, 5);
    const early = rearing().firstDueBioDays(colony) ?? 0;
    expect(early).toBeGreaterThan(STAGES.pupa);
    grow(colony, 2, 5);
    expect(early - (rearing().firstDueBioDays(colony) ?? 0)).toBeCloseTo(2, 1);
  });
});
