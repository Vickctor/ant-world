import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { MOISTURE_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { addShaftCells } from '@domain/climate/MoistureRules';
import type { WeatherKind } from '@domain/climate/Weather';
import { nestZones } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { gameMoistureRules } from '../../support/climateFixtures';

/** Rain running in at the open entrance (MS-07, ADR-0073). */
const SLOTS_PER_HOUR = 3_600_000 / MOISTURE_BALANCE.slotMs;
const zones = nestZones(NEST_SLICE);
const shallow = zones.findIndex((z) => z.purpose === 'brood' && z.y > 60);
const deep = zones.findIndex((z) => z.purpose === 'brood' && z.y < 60);

function shower(open: boolean, rainHours: number, dryHours = 0, keptOut = 0) {
  const rules = gameMoistureRules();
  const moisture = rules.fresh();
  const step = (h: number, kind: WeatherKind) => {
    for (let k = 0; k < h * SLOTS_PER_HOUR; k++) {
      rules.advance(moisture, kind, open, false, keptOut);
    }
  };
  step(6, 'overcast');
  step(rainHours, 'rain');
  let most = rules.zone(moisture, zones[shallow]?.id ?? 0);
  for (let h = 0; h < dryHours; h++) {
    step(1, 'overcast');
    most = Math.max(most, rules.zone(moisture, zones[shallow]?.id ?? 0));
  }
  return {
    shallow: rules.zone(moisture, zones[shallow]?.id ?? 0),
    deep: rules.zone(moisture, zones[deep]?.id ?? 0),
    most,
  };
}

describe('rain at the open entrance', () => {
  it('finds the shallow brood chamber in reach and the deep one out of it', () => {
    const { layout } = gameMoistureRules();
    expect(shallow).toBeGreaterThanOrEqual(0);
    expect(deep).toBeGreaterThanOrEqual(0);
    const cells = new Set(layout.inflow);
    expect(layout.zones[zones[shallow]?.id ?? 0]?.every((c) => cells.has(c))).toBe(true);
    expect(layout.zones[zones[deep]?.id ?? 0]?.some((c) => cells.has(c))).toBe(false);
  });

  it('waterlogs the shallow brood chamber in a two-hour shower; a sealed entrance keeps it dry', () => {
    const open = shower(true, 2);
    const sealed = shower(false, 2);
    const soaked = ENTRANCE_BALANCE.soaked.from;
    expect(open.shallow).toBeGreaterThanOrEqual(soaked);
    expect(sealed.shallow).toBeLessThan(soaked - 0.1);
    expect(open.deep).toBeLessThan(soaked);
  });

  it('does not waterlog it in a short shower, and it dries within hours after', () => {
    const soaked = ENTRANCE_BALANCE.soaked.from;
    expect(shower(true, 0.5).shallow).toBeLessThan(soaked);
    expect(shower(true, 2, 4).shallow).toBeLessThan(soaked);
  });

  it('runs in slower past the rampart (M8-03)', () => {
    const [bare, walled] = [shower(true, 2), shower(true, 2, 0, 0.7)];
    expect(walled.shallow).toBeLessThan(bare.shallow);
    expect(walled.shallow).toBeLessThan(ENTRANCE_BALANCE.soaked.from);
    expect(shower(true, 2, 0, 1).shallow).toBeCloseTo(shower(false, 2).shallow);
  });

  it('never waterlogs a chamber through the soil alone, however long it rains', () => {
    const sealed = shower(false, 6, 12);
    expect(sealed.most).toBeLessThan(ENTRANCE_BALANCE.soaked.from);
  });
});

describe('rain at the second entrance (M8-04)', () => {
  it('runs in there as well, once each cell', () => {
    const { layout } = gameMoistureRules();
    const before = layout.inflow.length;
    addShaftCells(layout, 112, MOISTURE_BALANCE);
    const both = layout.inflow.length;
    expect(both).toBeGreaterThan(before);
    expect(new Set(layout.inflow).size).toBe(layout.inflow.length);
    addShaftCells(layout, 112, MOISTURE_BALANCE);
    expect(layout.inflow.length).toBe(both);
  });
});
