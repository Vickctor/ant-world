import type { BroodCohortInfo, BroodInfo } from '@application/SimulationPort';
import type { BroodStage } from '@domain/colony/Brood';
import { emptyLayingFactors } from '@domain/rules/QueenLaying';
import type {
  AssetHandle,
  AssetId,
  AssetLoader,
  KindOf,
  PropData,
} from '@view3d/assets/AssetLoader';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  type Mesh,
  MeshStandardNodeMaterial,
} from '@view3d/gfx/three';
import { type BroodLayout, BroodView } from '@view3d/nest/BroodView';
import { describe, expect, it } from 'vitest';

const pile = (x: number, spacing: number) => ({
  x,
  z: 8,
  spreadX: 4,
  spreadZ: 1.8,
  spacing,
  layer: 0.5,
});
/** A floor that rises to the right, as a chamber's does towards its end. */
const floorAt = (x: number) => 100 + 0.1 * (x - 100);
const LAYOUT: BroodLayout = {
  floorAt,
  piles: { egg: pile(92, 0.45), larva: pile(100, 1.6), pupa: pile(108, 2.4) },
};

function brood(cohorts: readonly BroodCohortInfo[], version = 1): BroodInfo {
  const total = (stage: BroodStage) =>
    cohorts.filter((c) => c.stage === stage).reduce((sum, c) => sum + c.count, 0);
  return {
    version,
    eggs: total('egg'),
    larvae: total('larva'),
    pupae: total('pupa'),
    cohorts,
    laying: emptyLayingFactors(),
    warmth: 1,
    fed: 1,
    ants: 30,
    maxAnts: 500,
  };
}

/** Each young one as a triangle, 1 mm across and 0.5 mm high; same at every level. */
function prop(material: MeshStandardNodeMaterial): PropData {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([0.5, 0, 0, -0.5, 0, 0, 0, 0.5, 0], 3),
  );
  geometry.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2]);
  const lod = { geometry, triangles: 1 };
  return { lods: [lod, lod, lod], material, size: [1, 0.5, 1] };
}

class FakeLoader {
  readonly retained = new Map<string, number>();
  readonly material = new MeshStandardNodeMaterial({ color: new Color(1, 1, 1) });
  readonly #listeners = new Map<string, (handle: AssetHandle<'prop'>) => void>();

  get<I extends AssetId>(_id: I): AssetHandle<KindOf<I>> {
    return { status: 'placeholder', data: prop(this.material), version: 0 } as AssetHandle<
      KindOf<I>
    >;
  }

  onChange<I extends AssetId>(id: I, callback: (handle: AssetHandle<KindOf<I>>) => void) {
    this.#listeners.set(id, callback as (handle: AssetHandle<'prop'>) => void);
    return () => {
      this.#listeners.delete(id);
    };
  }

  retain(id: AssetId): void {
    this.retained.set(id, (this.retained.get(id) ?? 0) + 1);
  }

  release(id: AssetId): void {
    this.retained.set(id, (this.retained.get(id) ?? 0) - 1);
  }

  deliver(id: string, data: PropData): void {
    this.#listeners.get(id)?.({ status: 'ready', data, version: 1 });
  }
}

function setup() {
  const loader = new FakeLoader();
  const view = new BroodView(loader as unknown as AssetLoader, LAYOUT);
  return { loader, view };
}

function mesh(view: BroodView, stage: BroodStage): Mesh {
  const found = view.object.getObjectByName(`brood_${stage}`);
  if (!found) throw new Error(`no ${stage} mesh`);
  return found as Mesh;
}

const triangles = (m: Mesh) => (m.geometry.getIndex()?.count ?? 0) / 3;

/** The widest a stage's young are drawn (mm, along x). */
function width(m: Mesh): number {
  const position = m.geometry.getAttribute('position');
  let widest = 0;
  for (let v = 0; v < position.count; v += 3) {
    widest = Math.max(widest, Math.abs(position.getX(v) - position.getX(v + 1)));
  }
  return widest;
}

describe('BroodView', () => {
  it('shows every young one in its stage’s pile, and nothing without a colony', () => {
    const { loader, view } = setup();
    expect(loader.retained.get('brood_egg')).toBe(1);
    expect(loader.retained.get('brood_pupa')).toBe(1);
    view.sync(null);
    expect(view.object.children.every((child) => !child.visible)).toBe(true);
    view.sync(
      brood([
        { stage: 'pupa', count: 3, progress: 0.4 },
        { stage: 'larva', count: 2, progress: 0.1 },
        { stage: 'larva', count: 4, progress: 0.9 },
        { stage: 'egg', count: 12, progress: 0.2 },
      ]),
    );
    expect([view.count('egg'), view.count('larva'), view.count('pupa')]).toEqual([12, 6, 3]);
    expect(triangles(mesh(view, 'egg'))).toBe(12);
    expect(triangles(mesh(view, 'larva'))).toBe(6);
    expect(mesh(view, 'pupa').visible).toBe(true);
    expect(mesh(view, 'pupa').material).toBe(loader.material);
    view.dispose();
    expect(loader.retained.get('brood_larva')).toBe(0);
  });

  it('lays each pile on the chamber floor around its place, heaping up when it is full', () => {
    const { view } = setup();
    view.sync(brood([{ stage: 'egg', count: 200, progress: 0 }]));
    const position = mesh(view, 'egg').geometry.getAttribute('position');
    let top = 0;
    for (let v = 0; v < position.count; v++) {
      const x = position.getX(v);
      expect(Math.abs(x - LAYOUT.piles.egg.x)).toBeLessThan(LAYOUT.piles.egg.spreadX + 1);
      expect(Math.abs(position.getZ(v) - 8)).toBeLessThan(LAYOUT.piles.egg.spreadZ + 1);
      expect(position.getY(v)).toBeGreaterThanOrEqual(floorAt(x) - 0.2);
      top = Math.max(top, position.getY(v) - floorAt(x));
    }
    // Two hundred eggs do not fit in one layer.
    expect(top).toBeGreaterThan(LAYOUT.piles.egg.layer);
    view.dispose();
  });

  it('draws larvae bigger as they grow, and rebuilds only when a pile looks different', () => {
    const { view } = setup();
    view.sync(brood([{ stage: 'larva', count: 1, progress: 0 }]));
    const small = width(mesh(view, 'larva'));
    const geometry = mesh(view, 'larva').geometry;
    view.sync(brood([{ stage: 'larva', count: 1, progress: 0.05 }], 2));
    expect(mesh(view, 'larva').geometry).toBe(geometry);
    view.sync(brood([{ stage: 'larva', count: 1, progress: 0.95 }], 3));
    expect(width(mesh(view, 'larva'))).toBeGreaterThan(small * 1.6);
    view.dispose();
  });

  it('swaps in a stage’s real model when it arrives, keeping its pile', () => {
    const { loader, view } = setup();
    view.sync(brood([{ stage: 'pupa', count: 2, progress: 0.5 }]));
    const material = new MeshStandardNodeMaterial({ color: new Color(0.8, 0.7, 0.5) });
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new Float32BufferAttribute([1, 0, 0, -1, 0, 0, 0, 1, 1, 0, 1, -1], 3),
    );
    quad.setIndex([0, 1, 2, 0, 3, 1]);
    const lod = { geometry: quad, triangles: 2 };
    loader.deliver('brood_pupa', { lods: [lod, lod, lod], material, size: [2, 1, 2] });
    expect(triangles(mesh(view, 'pupa'))).toBe(4);
    expect(mesh(view, 'pupa').material).toBe(material);
    view.dispose();
  });
});
