import { BROOD_BALANCE } from '@content/balance/brood';
import { Brood, STAGE_EGG, STAGE_LARVA } from '@domain/colony/Brood';
import { BroodChambers } from '@domain/colony/BroodChambers';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';

const zone = (id: number, purpose: Zone['purpose'], x: number): Zone => ({
  id,
  purpose,
  x,
  y: 10,
  radiusX: 2,
  radiusY: 2,
});

/** Chambers of about 20 young each: π · 2.5² = 19.6 voxels of 1 mm³, so 19 young. */
function rooms(zones: readonly Zone[]): BroodChambers {
  const balance = { mm3PerYoung: 1, crowdedFrom: 0.7, takesUntil: 0.9, foundingShare: 0.5 };
  return new BroodChambers(zones, { voxelMm: 1, depthVoxels: 1 }, balance);
}

describe('BroodChambers', () => {
  it('gives each brood chamber room by its size, and counts only those', () => {
    const chambers = rooms([zone(0, 'store', 0), zone(1, 'brood', 10)]);
    expect(chambers.capacityOf(1)).toBe(19);
    expect(chambers.capacity).toBe(19);
    expect(rooms([]).capacity).toBe(Number.POSITIVE_INFINITY);
  });

  it('holds more young in roomier chambers (M5-04)', () => {
    const balance = { mm3PerYoung: 1, crowdedFrom: 0.7, takesUntil: 0.9 };
    const scale = { voxelMm: 1, depthVoxels: 1 };
    const zones = [zone(0, 'store', 0), zone(1, 'brood', 10)];
    const roomy = new BroodChambers(zones, scale, balance, () => 1.3);
    expect(roomy.capacityOf(1)).toBe(25);
  });

  it('gives the young half the founding chamber of a nest in fresh soil (M3-04)', () => {
    const chambers = rooms([zone(0, 'founding', 0), zone(1, 'brood', 10)]);
    expect(chambers.capacityOf(0)).toBe(9);
    expect(chambers.capacity).toBe(28);
  });

  it('keeps the laying whole until the chambers get crowded, and stops it when full', () => {
    const chambers = rooms([zone(0, 'brood', 0)]);
    expect(chambers.layingFactor({ total: 0.7 * 19 })).toBeCloseTo(1);
    expect(chambers.layingFactor({ total: 0.85 * 19 })).toBeCloseTo(0.5);
    expect(chambers.layingFactor({ total: 19 })).toBe(0);
    expect(chambers.layingFactor({ total: 40 })).toBe(0);
  });

  it('a new brood chamber gives the laying back', () => {
    const zones = [zone(0, 'brood', 0)];
    const chambers = rooms(zones);
    expect(chambers.layingFactor({ total: 19 })).toBe(0);
    zones.push(zone(1, 'brood', 20));
    expect(chambers.layingFactor({ total: 19 })).toBe(1);
  });

  it("names the oldest young outside their stage's chamber, home first", () => {
    const chambers = rooms([zone(0, 'brood', 0), zone(1, 'brood', 20)]);
    const brood = new Brood();
    brood.add(STAGE_EGG, 3, 0, 1);
    brood.add(STAGE_LARVA, 2, 1, 1);
    // The colony chose no chamber yet: nothing to carry.
    expect(chambers.next(brood)).toBe(-1);
    brood.setSite(STAGE_LARVA, 0);
    const k = chambers.next(brood);
    expect(brood.stageAt(k)).toBe(STAGE_LARVA);
    expect(chambers.to).toBe(0);
    brood.move(STAGE_LARVA, 1, 0, 2);
    expect(chambers.next(brood)).toBe(-1);
  });

  it('sends only those too many to the nearest chamber with room, then leaves them be', () => {
    const zones = [zone(0, 'brood', 0), zone(1, 'brood', 60), zone(2, 'brood', 20)];
    const chambers = rooms(zones);
    const brood = new Brood();
    brood.setSite(STAGE_EGG, 0);
    brood.lay(24, 0, 1e12, 0);
    const k = chambers.next(brood);
    expect(k).toBeGreaterThanOrEqual(0);
    expect(chambers.to).toBe(2);
    expect(chambers.atMost).toBe(5);
    brood.move(STAGE_EGG, 0, 2, 5);
    // Home is full, not overfull: nobody is carried to and fro.
    expect(chambers.next(brood)).toBe(-1);
    expect(brood.countIn(STAGE_EGG, 0)).toBe(19);
    expect(brood.countIn(STAGE_EGG, 2)).toBe(5);
  });

  it('holds the starting brood with the real numbers', () => {
    const real = new BroodChambers(
      [{ id: 0, purpose: 'brood', x: 0, y: 0, radiusX: 6, radiusY: 3 }],
      { voxelMm: 5, depthVoxels: 1 },
      BROOD_BALANCE.room,
    );
    expect(real.capacityOf(0)).toBeGreaterThan(0);
  });
});
