import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { STAGE_LARVA } from '@domain/colony/Brood';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { canRaiseQueen, loseQueen, queenCanBeLost } from '@domain/colony/succession';
import { SeededRng } from '@domain/core/SeededRng';
import { mg } from '@domain/core/units';
import { SuccessionRule } from '@domain/rules/Succession';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { bioDays } from '../../support/mortalityFixtures';
import { applyInSteps, POLICIES, ruleContext } from '../../support/ruleFixtures';

const BALANCE = MORTALITY_BALANCE.succession;
const DEATH = { cause: 'hunger' as const, bioMs: 0, massMg: 25 };

function colonyWithBrood(larvae: number) {
  const colony = testColony(1, 1, 10);
  colony.stores.deposit('protein', mg(20));
  if (larvae > 0) colony.brood.add(STAGE_LARVA, larvae, 0, 1);
  return colony;
}

function raiser(): SuccessionRule {
  const names = new NameGenerator(ANT_NAMES_HU, new SeededRng(1));
  return new SuccessionRule(names, 500, BALANCE);
}

describe('a queen lost (M10-08)', () => {
  it('can be lost in normal mode only with a young one and protein to follow her', () => {
    expect(queenCanBeLost(colonyWithBrood(2), POLICIES.normal, BALANCE)).toBe(true);
    expect(queenCanBeLost(colonyWithBrood(0), POLICIES.normal, BALANCE)).toBe(false);
    expect(queenCanBeLost(colonyWithBrood(0), POLICIES.realistic, BALANCE)).toBe(true);
    expect(queenCanBeLost(colonyWithBrood(2), POLICIES.kid, BALANCE)).toBe(false);
    expect(canRaiseQueen(colonyWithBrood(2), 1_000)).toBe(false);
  });

  it('sets a young one and protein aside, and raises the new queen in her chamber', () => {
    const colony = colonyWithBrood(2);
    const chamber = colony.queen?.chamber;
    const oldName = colony.queen?.name;
    const protein = colony.stores.amount('protein');
    const { context, events } = withEvents(colony);
    loseQueen(colony, true, BALANCE, DEATH, events);
    expect(colony.queen).toBeNull();
    expect(colony.brood.count(STAGE_LARVA)).toBe(1);
    expect(colony.stores.amount('protein')).toBe(protein - BALANCE.proteinMg);
    expect(colony.succession).toEqual({ progress: 0, chamber });

    applyInSteps(raiser(), context, bioDays(BALANCE.raiseBioDays), 1);
    expect(colony.succession).toBeNull();
    expect(colony.queen?.chamber).toBe(chamber);
    expect(colony.queen?.name).not.toBe(oldName);
  });

  it('raises her the same in many steps as in one', () => {
    const one = colonyWithBrood(1);
    const many = colonyWithBrood(1);
    for (const [colony, steps] of [
      [one, 1],
      [many, 40],
    ] as const) {
      const { context, events } = withEvents(colony);
      loseQueen(colony, true, BALANCE, DEATH, events);
      applyInSteps(raiser(), context, bioDays(BALANCE.raiseBioDays / 2), steps);
    }
    expect(one.succession?.progress).toBeCloseTo(0.5, 9);
    expect(many.succession?.progress).toBeCloseTo(0.5, 9);
  });

  it('leaves no successor where none may follow', () => {
    const colony = colonyWithBrood(2);
    loseQueen(colony, false, BALANCE, DEATH, withEvents(colony).events);
    expect(colony.succession).toBeNull();
    expect(colony.brood.count(STAGE_LARVA)).toBe(2);
  });
});

function withEvents(colony: ReturnType<typeof testColony>) {
  const context = ruleContext(colony, null, 'normal');
  return { context, events: context.events };
}
