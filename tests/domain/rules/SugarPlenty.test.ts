import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_ROOM } from '@content/balance/colony';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { PLENTY_BALANCE } from '@content/balance/plenty';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { Colony } from '@domain/colony/Colony';
import { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import { NestRoom } from '@domain/colony/NestRoom';
import { Stores } from '@domain/colony/Stores';
import { bioMs, MS_PER_DAY, mg } from '@domain/core/units';
import { ProjectWork } from '@domain/projects/ProjectWork';
import { SurplusLedger } from '@domain/projects/SurplusLedger';
import { emptyLayingFactors, QueenLaying } from '@domain/rules/QueenLaying';
import { SugarPlenty } from '@domain/rules/SugarPlenty';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, ruleContext, SPECIES } from '../../support/ruleFixtures';

const { keepBioDays } = UPGRADE_BALANCE;
const LEDGER = new SurplusLedger(SPECIES, keepBioDays, 1);
const PLENTY = new SugarPlenty(LEDGER, PLENTY_BALANCE, keepBioDays);

/** A colony with sugar for `days` of its use above what it keeps back, and protein enough. */
function stocked(days: number): Colony {
  const colony = new Colony(
    testColony().population,
    new Stores({ sugar: 0, protein: 0, water: 0 }),
  );
  const kept = LEDGER.keptMg(colony, 'sugar');
  colony.stores.deposit('sugar', mg(kept * (1 + days / keepBioDays)));
  colony.stores.deposit('protein', mg(1000));
  colony.stores.deposit('water', mg(1000));
  return colony;
}

/** The sugar left after `days` in `steps` steps. */
function leftAfter(colony: Colony, days: number, steps: number): number {
  applyInSteps(PLENTY, ruleContext(colony), bioMs(days * MS_PER_DAY), steps);
  return colony.stores.amount('sugar');
}

describe('SugarPlenty', () => {
  it('is whole from its days of surplus on, less below, and none without', () => {
    const { fullBioDays } = PLENTY_BALANCE;
    expect(PLENTY.shareOf(stocked(0))).toBeCloseTo(0, 9);
    expect(PLENTY.shareOf(stocked(fullBioDays / 2))).toBeCloseTo(0.5, 9);
    expect(PLENTY.shareOf(stocked(fullBioDays * 3))).toBe(1);
    expect(PLENTY.told(stocked(fullBioDays / 2))).toBe(true);
    expect(PLENTY.told(stocked(0))).toBe(false);
  });

  it('eats alike in one long step and many short ones, through the bend too', () => {
    expect(leftAfter(stocked(12), 20, 1)).toBeCloseTo(leftAfter(stocked(12), 20, 400), 6);
  });

  it('never touches what the colony keeps back', () => {
    const colony = stocked(6);
    const kept = LEDGER.keptMg(colony, 'sugar');
    expect(leftAfter(colony, 1000, 7)).toBeGreaterThanOrEqual(kept - 1e-9);
  });

  it('saves in the autumn and winter instead', () => {
    const colony = stocked(30);
    colony.hoarding = true;
    const before = colony.stores.amount('sugar');
    expect(PLENTY.shareOf(colony)).toBe(0);
    expect(leftAfter(colony, 10, 1)).toBe(before);
  });

  it('has the queen lay more', () => {
    const room = new NestRoom(null, COLONY_ROOM);
    const needs = new NeedsEvaluator(SPECIES, NEEDS_BALANCE);
    const rule = new QueenLaying(BROOD_BALANCE, room, needs, null, null, PLENTY);
    const plain = new QueenLaying(BROOD_BALANCE, room, needs);
    const context = ruleContext(stocked(50));
    const more = rule.factors(context, emptyLayingFactors()).perDay;
    const usual = plain.factors(context, emptyLayingFactors()).perDay;
    expect(more / usual).toBeCloseTo(1 + PLENTY_BALANCE.laysMore, 9);
  });

  it('has the upgrade under way made faster', () => {
    const made = (rule: ProjectWork) => {
      const colony = stocked(50);
      colony.projects.start('larvaFeast');
      rule.apply(ruleContext(colony), bioMs(MS_PER_DAY / 10));
      return colony.projects.progressOf('larvaFeast');
    };
    const usual = made(new ProjectWork(LEDGER));
    expect(made(new ProjectWork(LEDGER, PLENTY)) / usual).toBeCloseTo(
      1 + PLENTY_BALANCE.buildsMore,
      9,
    );
  });
});
