import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { Colony } from '@domain/colony/Colony';
import { Hardship, LACK_HUNGER, LACK_PROTEIN, LACK_THIRST } from '@domain/colony/Hardship';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { Privation } from '@domain/rules/Privation';
import { PrivationPace } from '@domain/rules/PrivationPace';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { bioDays, lacking, REAL_DAY } from '../../support/mortalityFixtures';
import { applyInSteps, POLICIES, ruleContext } from '../../support/ruleFixtures';

const { hunger, thirst, slowdown } = MORTALITY_BALANCE;

function pacer(mode: DifficultyId = 'normal'): PrivationPace {
  return new PrivationPace(MORTALITY_BALANCE, POLICIES[mode]);
}

/** The starting colony, this many days into hunger and thirst. */
function daysInto(hungerDays: number, thirstDays = 0): Colony {
  const colony = testColony();
  colony.hardship.days[LACK_HUNGER] = hungerDays;
  colony.hardship.days[LACK_THIRST] = thirstDays;
  return colony;
}

describe('PrivationPace', () => {
  it('lets a fed colony walk at its full pace', () => {
    expect(pacer().paceOf(testColony())).toBe(1);
    for (const mode of ['kid', 'realistic'] as const)
      expect(pacer(mode).paceOf(daysInto(0))).toBe(1);
  });

  it('slows the ants evenly through the colony’s patience with hunger', () => {
    const grace = hunger.graceBioDays;
    expect(pacer().paceOf(daysInto(grace / 4))).toBeCloseTo(1 - slowdown / 4, 12);
    expect(pacer().paceOf(daysInto(grace / 2))).toBeCloseTo(1 - slowdown / 2, 12);
    expect(pacer().paceOf(daysInto(grace))).toBeCloseTo(1 - slowdown, 12);
  });

  it('falls no further past the end of the patience', () => {
    const slowest = 1 - slowdown;
    expect(pacer().paceOf(daysInto(hunger.graceBioDays * 1.5))).toBeCloseTo(slowest, 12);
    expect(pacer().paceOf(daysInto(hunger.graceBioDays * MORTALITY_BALANCE.maxGraces))).toBeCloseTo(
      slowest,
      12,
    );
    expect(slowest).toBeGreaterThan(0);
  });

  it('slows them for thirst too, by its own, shorter patience', () => {
    expect(pacer().paceOf(daysInto(0, thirst.graceBioDays / 2))).toBeCloseTo(1 - slowdown / 2, 12);
    expect(pacer().paceOf(daysInto(0, thirst.graceBioDays))).toBeCloseTo(1 - slowdown, 12);
  });

  it('goes by the worse of hunger and thirst, not by both', () => {
    const colony = daysInto(hunger.graceBioDays / 4, thirst.graceBioDays / 2);
    expect(pacer().paceOf(colony)).toBeCloseTo(1 - slowdown / 2, 12);
    const starved = daysInto(hunger.graceBioDays, thirst.graceBioDays);
    expect(pacer().paceOf(starved)).toBeCloseTo(1 - slowdown, 12);
  });

  it('respects the difficulty’s patience: half as long in realistic mode', () => {
    const scale = POLICIES.realistic.graceScale;
    const colony = daysInto(hunger.graceBioDays * scale);
    expect(pacer('realistic').paceOf(colony)).toBeCloseTo(1 - slowdown, 12);
    expect(pacer('normal').paceOf(colony)).toBeCloseTo(1 - slowdown * scale, 12);
    expect(pacer('realistic').paceOf(daysInto(0, (thirst.graceBioDays * scale) / 2))).toBeCloseTo(
      1 - slowdown / 2,
      12,
    );
  });

  it('slows the ants in kid mode as well, where nobody dies', () => {
    expect(
      pacer('kid').paceOf(daysInto(hunger.graceBioDays * POLICIES.kid.graceScale)),
    ).toBeCloseTo(1 - slowdown, 12);
  });

  it('does not slow them for the lack of protein', () => {
    const colony = testColony();
    colony.hardship.days[LACK_PROTEIN] = 100;
    expect(pacer().paceOf(colony)).toBe(1);
  });

  it('follows the clocks Privation keeps: down in a famine, up again when fed', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    const rule = new Privation(MORTALITY_BALANCE);
    lacking(colony, { hunger: 1 });
    applyInSteps(rule, context, bioDays(hunger.graceBioDays / 2), 20);
    expect(pacer().paceOf(colony)).toBeCloseTo(1 - slowdown / 2, 9);
    applyInSteps(rule, context, bioDays(3 * REAL_DAY), 60);
    expect(pacer().paceOf(colony)).toBeCloseTo(1 - slowdown, 9);
    // Fed again: the clock heals from where it stopped, and the pace comes back.
    lacking(colony, {});
    const healDays = (hunger.graceBioDays * MORTALITY_BALANCE.maxGraces) / hunger.recovery;
    applyInSteps(rule, context, bioDays(healDays * 0.75), 20);
    expect(pacer().paceOf(colony)).toBeCloseTo(1 - slowdown / 2, 9);
    applyInSteps(rule, context, bioDays(healDays * 0.25), 20);
    expect(pacer().paceOf(colony)).toBeCloseTo(1, 9);
  });

  it('is worked out from the saved clocks alone, so a loaded game walks as before', () => {
    const colony = daysInto(hunger.graceBioDays / 2, thirst.graceBioDays / 4);
    // The last step's notes are not saved, and do not matter.
    lacking(colony, { hunger: 1, thirst: 1 });
    const { population, stores, waste, brood } = colony;
    const loaded = new Colony(population, stores, waste, brood, {
      hardship: new Hardship(colony.hardship.data()),
    });
    expect(pacer().paceOf(loaded)).toBe(pacer().paceOf(colony));
    expect(pacer().paceOf(loaded)).toBeLessThan(1);
  });

  it.each([-0.1, 1, 1.5, Number.NaN])('refuses a slowdown of %s', (bad) => {
    expect(
      () => new PrivationPace({ ...MORTALITY_BALANCE, slowdown: bad }, POLICIES.normal),
    ).toThrow(RangeError);
  });

  it('takes a balance that does not slow the ants at all', () => {
    const steady = new PrivationPace({ ...MORTALITY_BALANCE, slowdown: 0 }, POLICIES.normal);
    expect(steady.paceOf(daysInto(hunger.graceBioDays))).toBe(1);
  });
});
