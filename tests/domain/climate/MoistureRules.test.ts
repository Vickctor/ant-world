import { MOISTURE_BALANCE } from '@content/balance/weather';
import { MoistureRules } from '@domain/climate/MoistureRules';
import type { WeatherKind } from '@domain/climate/Weather';
import { describe, expect, it } from 'vitest';
import { gameMoistureRules } from '../../support/climateFixtures';

const SLOTS_PER_HOUR = 3_600_000 / MOISTURE_BALANCE.slotMs;

function hours(
  rules: MoistureRules,
  moisture: ReturnType<MoistureRules['fresh']>,
  h: number,
  kind: WeatherKind,
) {
  for (let k = 0; k < h * SLOTS_PER_HOUR; k++) rules.advance(moisture, kind);
}

function mean(values: Float64Array): number {
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

describe('MoistureRules', () => {
  it('lays the fields over the garden and under the entrance, with the chambers in them', () => {
    const { layout } = gameMoistureRules();
    expect(layout.surfaceCols).toBe(25);
    expect(layout.surfaceRows).toBe(25);
    expect(layout.nestCols).toBe(30);
    expect(layout.nestRows).toBe(20);
    expect(layout.chambers.brood.length).toBeGreaterThan(0);
    expect(layout.chambers.store.length).toBeGreaterThan(0);
    // Stones and leaves keep rain off; open ground does not.
    expect(Math.max(...layout.shelter)).toBe(MOISTURE_BALANCE.surface.shelter.stone);
    expect(Math.min(...layout.shelter)).toBeLessThan(MOISTURE_BALANCE.surface.shelter.leaf);
  });

  it('refuses a diffusion that would not stay stable in one slot', () => {
    const rules = gameMoistureRules();
    const nest = { ...MOISTURE_BALANCE.nest, diffusionPerHour: 2 };
    expect(() => new MoistureRules({ ...MOISTURE_BALANCE, nest }, rules.layout)).toThrow(
      RangeError,
    );
  });

  it('soaks the ground in rain, less where it is sheltered, and dries it after', () => {
    const rules = gameMoistureRules();
    const moisture = rules.fresh();
    const { shelter } = rules.layout;
    hours(rules, moisture, 2, 'rain');
    const ground = moisture.surface.values;
    const open = shelter.indexOf(Math.min(...shelter));
    const stone = shelter.indexOf(MOISTURE_BALANCE.surface.shelter.stone);
    expect(ground[open]).toBeGreaterThan(0.85);
    expect(ground[stone]).toBeLessThan((ground[open] ?? 0) - 0.3);
    const wet = mean(ground);
    hours(rules, moisture, 6, 'heat');
    const afterHeat = mean(moisture.surface.values);
    expect(afterHeat).toBeLessThan(wet * 0.6);
    // Overcast dries slower than heat.
    const other = rules.fresh();
    hours(rules, other, 2, 'rain');
    hours(rules, other, 6, 'overcast');
    expect(mean(other.surface.values)).toBeGreaterThan(afterHeat);
  });

  it('lets rain into the nest from the top, and the nest dry slowly in a dry spell', () => {
    const rules = gameMoistureRules();
    const moisture = rules.fresh();
    const cols = rules.layout.nestCols;
    const brood = () => rules.chamber(moisture, 'brood');
    const start = brood();
    expect(start).toBeCloseTo(MOISTURE_BALANCE.nest.start, 6);
    hours(rules, moisture, 3, 'rain');
    const top = moisture.nest.values[Math.floor(cols / 2)] ?? 0;
    const bottom =
      moisture.nest.values[moisture.nest.values.length - 1 - Math.floor(cols / 2)] ?? 0;
    expect(top).toBeGreaterThan(bottom);
    hours(rules, moisture, 12, 'overcast');
    expect(brood()).toBeGreaterThan(start + 0.05);
    // A week of drought dries the brood chamber below the moist line…
    hours(rules, moisture, 7 * 24, 'drought');
    expect(brood()).toBeLessThan(MOISTURE_BALANCE.chambers.moist);
    // …but the deep soil keeps it from drying out entirely.
    expect(brood()).toBeGreaterThan(0.15);
    for (const v of moisture.nest.values) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it('lets the young feel less of their chamber’s dryness in a humid chamber (M5-04)', () => {
    const rules = gameMoistureRules();
    const moisture = rules.fresh();
    hours(rules, moisture, 48, 'drought');
    const young = { countIn: () => 0, siteOf: () => 1 };
    const plain = rules.nursery(moisture, young, 1);
    expect(plain).toBeLessThan(1);
    const humid = rules.nursery(moisture, young, 1, 0.5);
    expect(1 - humid).toBeCloseTo((1 - plain) * 0.5, 9);
  });

  it('fits only fields of its own size', () => {
    const rules = gameMoistureRules();
    expect(rules.fits(rules.fresh())).toBe(true);
  });
});

describe('moistureLayout', () => {
  it('puts the chambers at their depth: the store above the brood', () => {
    const { layout } = gameMoistureRules();
    const row = (cells: Int32Array | undefined) => {
      let sum = 0;
      for (const c of cells ?? []) sum += Math.floor(c / layout.nestCols);
      return sum / (cells?.length ?? 1);
    };
    // The store chamber is 31 voxels deep, the brood chamber 52: rows of 5 from the top.
    expect(row(layout.chambers.store)).toBeCloseTo(31 / 5 - 0.5, 0);
    expect(row(layout.zones[0])).toBeCloseTo(31 / 5 - 0.5, 0);
    expect(row(layout.zones[1])).toBeCloseTo(52 / 5 - 0.5, 0);
    // The shallow brood chamber (M2-02), 18 deep; both are the brood's.
    expect(row(layout.zones[2])).toBeCloseTo(18 / 5 - 0.5, 0);
    expect(layout.chambers.brood.length).toBe(
      (layout.zones[1]?.length ?? 0) + (layout.zones[2]?.length ?? 0),
    );
  });
});
