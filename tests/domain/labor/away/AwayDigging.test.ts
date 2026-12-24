import { SeededRng } from '@domain/core/SeededRng';
import { AwayDigging } from '@domain/labor/away/AwayDigging';
import type { AwayStep } from '@domain/labor/away/AwayStep';
import { AwayTrips } from '@domain/labor/away/AwayTrips';
import type { DigSite } from '@domain/labor/brain/Digging';
import type { WorldOps } from '@domain/labor/WorldOps';
import { describe, expect, it } from 'vitest';

const TRIPS = {
  speedMmPerS: 10,
  loadedFactor: 0.5,
  nestLegMm: 50,
  detour: 1,
  biteMs: 0,
  drinkMs: 0,
  unloadMs: 0,
  tendRoundMs: 0,
  climbMm: 0,
  pickMs: 0,
  dumpMs: 0,
  digMs: 12_000,
  dropMs: 2_000,
  takeMs: 2_000,
  placeMs: 3_000,
  moundMm: 10,
};
/** A 10 × 10 slice, entrance at column 5: the bottom row's voxel 5 is 9.5 voxels down. */
const WAYS = { sx: 10, sy: 10, voxelMm: 2, entranceX: 5, detour: 1 };
const PELLETS_PER_VOXEL = 4;

/** A front of `cells`, each voxel `PELLETS_PER_VOXEL` pellets; a voxel dug out leaves it. */
function soil(cells: number[]) {
  const taken = new Map<number, number>();
  const deposits: [number, number, number][] = [];
  const site: DigSite = {
    get frontCount() {
      return cells.length;
    },
    front: (k) => cells[k] ?? -1,
    diggable: (cell) => cells.includes(cell),
    stand: () => 0,
  };
  const ops = {
    dig(cell: number): number {
      if (!cells.includes(cell)) return 0;
      const n = (taken.get(cell) ?? 0) + 1;
      taken.set(cell, n);
      if (n >= PELLETS_PER_VOXEL) cells.splice(cells.indexOf(cell), 1);
      return 2;
    },
    deposit(mm3: number, x: number, z: number) {
      deposits.push([mm3, x, z]);
    },
  } as unknown as WorldOps;
  return { site, ops, taken, deposits };
}

function digging(parts: ReturnType<typeof soil>, efficiency = 1) {
  return new AwayDigging({
    ops: parts.ops,
    trips: new AwayTrips(TRIPS),
    site: parts.site,
    ways: WAYS,
    mound: [
      { x: 7, z: 0 },
      { x: -7, z: 0 },
    ],
    entrance: { x: 0, z: 0 },
    rng: new SeededRng(3),
    efficiency,
  });
}

const step = (dtMs: number) => ({ dtMs, pace: 1 }) as AwayStep;

describe('AwayDigging (M3-03)', () => {
  it('carries out diggers × time ÷ trip pellets, the rest owed to the next step', () => {
    // The front's best voxel (5, 0): 19 mm up + 10 mm to the mound; out loaded at 5 mm/s
    // (5.8 s), back at 10 mm/s (2.9 s), with digging and dropping: 22.7 s a pellet.
    const parts = soil([5, 6, 7]);
    const dig = digging(parts);
    expect(dig.dig(step(22_700), 2)).toBe(2);
    expect(dig.dig(step(11_350), 1)).toBe(0);
    expect(dig.dig(step(11_350), 1)).toBe(1);
    // The efficiency scales it (tools/calibrate.ts).
    expect(digging(soil([5]), 2).dig(step(22_700), 1)).toBe(2);
  });

  it('takes the front best first, as many voxels at once as there are diggers', () => {
    const parts = soil([5, 6, 7, 8]);
    digging(parts).dig(step(3 * 22_700), 2);
    expect([...parts.taken.entries()]).toEqual([
      [5, 3],
      [6, 3],
    ]);
  });

  it('drops each pellet on a mound cell, and nothing once the front is gone', () => {
    const parts = soil([5]);
    const dig = digging(parts);
    expect(dig.dig(step(10 * 22_700), 1)).toBe(PELLETS_PER_VOXEL);
    expect(parts.deposits).toHaveLength(PELLETS_PER_VOXEL);
    for (const [mm3, x, z] of parts.deposits) {
      expect(mm3).toBe(2);
      expect([Math.abs(x), z]).toEqual([7, 0]);
    }
    // The front gone, nothing is owed for the next place.
    expect(dig.dig(step(22_700), 1)).toBe(0);
  });

  it('owes nothing for soil that would not come away', () => {
    const parts = soil([5, 6]);
    let comes = false;
    const ops = parts.ops;
    const real = ops.dig.bind(ops);
    ops.dig = (cell: number) => (comes ? real(cell) : 0);
    const dig = digging(parts);
    expect(dig.dig(step(100 * 22_700), 3)).toBe(0);
    // Once it comes away, the next step carries out its own pellet, not a hundred owed.
    comes = true;
    expect(dig.dig(step(1), 1)).toBe(1);
    expect(dig.dig(step(1), 1)).toBe(0);
  });
});
