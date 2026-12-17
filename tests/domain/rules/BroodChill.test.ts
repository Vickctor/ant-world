import { COLD_BALANCE } from '@content/balance/cold';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { BroodChill } from '@domain/rules/BroodChill';
import type { ClimateNow } from '@domain/rules/Rule';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { bioDays } from '../../support/mortalityFixtures';
import { applyInSteps, ruleContext } from '../../support/ruleFixtures';

/** Eggs and pupae dying in a cold chamber (M4-02, ADR-0080). Zone 2 is the cold one. */
const WARM = 1;
const COLD = 2;

function climate(coldC: number): ClimateNow {
  return {
    weather: 'clear',
    nestMoisture: 0.5,
    broodMoisture: 0.5,
    zoneMoisture: Float64Array.from([0.5, 0.5, 0.5]),
    zoneC: Float64Array.from([12, 12, coldC]),
  };
}

function setup(coldC: number, difficulty: DifficultyId = 'realistic') {
  const colony = testColony(1, WARM);
  colony.brood.add(STAGE_EGG, 40, 0, COLD);
  colony.brood.add(STAGE_LARVA, 20, 0, COLD);
  colony.brood.add(STAGE_PUPA, 30, 0, COLD);
  colony.brood.add(STAGE_PUPA, 10, 0, WARM);
  const context = ruleContext(colony, climate(coldC), difficulty);
  const count = (stage: number, zone: number) => colony.brood.countIn(stage, zone);
  return { context, count, rule: new BroodChill(COLD_BALANCE.brood) };
}

describe('BroodChill', () => {
  it('kills eggs and pupae in a cold chamber in realistic mode, and spares the larvae', () => {
    const { context, count, rule } = setup(2);
    const days = Math.log(2) / COLD_BALANCE.brood.lossPerDay;
    applyInSteps(rule, context, bioDays(days), 100);
    const left = count(STAGE_EGG, COLD) + count(STAGE_PUPA, COLD);
    expect(left).toBeGreaterThanOrEqual(34);
    expect(left).toBeLessThanOrEqual(36);
    expect(count(STAGE_LARVA, COLD)).toBe(20);
    expect(count(STAGE_PUPA, WARM)).toBe(10);
    const told = context.told.reduce((n, e) => n + (e.type === 'BroodChilled' ? e.count : 0), 0);
    expect(told).toBe(70 - left);
  });

  it('is the same in one long step as in many short ones', () => {
    const many = setup(2);
    const one = setup(2);
    applyInSteps(many.rule, many.context, bioDays(3), 300);
    applyInSteps(one.rule, one.context, bioDays(3), 1);
    const left = (s: typeof many) => s.count(STAGE_EGG, COLD) + s.count(STAGE_PUPA, COLD);
    expect(Math.abs(left(many) - left(one))).toBeLessThanOrEqual(1);
  });

  it('lets every stage wait in the gentler modes, and kills nobody above the threshold', () => {
    for (const mode of ['kid', 'normal'] as const) {
      const { context, count, rule } = setup(2, mode);
      applyInSteps(rule, context, bioDays(10), 10);
      expect(count(STAGE_EGG, COLD) + count(STAGE_PUPA, COLD)).toBe(70);
    }
    const mild = setup(COLD_BALANCE.brood.chillBelowC + 1);
    applyInSteps(mild.rule, mild.context, bioDays(10), 10);
    expect(mild.count(STAGE_EGG, COLD)).toBe(40);
  });
});
