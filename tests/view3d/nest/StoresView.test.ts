import type { ChamberInfo, ChambersInfo } from '@application/chamberInfo';
import { type InstancedMesh, Matrix4, Vector3 } from '@view3d/gfx/three';
import { StoresView } from '@view3d/nest/StoresView';
import { describe, expect, it } from 'vitest';

const pile = { x: 10, z: 5, spreadX: 3, spreadZ: 1.8, spacing: 0.85, layer: 0.5 };
const floorAt = () => 20;
const LAYOUT = [
  {
    zone: 0,
    kind: 'store' as const,
    piles: { sugar: pile, protein: pile, waste: pile, mould: pile },
    floorAt,
  },
  { zone: 3, kind: 'treasury' as const, piles: { resinMg: pile, chitinMg: pile }, floorAt },
];

function stores(sugar: number, protein: number, resinMg = 0): ChambersInfo {
  const held = (mg: number) => ({ mg, roomMg: 100, leavingMg: 0, heapMg: 100 });
  const food = { sugar: held(sugar), protein: held(protein) };
  return {
    chambers: [{ id: 0, food } as ChamberInfo],
    young: 0,
    youngRoom: 0,
    crowded: false,
    plenty: false,
    full: { sugar: false, protein: false },
    treasury: { resinMg, needlesMg: 0, violetSeedMg: 0, chitinMg: 0, roomMg: 50 },
    mould: null,
  };
}

describe('StoresView (MR-03)', () => {
  it('heaps up food as full as its chamber is, and a little is still something', () => {
    const view = new StoresView(LAYOUT);
    view.sync(stores(100, 50));
    expect(view.count('sugar', 0)).toBeGreaterThan(view.count('protein', 0));
    view.sync(stores(0.01, 0));
    expect([view.count('sugar', 0), view.count('protein', 0)]).toEqual([1, 0]);
    // More than fits does not overflow the heap.
    view.sync(stores(100, 0));
    const full = view.count('sugar', 0);
    view.sync(stores(900, 0));
    expect(view.count('sugar', 0)).toBe(full);
    view.dispose();
  });

  it('fills a pile of a set height through, only adding pieces as it grows', () => {
    const heaped = { ...pile, spreadX: 5, spreadZ: 2.4, spacing: 1.1, layer: 0.75, highMm: 5.8 };
    const layout = [{ zone: 0, kind: 'store' as const, piles: { sugar: heaped }, floorAt }];
    const view = new StoresView(layout);
    const at = () => {
      const mesh = view.object.children[0] as InstancedMesh;
      const matrix = new Matrix4();
      return Array.from({ length: mesh.count }, (_, k) => {
        mesh.getMatrixAt(k, matrix);
        return new Vector3().setFromMatrixPosition(matrix);
      });
    };
    view.sync(stores(40, 0));
    const some = at();
    view.sync(stores(100, 0));
    const full = at();
    expect(full.length).toBeGreaterThan(100);
    expect(full.slice(0, some.length)).toEqual(some);
    const top = (places: readonly Vector3[]) => Math.max(...places.map(({ y }) => y - floorAt()));
    expect(top(full)).toBeGreaterThan(5);
    expect(top(full)).toBeLessThan(6.1);
    expect(top(some)).toBeLessThan(top(full));
    view.dispose();
  });

  it('heaps up in the waste chamber what lies apart from the food (M8-24)', () => {
    const dump = { zone: 7, kind: 'waste' as const, piles: { waste: pile }, floorAt };
    const view = new StoresView([...LAYOUT, dump]);
    view.sync(null, { version: 1, nestMg: 5, middenMg: 0, mouldMg: 0, apartMg: 5 });
    expect([view.count('waste', 0), view.count('waste', 7)]).toEqual([0, 10]);
    view.dispose();
  });

  it('shows the waste left in the nest until the cleaners carry it out', () => {
    const view = new StoresView(LAYOUT);
    view.sync(stores(10, 10), { version: 1, nestMg: 5, middenMg: 0, mouldMg: 1, apartMg: 0 });
    // The mould is drawn apart from the rest.
    expect([view.count('waste', 0), view.count('mould', 0)]).toEqual([8, 5]);
    view.sync(stores(10, 10), { version: 2, nestMg: 0, middenMg: 5, mouldMg: 0, apartMg: 0 });
    expect(view.count('waste', 0)).toBe(0);
    view.dispose();
  });

  it('shows the rare materials in the treasury only, and nothing without a colony', () => {
    const view = new StoresView(LAYOUT);
    view.sync(stores(10, 10, 25));
    expect(view.count('resinMg', 3)).toBeGreaterThan(0);
    expect([view.count('chitinMg', 3), view.count('resinMg', 0)]).toEqual([0, 0]);
    view.sync(null);
    expect(view.object.children.every((child) => !child.visible)).toBe(true);
    view.dispose();
  });
});
