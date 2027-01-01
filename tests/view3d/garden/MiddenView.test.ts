import type { WasteInfo } from '@application/SimulationPort';
import type {
  AssetHandle,
  AssetId,
  AssetLoader,
  KindOf,
  PropData,
} from '@view3d/assets/AssetLoader';
import { MiddenView } from '@view3d/garden/MiddenView';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  type Mesh,
  MeshStandardNodeMaterial,
} from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

const LAYOUT = { x: 92, z: 70, radiusMm: 14, mgPerPiece: 0.5, maxPieces: 80 };
/** A gentle slope, so the pile follows the ground. */
const heightAt = (x: number, z: number) => 0.05 * x + 0.02 * z;
const waste = (middenMg: number): WasteInfo => ({
  version: 1,
  nestMg: 0,
  middenMg,
  mouldMg: 0,
  apartMg: 0,
});

/** The waste prop as one triangle, `width` mm across, on the ground; same at every level. */
function prop(width: number, material: MeshStandardNodeMaterial): PropData {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([width / 2, 0, 0, -width / 2, 0, 0, 0, 0.5, 0], 3),
  );
  geometry.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2]);
  const lod = { geometry, triangles: 1 };
  return { lods: [lod, lod, lod], material, size: [width, 0.5, width] };
}

class FakeLoader {
  readonly retained = new Map<string, number>();
  readonly material = new MeshStandardNodeMaterial({ color: new Color(1, 1, 1) });
  #listener: ((handle: AssetHandle<'prop'>) => void) | null = null;

  get<I extends AssetId>(_id: I): AssetHandle<KindOf<I>> {
    return { status: 'placeholder', data: prop(1.6, this.material), version: 0 } as AssetHandle<
      KindOf<I>
    >;
  }

  onChange<I extends AssetId>(_id: I, callback: (handle: AssetHandle<KindOf<I>>) => void) {
    this.#listener = callback as (handle: AssetHandle<'prop'>) => void;
    return () => {
      this.#listener = null;
    };
  }

  retain(id: AssetId): void {
    this.retained.set(id, (this.retained.get(id) ?? 0) + 1);
  }

  release(id: AssetId): void {
    this.retained.set(id, (this.retained.get(id) ?? 0) - 1);
  }

  deliver(data: PropData): void {
    this.#listener?.({ status: 'ready', data, version: 1 });
  }
}

function setup() {
  const loader = new FakeLoader();
  const view = new MiddenView(loader as unknown as AssetLoader, heightAt, LAYOUT);
  return { loader, view };
}

function mesh(view: MiddenView): Mesh {
  const found = view.object.children[0];
  if (!found) throw new Error('a mesh expected');
  return found as Mesh;
}

const triangles = (m: Mesh) => (m.geometry.getIndex()?.count ?? 0) / 3;

describe('MiddenView', () => {
  it('shows a waste piece per half mg on the midden, up to the limit', () => {
    const { loader, view } = setup();
    expect(loader.retained.get('waste')).toBe(1);
    view.sync(null);
    expect(view.count).toBe(0);
    expect(mesh(view).visible).toBe(false);
    view.sync(waste(0.4));
    expect(view.count).toBe(0);
    view.sync(waste(3.2));
    expect(view.count).toBe(6);
    expect(mesh(view).visible).toBe(true);
    expect(triangles(mesh(view))).toBe(6);
    expect(mesh(view).material).toBe(loader.material);
    view.sync(waste(1_000));
    expect(view.count).toBe(LAYOUT.maxPieces);
    view.dispose();
    expect(loader.retained.get('waste')).toBe(0);
  });

  it('lays the pile on the midden’s ground, and rebuilds only when it grows', () => {
    const { view } = setup();
    view.sync(waste(10));
    const geometry = mesh(view).geometry;
    const position = geometry.getAttribute('position');
    for (let v = 0; v < position.count; v++) {
      const x = position.getX(v);
      const z = position.getZ(v);
      expect(Math.hypot(x - LAYOUT.x, z - LAYOUT.z)).toBeLessThan(LAYOUT.radiusMm);
      expect(position.getY(v)).toBeGreaterThanOrEqual(heightAt(x, z) - 0.2);
    }
    view.sync(waste(10.2));
    expect(mesh(view).geometry).toBe(geometry);
    view.sync(waste(11));
    expect(mesh(view).geometry).not.toBe(geometry);
    view.dispose();
  });

  it('swaps in the real model when it arrives, keeping the pile', () => {
    const { loader, view } = setup();
    view.sync(waste(2));
    const material = new MeshStandardNodeMaterial({ color: new Color(0.3, 0.2, 0.1) });
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new Float32BufferAttribute([1, 0, 0, -1, 0, 0, 0, 0.5, 1, 0, 0.5, -1], 3),
    );
    quad.setIndex([0, 1, 2, 0, 3, 1]);
    const lod = { geometry: quad, triangles: 2 };
    loader.deliver({ lods: [lod, lod, lod], material, size: [2, 0.5, 2] });
    expect(view.count).toBe(4);
    expect(triangles(mesh(view))).toBe(8);
    expect(mesh(view).material).toBe(material);
    view.dispose();
  });
});
