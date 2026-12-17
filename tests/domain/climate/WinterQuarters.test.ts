import { ChamberWarmth } from '@domain/climate/ChamberWarmth';
import { WinterQuarters } from '@domain/climate/WinterQuarters';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { AirOf, SoilOf } from '@domain/time/Season';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

const LAYOUT = { topVoxel: 99, voxelMm: 2 };
const SCALE = { voxelMm: 2, depthVoxels: 4 };
const BALANCE = { belowC: 10, mm3PerAnt: 60 };

/** The season's soil is `seasonC` an hour, 1 °C warmer per 10 mm down. */
function garden(seasonC: (worldMs: number) => number): AirOf & SoilOf {
  return {
    airAt: () => 0,
    soilAt: () => 0,
    seasonSoilAt: (depthMm, worldMs) => seasonC(worldMs) + depthMm / 10,
  };
}

// 18 and 98 mm deep: the deep one is the warmer.
const ZONES: Zone[] = [
  { id: 0, purpose: 'brood', x: 30, y: 90, radiusX: 5, radiusY: 2 },
  { id: 1, purpose: 'store', x: 70, y: 50, radiusX: 4, radiusY: 2 },
];

function quarters(seasonC: (worldMs: number) => number) {
  const warmth = new ChamberWarmth(ZONES, LAYOUT, garden(seasonC));
  const winter = new WinterQuarters(warmth, ZONES, SCALE, BALANCE);
  const events: DomainEvent[] = [];
  const sink = { emit: (event: DomainEvent) => events.push(event) };
  return { warmth, winter, events, sink };
}

describe('WinterQuarters (M4-02b)', () => {
  it('winters in the season’s warmest chamber, and tells when winter begins and ends', () => {
    const colony = testColony(1, 0, 10);
    // Hour 0: 12 °C at 98 mm, no winter; hour 1: 8 °C, winter; hour 2: 11 °C again.
    const seasonC = (worldMs: number) => [2.2, -1.8, 1.2][worldMs / 3_600_000] ?? 0;
    const { warmth, winter, events, sink } = quarters(seasonC);
    for (const hour of [0, 1, 1, 2]) {
      warmth.read(hour * 3_600_000, 'clear');
      winter.update(colony, sink);
      if (hour === 1) expect(colony.winterZone).toBe(1);
    }
    expect(colony.winterZone).toBe(-1);
    expect(events).toEqual([
      { type: 'WinterBegan', zone: 1, moved: false },
      { type: 'WinterEnded' },
    ]);
  });

  it('tells nothing on its first look, as after loading a game in winter', () => {
    const colony = testColony(1, 0, 10);
    const { warmth, winter, events, sink } = quarters(() => -5);
    warmth.read(0, 'clear');
    winter.update(colony, sink);
    expect(colony.winterZone).toBe(1);
    expect(events).toEqual([]);
  });

  it('spares the cold’s savings for the share of the colony its chamber has room for', () => {
    const { warmth, winter, sink } = quarters(() => -5);
    warmth.read(0, 'clear');
    // The store chamber: π · 4.5 · 2.5 voxels across, 4 back, 8 mm³ a voxel: 18 ants.
    expect(winter.roomOf(ZONES[1] as Zone)).toBe(18);
    const small = testColony(1, 0, 9);
    winter.update(small, sink);
    expect(winter.appetite(small, 0.2)).toBeCloseTo(0.2, 9);
    const big = testColony(1, 0, 36);
    winter.update(big, sink);
    // Room for half: half the savings.
    expect(winter.appetite(big, 0.2)).toBeCloseTo(0.6, 9);
  });

  it('changes nothing outside winter', () => {
    const colony = testColony(1, 0, 36);
    const { warmth, winter, sink } = quarters(() => 5);
    warmth.read(0, 'clear');
    winter.update(colony, sink);
    expect(colony.winterZone).toBe(-1);
    expect(winter.appetite(colony, 0.5)).toBe(0.5);
  });
});
