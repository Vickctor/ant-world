import { PREY_BALANCE } from '@content/balance/prey';
import { PREY_KINDS } from '@domain/prey/PreyBalance';
import { PREY_IDS_PER_SLOT, PreyVisits } from '@domain/prey/PreyVisits';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

const ground = new SurfaceNav(new SurfaceTerrain(100, 5, new Float32Array(101 ** 2)), 5, [], 0);
const visits = new PreyVisits(42, ground, ground.cellMm * 50, PREY_BALANCE);
const SLOT0 = 400_000;
const SLOTS = Array.from({ length: 2_000 }, (_, k) => SLOT0 + k);

describe('PreyVisits', () => {
  it('brings the same insect in a slot, however often it is asked, and another game another', () => {
    expect(visits.draw(SLOT0, [0])).toEqual(visits.draw(SLOT0, [0]));
    const other = new PreyVisits(43, ground, 250, PREY_BALANCE);
    expect(SLOTS.slice(0, 20).map((slot) => other.draw(slot, [0]))).not.toEqual(
      SLOTS.slice(0, 20).map((slot) => visits.draw(slot, [0])),
    );
  });

  it('comes within its slot, at whole minutes, and stays its time', () => {
    const [shortest, longest] = PREY_BALANCE.stayMs;
    for (const slot of SLOTS) {
      const { id, arrivesAt, leavesAt, entryCell, exitCell } = visits.draw(slot, [0]);
      expect(id).toBe(slot * PREY_IDS_PER_SLOT);
      expect(visits.slotOf(arrivesAt)).toBe(slot);
      expect(arrivesAt % 60_000).toBe(0);
      expect(leavesAt % 60_000).toBe(0);
      expect(leavesAt - arrivesAt).toBeGreaterThanOrEqual(shortest - 60_000);
      expect(leavesAt - arrivesAt).toBeLessThanOrEqual(longest);
      expect(ground.isWalkable(entryCell) && ground.isWalkable(exitCell)).toBe(true);
    }
  });

  it('keeps two or three of them about nearly all the time', () => {
    const all = SLOTS.map((slot) => visits.draw(slot, [0]));
    const seen = new Map<number, number>();
    for (let k = 4; k < 1_990; k++) {
      const at = (SLOT0 + k + 0.5) * PREY_BALANCE.slotMs;
      const about = all.filter((v) => v.arrivesAt <= at && at < v.leavesAt).length;
      seen.set(about, (seen.get(about) ?? 0) + 1);
    }
    expect(Math.min(...seen.keys())).toBeGreaterThanOrEqual(1);
    expect(Math.max(...seen.keys())).toBeLessThanOrEqual(4);
    expect(((seen.get(2) ?? 0) + (seen.get(3) ?? 0)) / 1_986).toBeGreaterThan(0.9);
  });

  it('brings every kind by its weight, and only ladybird larvae go for a plant', () => {
    const all = SLOTS.map((slot) => visits.draw(slot, [2, 5]));
    const total = PREY_KINDS.reduce((sum, kind) => sum + PREY_BALANCE.kinds[kind].weight, 0);
    for (const kind of PREY_KINDS) {
      const share = all.filter((v) => v.kind === kind).length / all.length;
      expect(share).toBeCloseTo(PREY_BALANCE.kinds[kind].weight / total, 1);
    }
    for (const { kind, plant } of all) {
      if (kind === 'larva') expect([2, 5]).toContain(plant);
      else expect(plant).toBe(-1);
    }
    expect(visits.call(1, 'larva', 0, []).plant).toBe(-1);
  });

  it('comes from and goes to anywhere on the ground, never by the mound (M7-02)', () => {
    const all = SLOTS.map((slot) => visits.draw(slot, [0]));
    const quarters = new Set<string>();
    for (const { entryCell, exitCell } of all) {
      for (const cell of [entryCell, exitCell]) {
        const { x, z } = ground.centreOf(cell);
        expect(Math.hypot(x, z)).toBeGreaterThan(PREY_BALANCE.ground.spawnClearMm - ground.cellMm);
        quarters.add(`${Math.sign(x)}${Math.sign(z)}`);
      }
    }
    expect(quarters.size).toBe(4);
    // Not only at the edge: many well inside.
    const inner = all.filter(({ entryCell }) => {
      const { x, z } = ground.centreOf(entryCell);
      return Math.max(Math.abs(x), Math.abs(z)) < 150;
    });
    expect(inner.length / all.length).toBeGreaterThan(0.2);
  });

  it("brings the debug panel's insects to the clearing's edge, in view (M7-02)", () => {
    const { debugFromMm, debugReachMm } = PREY_BALANCE.ground;
    expect(visits.debugReachMm).toBe(debugReachMm);
    for (let id = 1; id <= 200; id++) {
      const { entryCell, exitCell } = visits.call(id, 'nymph', 0, [], visits.debugReachMm);
      for (const cell of [entryCell, exitCell]) {
        const { x, z } = ground.centreOf(cell);
        expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(
          debugReachMm + ground.cellMm,
        );
        expect(Math.hypot(x, z)).toBeGreaterThan(debugFromMm - ground.cellMm);
      }
    }
  });
});
