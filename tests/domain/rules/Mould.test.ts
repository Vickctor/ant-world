import { MOULD_BALANCE } from '@content/balance/mould';
import { STORY_BALANCE } from '@content/balance/story';
import { Waste } from '@domain/colony/Waste';
import { Mould, mouldyWasteFrom } from '@domain/rules/Mould';
import type { ClimateNow } from '@domain/rules/Rule';
import { spellAppetite, spellHolds } from '@domain/story/WinterSpell';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { bioDays } from '../../support/mortalityFixtures';
import { applyInSteps, ruleContext } from '../../support/ruleFixtures';

describe('Waste with mould', () => {
  it('counts mould as waste, and the mouldy part is picked up first', () => {
    const waste = new Waste();
    waste.add(2);
    waste.grow(1);
    expect([waste.nestMg, waste.mouldMg]).toEqual([3, 1]);
    expect(waste.take(1.5)).toBe(1.5);
    expect([waste.nestMg, waste.mouldMg]).toEqual([1.5, 0]);
    expect(MOULD_BALANCE.seedMg).toBeGreaterThan(0);
  });
});

describe('the winter’s events', () => {
  const story = { winter: { kind: 'frost' as const, fromMs: 100, untilMs: 200 } };

  it('hold only in their time, and only their own kind', () => {
    expect(spellHolds(story, 'frost', 100)).toBe(true);
    expect(spellHolds(story, 'frost', 200)).toBe(false);
    expect(spellHolds(story, 'melt', 150)).toBe(false);
    expect(spellHolds(null, 'frost', 150)).toBe(false);
  });

  it('cost more in a cold snap behind an open entrance than a sealed one', () => {
    const { winter } = STORY_BALANCE;
    expect(spellAppetite(story, 150, false, winter)).toBe(winter.appetite.frost.open);
    expect(spellAppetite(story, 150, true, winter)).toBe(winter.appetite.frost.sealed);
    expect(spellAppetite(story, 300, false, winter)).toBe(1);
  });
});

describe('Mould', () => {
  const wet = (moisture: number): ClimateNow => ({
    weather: 'rain',
    nestMoisture: 0.5,
    broodMoisture: 0.5,
    zoneMoisture: Float64Array.from([moisture]),
  });
  const setup = (moisture: number) => {
    const colony = testColony(1, 0);
    const context = ruleContext(colony, wet(moisture), 'normal');
    return { colony, context, rule: new Mould(MOULD_BALANCE) };
  };

  it('starts in a waterlogged chamber and is told of once, and grows up to its limit', () => {
    const { colony, context, rule } = setup(MOULD_BALANCE.wetFrom);
    applyInSteps(rule, context, bioDays(30), 300);
    const cap = Math.max(MOULD_BALANCE.leastCapMg, colony.workers * MOULD_BALANCE.capMgPerAnt);
    expect(colony.waste.mouldMg).toBeCloseTo(cap, 1);
    expect(context.told.filter(({ type }) => type === 'MouldAppeared')).toHaveLength(1);
  });

  it('breeds nowhere dry and clean', () => {
    const { colony, context, rule } = setup(MOULD_BALANCE.wetFrom - 0.1);
    applyInSteps(rule, context, bioDays(5), 50);
    expect(colony.waste.mouldMg).toBe(0);
  });

  it('grows in a dry nest only above the waste the card tells', () => {
    const grown = (over: number) => {
      const { colony, context, rule } = setup(0);
      colony.waste.add(mouldyWasteFrom(colony.workers, MOULD_BALANCE) + over);
      applyInSteps(rule, context, bioDays(1), 1);
      return colony.waste.mouldMg;
    };
    expect(grown(0)).toBe(0);
    expect(grown(1)).toBeGreaterThan(0);
  });

  it('spreads slower in quarantine, and as far in one long step as in many short ones', () => {
    const grown = (steps: number, quarantine: boolean) => {
      const { colony, context, rule } = setup(1);
      colony.quarantine = quarantine;
      colony.waste.grow(MOULD_BALANCE.seedMg);
      applyInSteps(rule, context, bioDays(2), steps);
      return colony.waste.mouldMg;
    };
    expect(grown(1, false)).toBeCloseTo(grown(400, false), 6);
    expect(grown(100, true)).toBeLessThan(grown(100, false));
  });
});
