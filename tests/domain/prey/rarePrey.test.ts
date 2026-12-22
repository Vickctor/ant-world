import { HUNT_BALANCE } from '@content/balance/hunt';
import { PREY_BALANCE } from '@content/balance/prey';
import { RareDrop } from '@domain/hunt/RareDrop';
import type { PreyKind } from '@domain/prey/PreyBalance';
import { PreyVisits } from '@domain/prey/PreyVisits';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

const ground = new SurfaceNav(new SurfaceTerrain(100, 5, new Float32Array(101 ** 2)), 5, [], 0);
const RARE: readonly PreyKind[] = ['carabus', 'grub', 'elater'];
const SLOTS = 4_000;

function kinds(chance: number): PreyKind[] {
  const balance = { ...PREY_BALANCE, rare: { ...PREY_BALANCE.rare, chance } };
  const visits = new PreyVisits(42, ground, 250, balance);
  return Array.from({ length: SLOTS }, (_, slot) => visits.draw(slot, []).kind);
}

describe('rare prey (M5-05b)', () => {
  it('comes in about one slot in twenty, all three kinds', () => {
    const drawn = kinds(PREY_BALANCE.rare.chance).filter((kind) => RARE.includes(kind));
    expect(drawn.length / SLOTS).toBeGreaterThan(0.035);
    expect(drawn.length / SLOTS).toBeLessThan(0.065);
    expect(new Set(drawn)).toEqual(new Set(RARE));
  });

  it('leaves the other slots’ insects as they were', () => {
    const usual = kinds(0);
    expect(usual.some((kind) => RARE.includes(kind))).toBe(false);
    kinds(PREY_BALANCE.rare.chance).forEach((kind, slot) => {
      if (!RARE.includes(kind)) expect(kind).toBe(usual[slot]);
    });
  });

  it('always leaves chitin; a beetle and the spider now and then, the others never', () => {
    const drop = new RareDrop(42, HUNT_BALANCE.rareDrop);
    const share = (kind: PreyKind) => {
      let count = 0;
      for (let id = 0; id < 2_000; id++) if (drop.leaves({ id, kind })) count++;
      return count / 2_000;
    };
    for (const kind of RARE) expect(share(kind)).toBe(1);
    expect(share('beetle')).toBeCloseTo(0.15, 1);
    expect(share('spider')).toBeCloseTo(0.5, 1);
    expect(share('nymph') + share('larva') + share('caterpillar')).toBe(0);
  });
});
