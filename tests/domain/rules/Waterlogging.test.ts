import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { ClimateNow } from '@domain/rules/Rule';
import { Waterlogging } from '@domain/rules/Waterlogging';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { bioDays } from '../../support/mortalityFixtures';
import { applyInSteps, ruleContext } from '../../support/ruleFixtures';

/** Young drowning in a waterlogged chamber (MS-07, ADR-0073). Zone 2 is the shallow one. */
const DEEP = 1;
const SHALLOW = 2;
const SOAKED = ENTRANCE_BALANCE.soaked.from;

function climate(shallow: number): ClimateNow {
  const zoneMoisture = Float64Array.from([0.4, 0.45, shallow]);
  return { weather: 'rain', nestMoisture: 0.5, broodMoisture: 0.45, zoneMoisture };
}

function setup(shallow: number, difficulty: DifficultyId = 'normal') {
  const colony = testColony(1, DEEP);
  colony.brood.add(STAGE_EGG, 40, 0, SHALLOW);
  colony.brood.add(STAGE_LARVA, 20, 0, SHALLOW);
  colony.brood.add(STAGE_PUPA, 10, 0, DEEP);
  const context = ruleContext(colony, climate(shallow), difficulty);
  const young = (zone: number) =>
    [STAGE_EGG, STAGE_LARVA, STAGE_PUPA].reduce((n, s) => n + colony.brood.countIn(s, zone), 0);
  return { context, young, rule: new Waterlogging(ENTRANCE_BALANCE.soaked) };
}

describe('Waterlogging', () => {
  it('drowns half the young of a waterlogged chamber in its half-life, and nobody elsewhere', () => {
    const { context, young, rule } = setup(SOAKED + 0.05);
    applyInSteps(rule, context, bioDays(ENTRANCE_BALANCE.soaked.halfLifeBioDays), 200);
    expect(young(SHALLOW)).toBeGreaterThanOrEqual(29);
    expect(young(SHALLOW)).toBeLessThanOrEqual(31);
    expect(young(DEEP)).toBe(10);
    const told = context.told.filter(({ type }) => type === 'BroodDrowned');
    expect(told.reduce((n, e) => n + (e.type === 'BroodDrowned' ? e.count : 0), 0)).toBe(
      60 - young(SHALLOW),
    );
  });

  it('drowns as many in one long step as in many short ones', () => {
    const many = setup(SOAKED + 0.05);
    const one = setup(SOAKED + 0.05);
    applyInSteps(many.rule, many.context, bioDays(1), 500);
    applyInSteps(one.rule, one.context, bioDays(1), 1);
    expect(Math.abs(many.young(SHALLOW) - one.young(SHALLOW))).toBeLessThanOrEqual(1);
  });

  it('drowns nobody in a merely wet chamber, nor in kid mode', () => {
    const wet = setup(SOAKED - 0.01);
    applyInSteps(wet.rule, wet.context, bioDays(3), 30);
    expect(wet.young(SHALLOW)).toBe(60);
    const kid = setup(SOAKED + 0.1, 'kid');
    applyInSteps(kid.rule, kid.context, bioDays(3), 30);
    expect(kid.young(SHALLOW)).toBe(60);
  });

  it('drowns more in realistic mode', () => {
    const normal = setup(SOAKED + 0.05);
    const real = setup(SOAKED + 0.05, 'realistic');
    applyInSteps(normal.rule, normal.context, bioDays(1), 50);
    applyInSteps(real.rule, real.context, bioDays(1), 50);
    expect(real.young(SHALLOW)).toBeLessThan(normal.young(SHALLOW));
  });
});
