import { PREY_BALANCE } from '@content/balance/prey';
import { PreyVisits } from '@domain/prey/PreyVisits';
import type { ForestArea } from '@domain/world/ForestAreas';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

const ground = new SurfaceNav(new SurfaceTerrain(100, 5, new Float32Array(101 ** 2)), 5, [], 0);
const plain = new PreyVisits(42, ground, 250, PREY_BALANCE);
const inArea = (area: ForestArea) =>
  new PreyVisits(42, ground, 250, PREY_BALANCE, null, { at: () => area });
const SLOTS = Array.from({ length: 1_500 }, (_, k) => 400_000 + k);
const share = (visits: PreyVisits, kind: string) =>
  SLOTS.filter((slot) => visits.draw(slot, [0]).kind === kind).length / SLOTS.length;

describe('the insects of the forest’s areas (M7-04)', () => {
  it('stay what they were on the plain litter', () => {
    const same = inArea('plain');
    for (const slot of SLOTS) expect(same.draw(slot, [0])).toEqual(plain.draw(slot, [0]));
  });

  it('are more of the area’s own kind, at the same time and place, as many larvae and rare ones', () => {
    for (const [area, kind] of [
      ['ferny', 'caterpillar'],
      ['mossy', 'beetle'],
      ['flowery', 'nymph'],
    ] as const) {
      const visits = inArea(area);
      expect(share(visits, kind)).toBeGreaterThan(share(plain, kind) + 0.15);
      for (const rare of ['larva', 'carabus', 'grub', 'elater']) {
        expect(share(visits, rare)).toBe(share(plain, rare));
      }
      for (const slot of SLOTS.slice(0, 200)) {
        const { kind: _now, ...now } = visits.draw(slot, [0]);
        const { kind: _was, ...was } = plain.draw(slot, [0]);
        expect(now).toEqual(was);
      }
    }
  });
});
