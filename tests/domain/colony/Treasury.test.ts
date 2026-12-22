import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { Treasury } from '@domain/colony/Treasury';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { resinFouling } from '@domain/projects/upgradeEffects';
import { ResinWear } from '@domain/rules/ResinWear';
import type { RuleContext } from '@domain/rules/Rule';
import { describe, expect, it } from 'vitest';

const RESIN = UPGRADE_BALANCE.upgrades.treasury.resin;
const levels = (treasury: number) => ({
  level: (id: string) => (id === 'treasury' ? treasury : 0),
});

describe('the treasury (M5-05a)', () => {
  it('keeps each material apart, and refuses a bad amount', () => {
    const treasury = new Treasury({ resin: 8 });
    treasury.deposit('needles', 4);
    expect(treasury.toData()).toEqual({ resin: 8, needles: 4, violetSeed: 0, chitin: 0 });
    expect(treasury.totalMg).toBe(12);
    expect(() => treasury.deposit('resin', -1)).toThrow(RangeError);
    expect(() => new Treasury({ resin: Number.NaN })).toThrow(RangeError);
  });

  it('lets resin keep the nest cleaner, only with the upgrade, up to its share', () => {
    expect(resinFouling(levels(0) as never, 100)).toBe(1);
    expect(resinFouling(levels(1) as never, 0)).toBe(1);
    expect(resinFouling(levels(1) as never, RESIN.fullMg / 2)).toBeCloseTo(1 - RESIN.foulCut / 2);
    expect(resinFouling(levels(1) as never, RESIN.fullMg * 3)).toBeCloseTo(1 - RESIN.foulCut);
  });

  it('spends its resin by a half-life, the same in one long step as in many short ones', () => {
    const run = (steps: number) => {
      const colony = { treasury: new Treasury({ resin: 40, needles: 5 }) };
      const rule = new ResinWear(RESIN.halfLifeBioDays);
      const days = RESIN.halfLifeBioDays;
      for (let k = 0; k < steps; k++) {
        rule.apply({ colony } as unknown as RuleContext, bioMs((days * MS_PER_DAY) / steps));
      }
      return colony.treasury;
    };
    expect(run(1).amount('resin')).toBeCloseTo(20, 6);
    expect(run(300).amount('resin')).toBeCloseTo(20, 6);
    expect(run(1).amount('needles')).toBe(5);
  });

  it('spends a price only when it holds all of it (M5-05b)', () => {
    const treasury = new Treasury({ resin: 12, chitin: 3 });
    expect(treasury.holds({})).toBe(true);
    expect(treasury.holds({ resin: 12, violetSeed: 1 })).toBe(false);
    expect(() => treasury.spend({ chitin: 4 })).toThrow(RangeError);
    treasury.spend({ resin: 10, chitin: 3 });
    expect(treasury.toData()).toEqual({ resin: 2, needles: 0, violetSeed: 0, chitin: 0 });
  });
});
