import { AwayTrips } from '@domain/labor/away/AwayTrips';
import { describe, expect, it } from 'vitest';

const BALANCE = {
  speedMmPerS: 10,
  loadedFactor: 0.5,
  nestLegMm: 50,
  detour: 1,
  biteMs: 9_000,
  drinkMs: 80_000,
  unloadMs: 20_000,
  tendRoundMs: 30_000,
  climbMm: 50,
  pickMs: 6_000,
  dumpMs: 4_000,
  digMs: 12_000,
  dropMs: 2_000,
  takeMs: 2_000,
  placeMs: 3_000,
  moundMm: 10,
};

describe('AwayTrips (M2-05)', () => {
  it('works a haul out from the way, the work and the unloading, kind by kind', () => {
    const trips = new AwayTrips(BALANCE);
    // 50 + 50 mm out at 10 mm/s, back loaded at 5 mm/s.
    expect(trips.haulMs('bite', 50, 1)).toBe(10_000 + 9_000 + 20_000 + 20_000);
    expect(trips.holdMs).toBe(19_000);
    expect(trips.haulMs('crop', 50, 1)).toBe(10_000 + 80_000 + 20_000 + 20_000);
    expect(trips.holdMs).toBe(90_000);
  });

  it('slows with hunger and thirst', () => {
    const trips = new AwayTrips(BALANCE);
    expect(trips.haulMs('bite', 50, 0.5)).toBe(20_000 + 9_000 + 40_000 + 20_000);
  });

  it('climbs to the aphids, and walks a cleaner back from the midden', () => {
    const trips = new AwayTrips(BALANCE);
    expect(trips.tendMs(50, 1)).toBe(15_000 + 30_000 + 30_000 + 20_000);
    expect(trips.holdMs).toBe(45_000);
    expect(trips.cleanMs(50, 1)).toBe(6_000 + 20_000 + 4_000 + 10_000);
    expect(trips.holdMs).toBe(5_000 + 6_000);
  });

  it('takes a pellet from the front out to the mound and walks back, holding its place (M3-03)', () => {
    const trips = new AwayTrips(BALANCE);
    // 40 mm through the nest + 10 mm to the mound: out loaded at 5 mm/s, back at 10 mm/s.
    expect(trips.digMs(40, 1)).toBe(12_000 + 10_000 + 2_000 + 5_000);
    expect(trips.holdMs).toBe(29_000);
  });
});
