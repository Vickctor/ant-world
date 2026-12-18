import { ChamberWarmth } from '@domain/climate/ChamberWarmth';
import type { AirOf, SoilOf } from '@domain/time/Season';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';

const LAYOUT = { topVoxel: 99, voxelMm: 2 };

/** Air at 1 °C a garden hour; the soil 1 °C warmer per 10 mm down. Counts the soil's reads. */
function garden() {
  const reads = { n: 0 };
  const climate: AirOf & SoilOf = {
    airAt: (worldMs) => worldMs / 3_600_000,
    soilAt: (depthMm, worldMs) => {
      reads.n++;
      return worldMs / 3_600_000 + depthMm / 10;
    },
    // The season's soil: the deeper the colder, as in summer, past 100 mm the warmer.
    seasonSoilAt: (depthMm) => 10 - Math.abs(depthMm - 100) / 10,
  };
  return { climate, reads };
}

const zone = (id: number, y: number): Zone => ({
  id,
  purpose: 'brood',
  x: 50,
  y,
  radiusX: 5,
  radiusY: 2,
});

describe('ChamberWarmth (M4-02)', () => {
  it('reads each chamber’s soil at its depth, and finds the warmest', () => {
    const zones = [zone(0, 90), zone(1, 40)];
    const warmth = new ChamberWarmth(zones, LAYOUT, garden().climate).read(0, 'clear');
    expect(warmth.depthMm(zones[0] as Zone)).toBe(18);
    expect(Array.from(warmth.zoneC)).toEqual([1.8, 11.8]);
    expect(warmth.warmestZone).toBe(1);
    expect(warmth.warmestC).toBeCloseTo(11.8, 9);
    expect(warmth.airC).toBe(0);
  });

  it('reads again only for a new time, weather or chamber', () => {
    const zones: Zone[] = [zone(0, 90)];
    const { climate, reads } = garden();
    const warmth = new ChamberWarmth(zones, LAYOUT, climate);
    warmth.read(0, 'clear');
    warmth.read(0, 'clear');
    expect(reads.n).toBe(1);
    warmth.read(3_600_000, 'clear');
    expect(warmth.zoneC[0]).toBeCloseTo(2.8, 9);
    warmth.read(3_600_000, 'rain');
    zones.push(zone(1, 10));
    warmth.read(3_600_000, 'rain');
    expect(reads.n).toBe(5);
    expect(warmth.warmestZone).toBe(1);
  });

  it('keeps the warmest chamber warmer in the cold with the deep chamber (M5-04)', () => {
    const zones: Zone[] = [zone(0, 90), zone(1, 70)];
    let made = 0;
    const deep = { belowC: 10, warmerC: () => made };
    const warmth = new ChamberWarmth(zones, LAYOUT, garden().climate, deep).read(0, 'clear');
    const plain = warmth.warmestC;
    expect(plain).toBeLessThan(10);
    made = 2;
    expect(warmth.read(0, 'clear').warmestC).toBeCloseTo(plain + 2, 9);
    // Not in the warmth: the chamber below is warm enough already.
    const warm = new ChamberWarmth(zones, LAYOUT, garden().climate, deep).read(36_000_000, 'clear');
    expect(warm.warmestC).toBeCloseTo(
      new ChamberWarmth(zones, LAYOUT, garden().climate).read(36_000_000, 'clear').warmestC,
      9,
    );
  });

  it('gives the air’s temperature as the warmest without chambers', () => {
    const warmth = new ChamberWarmth([], LAYOUT, garden().climate).read(7_200_000, 'clear');
    expect(warmth.warmestZone).toBe(-1);
    expect(warmth.warmestC).toBe(2);
    expect(warmth.winterZone).toBe(-1);
  });

  it('finds the chamber the season keeps warmest, whatever the hour (M4-02b)', () => {
    // 18, 98 and 178 mm deep: the season's soil 2.2, 9.8 and 2.2 °C.
    const zones = [zone(0, 90), zone(1, 50), zone(2, 10)];
    const warmth = new ChamberWarmth(zones, LAYOUT, garden().climate).read(0, 'clear');
    expect(warmth.warmestZone).toBe(2);
    expect(warmth.winterZone).toBe(1);
    expect(warmth.winterC).toBeCloseTo(9.8, 9);
  });

  it('winters in a wintering chamber, if the colony has one, even a colder one', () => {
    const zones: Zone[] = [zone(0, 90), zone(1, 50), { ...zone(2, 10), purpose: 'wintering' }];
    const warmth = new ChamberWarmth(zones, LAYOUT, garden().climate).read(0, 'clear');
    expect(warmth.winterZone).toBe(2);
    // Whether it is winter still goes by the warmest chamber.
    expect(warmth.winterC).toBeCloseTo(9.8, 9);
  });
});
