import { StateHasher } from '@domain/core/StateHasher';
import { SaveFormatError } from '@domain/sim/saveFields';
import { EntranceMound } from '@domain/world/EntranceMound';
import { GranularSettler } from '@domain/world/GranularSettler';
import { parseRaise } from '@domain/world/parseRaise';
import { SurfaceRaise } from '@domain/world/SurfaceRaise';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

const CELLS = 20;
const CELL_MM = 5;
const SIDE = CELLS + 1;
const RULES = { reposeSlope: 0.75, clearRadiusMm: 6, settleSteps: 256, reachMm: 150 };

function ground(recent = 8) {
  const raise = SurfaceRaise.flat(SIDE, recent);
  const terrain = new SurfaceTerrain(CELLS, CELL_MM, new Float32Array(SIDE * SIDE), raise);
  return { raise, terrain };
}

function volume(terrain: SurfaceTerrain, raise: SurfaceRaise): number {
  let mm = 0;
  for (const h of raise.heights) mm += h;
  return mm * terrain.cellMm ** 2;
}

/** Whether sample `k` lies on the hole of an entrance at the centre (no soil goes there). */
function onHole(k: number): boolean {
  const x = (k % SIDE) * CELL_MM - 50;
  const z = Math.floor(k / SIDE) * CELL_MM - 50;
  return Math.hypot(x, z) < RULES.clearRadiusMm;
}

/** The steepest slope between neighbours, off the hole (no soil lies on it). */
function steepest(terrain: SurfaceTerrain): number {
  let slope = 0;
  const pair = (a: number, b: number) => {
    if (onHole(a) || onHole(b)) return;
    slope = Math.max(slope, Math.abs(terrain.sampleHeight(a) - terrain.sampleHeight(b)));
  };
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i + 1 < SIDE; i++) {
      pair(j * SIDE + i, j * SIDE + i + 1);
      pair(i * SIDE + j, (i + 1) * SIDE + j);
    }
  }
  return slope / CELL_MM;
}

describe('SurfaceTerrain raise and slide (M3-01b)', () => {
  it('raises a sample, and the ground there with it', () => {
    const { raise, terrain } = ground();
    const before = raise.version;
    terrain.raise(5 * SIDE + 5, 2);
    expect(terrain.sampleHeight(5 * SIDE + 5)).toBe(2);
    expect(terrain.heightAt(-50 + 25, -50 + 25)).toBeCloseTo(2, 6);
    expect(terrain.raisedAt(-50 + 25, -50 + 25)).toBeCloseTo(2, 6);
    expect(raise.version).toBeGreaterThan(before);
  });

  it('slides no more than is raised, so the blueprint’s ground stays', () => {
    const { terrain } = ground();
    terrain.raise(0, 1);
    expect(terrain.slide(0, 1, 5)).toBe(1);
    expect(terrain.sampleHeight(0)).toBe(0);
    expect(terrain.sampleHeight(1)).toBe(1);
    expect(terrain.slide(0, 1, 1)).toBe(0);
  });

  it('never changes a ground without a raise', () => {
    const terrain = new SurfaceTerrain(CELLS, CELL_MM, new Float32Array(SIDE * SIDE));
    terrain.raise(0, 1);
    expect(terrain.sampleHeight(0)).toBe(0);
    expect(
      () => new SurfaceTerrain(CELLS, CELL_MM, new Float32Array(SIDE * SIDE), SurfaceRaise.flat(3)),
    ).toThrow(RangeError);
  });
});

describe('GranularSettler (M3-01b)', () => {
  it('lets a heap slide to the angle of repose, keeping the volume', () => {
    const { raise, terrain } = ground();
    const centre = 10 * SIDE + 10;
    terrain.raise(centre, 40);
    const settler = new GranularSettler(SIDE * SIDE, 0.75, 100_000);
    settler.settle(terrain, centre, new Uint8Array(SIDE * SIDE));
    expect(steepest(terrain)).toBeLessThanOrEqual(0.75 + 1e-3);
    expect(volume(terrain, raise)).toBeCloseTo(40 * CELL_MM ** 2, 3);
  });

  it('slides nothing onto a blocked sample', () => {
    const { terrain } = ground();
    const centre = 10 * SIDE + 10;
    const blocked = new Uint8Array(SIDE * SIDE);
    blocked[centre + 1] = 1;
    terrain.raise(centre, 20);
    new GranularSettler(SIDE * SIDE, 0.75, 100_000).settle(terrain, centre, blocked);
    expect(terrain.sampleHeight(centre + 1)).toBe(0);
  });
});

describe('EntranceMound (M3-01b)', () => {
  it('lays every pellet on the ground around the entrance, none on the hole', () => {
    const { raise, terrain } = ground();
    const mound = new EntranceMound(terrain, { x: 0, z: 0 }, RULES);
    for (let p = 0; p < 2_000; p++) {
      const angle = p * 2.399;
      mound.deposit(0.5, Math.cos(angle) * (p % 3 === 0 ? 1 : 10), Math.sin(angle) * 10);
    }
    expect(volume(terrain, raise)).toBeCloseTo(1_000, 2);
    expect(terrain.sampleHeight(10 * SIDE + 10)).toBe(0);
    expect(terrain.sampleHeight(10 * SIDE + 11)).toBe(0);
    expect(terrain.raisedAt(10, 0)).toBeGreaterThan(0);
    expect(steepest(terrain)).toBeLessThanOrEqual(0.75 + 0.05);
  });

  it('keeps the second way out clear too, once it is dug (M8-04)', () => {
    const { terrain } = ground();
    const mound = new EntranceMound(terrain, { x: -20, z: 0 }, RULES);
    mound.openHole(20, 0);
    for (let p = 0; p < 400; p++) mound.deposit(0.5, 20 + (p % 3), p % 2);
    expect(terrain.raisedAt(20, 0)).toBe(0);
    expect(terrain.raisedAt(-20, 0)).toBe(0);
    expect(mound.stockMm3).toBeCloseTo(200, 1);
  });

  it('counts the soil round the second way out, far from the entrance, as its own (M8-04)', () => {
    const { terrain } = ground();
    const mound = new EntranceMound(terrain, { x: -40, z: 0 }, { ...RULES, reachMm: 25 });
    for (let p = 0; p < 50; p++) mound.deposit(1, 30, 0);
    expect(mound.stockMm3).toBe(0);
    mound.openHole(40, 0);
    expect(mound.stockMm3).toBeCloseTo(50, 2);
    expect(mound.take(1)).toBe(true);
  });

  it('remembers the latest pellets, as many as it keeps', () => {
    const { raise, terrain } = ground(3);
    const mound = new EntranceMound(terrain, { x: 0, z: 0 }, RULES);
    for (let p = 0; p < 5; p++) mound.deposit(0.5, 10 + p, 0);
    expect(raise.recentCount).toBe(3);
    expect([...raise.recent].filter((_, k) => k % 2 === 0).sort()).toEqual([12, 13, 14]);
  });
});

describe('SurfaceRaise save (M3-01b)', () => {
  it('saves the raised samples exactly, and hashes them', () => {
    const { raise, terrain } = ground();
    const mound = new EntranceMound(terrain, { x: 0, z: 0 }, RULES);
    for (let p = 0; p < 50; p++) mound.deposit(0.53, 9 + (p % 7), -3 + (p % 5));
    const saved = JSON.parse(JSON.stringify(raise.save()));
    const parsed = parseRaise(saved);
    if (!parsed) throw new Error('a raise expected');
    const again = new SurfaceRaise(parsed);
    expect([...again.heights]).toEqual([...raise.heights]);
    expect(new StateHasher().add(again).digest()).toBe(new StateHasher().add(raise).digest());
  });

  it('refuses a sample off the grid or twice', () => {
    expect(parseRaise(null)).toBeNull();
    expect(() => parseRaise({ side: 2, raised: [[4, 1]] })).toThrow(SaveFormatError);
    expect(() =>
      parseRaise({
        side: 2,
        raised: [
          [1, 1],
          [1, 2],
        ],
      }),
    ).toThrow(SaveFormatError);
    expect(() => parseRaise({ side: 2, raised: [[1, -1]] })).toThrow(SaveFormatError);
  });
});

describe('EntranceMound take (M8-02)', () => {
  it('gives back the soil laid on it, off the top, and never the garden’s own ground', () => {
    const { raise, terrain } = ground();
    const mound = new EntranceMound(terrain, { x: 0, z: 0 }, RULES);
    expect(mound.take(1)).toBe(false);
    for (let n = 0; n < 200; n++) mound.deposit(1, 20, 0);
    expect(mound.stockMm3).toBeCloseTo(volume(terrain, raise), 3);
    const before = mound.stockMm3;
    for (let n = 0; n < 50; n++) expect(mound.take(1)).toBe(true);
    expect(mound.stockMm3).toBeCloseTo(before - 50, 2);
    while (mound.take(1)) expect(Math.min(...raise.heights)).toBeGreaterThanOrEqual(0);
    expect(mound.stockMm3).toBeLessThan(1);
  });
});
