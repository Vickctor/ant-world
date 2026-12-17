import { BROOD_BALANCE } from '@content/balance/brood';
import { NO_SITE, STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import { SUN_BOX, SunChamber } from '@domain/nest/SunChamber';
import { BroodSiting } from '@domain/rules/BroodSiting';
import type { ClimateNow } from '@domain/rules/Rule';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { ruleContext } from '../../support/ruleFixtures';

/** Zone ids as in the nest slice: 0 the store, 1 the deep brood chamber, 2 the shallow one. */
const DEEP = 1;
const SHALLOW = 2;
const BALANCE = BROOD_BALANCE.siting;

function climate(deep: number, shallow: number): ClimateNow {
  const zoneMoisture = new Float64Array(3);
  zoneMoisture[0] = 0.4;
  zoneMoisture[DEEP] = deep;
  zoneMoisture[SHALLOW] = shallow;
  return { weather: 'clear', nestMoisture: 0.4, broodMoisture: deep, zoneMoisture };
}

function setup(deep: number, shallow: number) {
  const context = ruleContext(testColony(1, DEEP), climate(deep, shallow));
  const rule = new BroodSiting(BALANCE, [DEEP, SHALLOW]);
  const sites = () =>
    [STAGE_EGG, STAGE_LARVA, STAGE_PUPA].map((s) => context.colony.brood.siteOf(s));
  const set = (d: number, s: number) => {
    context.climate = climate(d, s);
  };
  return { context, rule, sites, set };
}

describe('BroodSiting', () => {
  it('first puts every stage where the queen lives, and keeps them there in even soil', () => {
    const { context, rule, sites } = setup(0.4, 0.4);
    expect(sites()).toEqual([NO_SITE, NO_SITE, NO_SITE]);
    rule.apply(context);
    expect(sites()).toEqual([DEEP, DEEP, DEEP]);
    rule.apply(context);
    expect(sites()).toEqual([DEEP, DEEP, DEEP]);
  });

  it('takes the pupae to the drier chamber and the eggs and larvae to the wetter one', () => {
    const { context, rule, sites, set } = setup(0.4, 0.4);
    rule.apply(context);
    // The shallow chamber dries in a drought: the pupae go up.
    set(0.4, 0.3);
    rule.apply(context);
    expect(sites()).toEqual([DEEP, DEEP, SHALLOW]);
    // A long rain wets the shallow one more: the eggs and larvae go up, the pupae down.
    set(0.42, 0.5);
    rule.apply(context);
    expect(sites()).toEqual([SHALLOW, SHALLOW, DEEP]);
  });

  it('does not move the young for a difference smaller than the margin', () => {
    const { context, rule, sites, set } = setup(0.4, 0.4);
    rule.apply(context);
    set(0.4, 0.4 - BALANCE.margin / 2);
    rule.apply(context);
    expect(sites()).toEqual([DEEP, DEEP, DEEP]);
    set(0.4, 0.4 - BALANCE.margin * 1.5);
    rule.apply(context);
    expect(sites()[STAGE_PUPA]).toBe(SHALLOW);
  });

  it('keeps the eggs out of a waterlogged chamber and the pupae out of one too dry', () => {
    const { context, rule, sites, set } = setup(0.4, 0.4);
    rule.apply(context);
    // The shallow one is wetter, but waterlogged: the eggs stay down.
    set(0.4, BALANCE.wetMax + 0.1);
    rule.apply(context);
    expect(sites()[STAGE_EGG]).toBe(DEEP);
    // The shallow one is drier, but too dry for the cocoons: the pupae stay down.
    set(0.4, BALANCE.dryMin - 0.05);
    rule.apply(context);
    expect(sites()[STAGE_PUPA]).toBe(DEEP);
    // Their own chamber floods: the eggs leave it, even for a slightly drier one.
    set(BALANCE.wetMax + 0.1, BALANCE.wetMax - 0.005);
    rule.apply(context);
    expect(sites()[STAGE_EGG]).toBe(SHALLOW);
  });

  it('only sets the first sites without weather or with one brood chamber', () => {
    const colony = testColony(1, DEEP);
    const noWeather = ruleContext(colony, null);
    new BroodSiting(BALANCE, [DEEP, SHALLOW]).apply(noWeather);
    expect(colony.brood.siteOf(STAGE_PUPA)).toBe(DEEP);
    const one = ruleContext(testColony(2, DEEP), climate(0.5, 0.2));
    new BroodSiting(BALANCE, [DEEP]).apply(one);
    expect(one.colony.brood.siteOf(STAGE_PUPA)).toBe(DEEP);
  });

  it('rejects a balance whose dry floor is above its wet ceiling', () => {
    expect(() => new BroodSiting({ wetMax: 0.3, dryMin: 0.5, margin: 0 }, [1])).toThrow(RangeError);
  });

  it('takes the pupae to the sun chamber, but not in a heat wave or when it is too dry (M3-02b)', () => {
    const SUN = 3;
    const box = {
      purpose: 'brood' as const,
      x: (SUN_BOX.x0 + SUN_BOX.x1) / 2,
      y: (SUN_BOX.y0 + SUN_BOX.y1) / 2,
      radiusX: (SUN_BOX.x1 - SUN_BOX.x0) / 2,
      radiusY: (SUN_BOX.y1 - SUN_BOX.y0) / 2,
    };
    const other = { purpose: 'store' as const, x: 0, y: 0, radiusX: 1, radiusY: 1 };
    const zones = [other, other, other, box].map((zone, id) => ({ ...zone, id }));
    const now = (weather: ClimateNow['weather'], sun: number): ClimateNow => ({
      weather,
      nestMoisture: 0.4,
      broodMoisture: 0.4,
      zoneMoisture: Float64Array.of(0.4, 0.42, 0.4, sun),
    });
    const context = ruleContext(testColony(1, DEEP), now('clear', 0.55));
    const rule = new BroodSiting(BALANCE, [DEEP, SHALLOW, SUN], new SunChamber(zones));
    const sites = () =>
      [STAGE_EGG, STAGE_LARVA, STAGE_PUPA].map((s) => context.colony.brood.siteOf(s));
    rule.apply(context);
    // It is the wettest too, but the eggs and larvae are not taken there.
    expect(sites()).toEqual([DEEP, DEEP, SUN]);
    context.climate = now('overcast', 0.5);
    rule.apply(context);
    expect(sites()[STAGE_PUPA]).toBe(SUN);
    context.climate = now('heat', 0.5);
    rule.apply(context);
    expect(sites()[STAGE_PUPA]).toBe(SHALLOW);
    context.climate = now('clear', BALANCE.dryMin - 0.05);
    rule.apply(context);
    expect(sites()[STAGE_PUPA]).toBe(SHALLOW);
  });

  it('holds every stage in the rescue chamber while the young are rescued (MS-07b)', () => {
    const { context, rule, sites, set } = setup(0.4, 0.4);
    rule.apply(context);
    context.rescueTo = 0;
    set(0.4, 0.3);
    rule.apply(context);
    expect(sites()).toEqual([0, 0, 0]);
    context.rescueTo = NO_SITE;
    rule.apply(context);
    expect(sites()).toEqual([DEEP, DEEP, SHALLOW]);
  });
});
