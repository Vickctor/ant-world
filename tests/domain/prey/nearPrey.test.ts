import { PREY_BALANCE } from '@content/balance/prey';
import {
  FAR_PREY_PLACE,
  isNearPrey,
  MAX_NEAR_PREY,
  NEAR_PREY_PLACE,
  PREY_IDS_PER_SLOT,
  PreyVisits,
} from '@domain/prey/PreyVisits';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

/** The insects round the nest (M8-13, ADR-0157), on a ground as wide as the fine forest. */
const HALF_MM = 1_000;
const ground = new SurfaceNav(new SurfaceTerrain(400, 5, new Float32Array(401 ** 2)), 5, [], 0);
const visits = new PreyVisits(42, ground, HALF_MM, PREY_BALANCE);
const { near } = PREY_BALANCE;
const SLOTS = Array.from({ length: 1_000 }, (_, k) => 400_000 + k);
const arrival = (slot: number) => slot * PREY_BALANCE.slotMs;

describe('the insects round the nest', () => {
  it('come with every slot, the same ones however often it is asked, on ids of their own', () => {
    for (const slot of SLOTS) {
      const drawn = visits.drawNear(slot, arrival(slot));
      expect(drawn).toEqual(visits.drawNear(slot, arrival(slot)));
      expect(drawn).toHaveLength(near.perSlot);
      drawn.forEach(({ id, arrivesAt }, k) => {
        expect(id).toBe(slot * PREY_IDS_PER_SLOT + NEAR_PREY_PLACE + k);
        expect(isNearPrey(id)).toBe(true);
        expect(arrivesAt).toBe(arrival(slot));
      });
    }
    const others = [0, NEAR_PREY_PLACE - 1, FAR_PREY_PLACE, PREY_IDS_PER_SLOT - 1];
    for (const place of others) expect(isNearPrey(7 * PREY_IDS_PER_SLOT + place)).toBe(false);
  });

  it('come and go near the nest, but not by the mound', () => {
    for (const slot of SLOTS) {
      for (const { entryCell, exitCell } of visits.drawNear(slot, arrival(slot))) {
        for (const cell of [entryCell, exitCell]) {
          const { x, z } = ground.centreOf(cell);
          const farthest = near.reachMm + ground.cellMm;
          expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(farthest);
          const clear = PREY_BALANCE.ground.spawnClearMm - ground.cellMm;
          expect(Math.hypot(x, z)).toBeGreaterThan(clear);
        }
      }
    }
  });

  it('are the usual kinds, never a ladybird larva or a rare one', () => {
    const kinds = SLOTS.flatMap((slot) => visits.drawNear(slot, 0).map(({ kind }) => kind));
    expect(new Set(kinds)).toEqual(new Set(['beetle', 'nymph', 'caterpillar']));
  });

  it("are no more than a slot's ids", () => {
    const tooMany = { ...PREY_BALANCE, near: { ...near, perSlot: MAX_NEAR_PREY + 1 } };
    expect(() => new PreyVisits(42, ground, HALF_MM, tooMany)).toThrow(RangeError);
  });

  it('have room at once with all the others', () => {
    const { capacity, slotMs, stayMs } = PREY_BALANCE;
    const slotsAtOnce = Math.floor(stayMs[1] / slotMs) + 2;
    // Beside each slot's own, near and far ones, the day's spider and a feast's.
    expect(slotsAtOnce * (2 + near.perSlot) + 2).toBeLessThanOrEqual(capacity);
  });
});
