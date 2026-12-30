import { FOOD_MODELS } from '@application/foodModels';
import type { FoodInfo, FoodItemInfo } from '@application/SimulationPort';
import type {
  AssetHandle,
  AssetId,
  AssetLoader,
  KindOf,
  PropData,
} from '@view3d/assets/AssetLoader';
import { FoodView } from '@view3d/garden/FoodView';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  type Mesh,
  MeshStandardNodeMaterial,
} from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

/** Every prop is one triangle, 4 mm across, until `deliver` swaps in a bigger one. */
class FakeLoader {
  readonly retained = new Map<string, number>();
  readonly #listeners = new Map<string, (handle: AssetHandle<'prop'>) => void>();
  readonly material = new MeshStandardNodeMaterial({ color: new Color(1, 1, 1) });

  get<I extends AssetId>(_id: I): AssetHandle<KindOf<I>> {
    return { status: 'placeholder', data: prop(4, this.material), version: 0 } as AssetHandle<
      KindOf<I>
    >;
  }

  onChange<I extends AssetId>(id: I, callback: (handle: AssetHandle<KindOf<I>>) => void) {
    this.#listeners.set(id, callback as (handle: AssetHandle<'prop'>) => void);
    return () => this.#listeners.delete(id);
  }

  retain(id: AssetId): void {
    this.retained.set(id, (this.retained.get(id) ?? 0) + 1);
  }

  release(id: AssetId): void {
    this.retained.set(id, (this.retained.get(id) ?? 0) - 1);
  }

  preload(): Promise<void> {
    return Promise.resolve();
  }

  deliver(id: AssetId<'prop'>, data: PropData): void {
    this.#listeners.get(id)?.({ status: 'ready', data, version: 1 });
  }
}

function prop(width: number, material: MeshStandardNodeMaterial): PropData {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([width / 2, 0, 0, -width / 2, 0, 0, 0, 1, 0], 3),
  );
  geometry.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2]);
  return { lods: [{ geometry, triangles: 1 }], material, size: [width, 1, width] };
}

function item(id: number, changes: Partial<FoodItemInfo> = {}): FoodItemInfo {
  return {
    id,
    kind: 'biscuit',
    scale: 1,
    x: 0,
    z: 0,
    yaw: 0,
    spoiled: false,
    rotting: false,
    left: 1,
    size: 1,
    ...changes,
  };
}

function meshes(view: FoodView, id: string): { fresh: Mesh; spoiled: Mesh } {
  const find = (name: string) => view.object.getObjectByName(name) as Mesh;
  return { fresh: find(`${id} fresh`), spoiled: find(`${id} spoiled`) };
}

const triangles = (mesh: Mesh) => (mesh.geometry.getIndex()?.count ?? 0) / 3;

describe('FoodView', () => {
  it('bakes every piece of a kind into one mesh, fresh and spoiled apart, on the ground', () => {
    const loader = new FakeLoader();
    const view = new FoodView(loader as unknown as AssetLoader, (x) => x / 10);
    const food: FoodInfo = {
      version: 1,
      items: [
        item(8, { x: 20 }),
        item(16, { x: 40, scale: 1.3, size: 1.3 }),
        item(24, { spoiled: true }),
        item(32, { kind: 'apple' }),
      ],
    };
    view.sync(food);
    const biscuit = meshes(view, FOOD_MODELS.biscuit);
    expect(triangles(biscuit.fresh)).toBe(2);
    expect(triangles(biscuit.spoiled)).toBe(1);
    expect(triangles(meshes(view, FOOD_MODELS.apple).fresh)).toBe(1);
    expect(meshes(view, FOOD_MODELS.honeydew).fresh.visible).toBe(false);
    // Spoiled food is darker, in a material of its own.
    const tint = (biscuit.spoiled.material as MeshStandardNodeMaterial).color;
    expect(biscuit.spoiled.material).not.toBe(loader.material);
    expect(tint.r).toBeLessThan(1);
    // On the ground under it (the lowest of its footprint), a little sunk.
    const position = biscuit.fresh.geometry.getAttribute('position');
    expect(position.getY(0)).toBeLessThan(20 / 10);
    expect(position.getY(0)).toBeGreaterThan(20 / 10 - 1);
    expect(position.getX(3)).toBeCloseTo(40 + 2 * 1.3, 4);
    expect(view.count).toBe(4);
    view.dispose();
    expect([...loader.retained.values()].every((count) => count === 0)).toBe(true);
  });

  it('draws a piece as large as what is left of it', () => {
    const view = new FoodView(new FakeLoader() as unknown as AssetLoader, () => 0);
    const x = (size: number) => {
      view.sync({ version: size, items: [item(8, { x: 40, size })] });
      return meshes(view, FOOD_MODELS.biscuit).fresh.geometry.getAttribute('position').getX(0);
    };
    // The test model is 4 mm wide: its corner at half that, times the size.
    expect(x(1) - 40).toBeCloseTo(2, 4);
    expect(x(0.5) - 40).toBeCloseTo(1, 4);
    view.dispose();
  });

  it('lays a puddle on the ground, so that rising ground hides none of its shore (M8-19)', () => {
    const ground = (x: number) => x / 10;
    const view = new FoodView(new FakeLoader() as unknown as AssetLoader, ground);
    view.sync({
      version: 1,
      items: [item(8, { kind: 'puddle', x: 40 }), item(9, { kind: 'puddle' })],
    });
    const at = meshes(view, FOOD_MODELS.puddle).fresh.geometry.getAttribute('position');
    // The test model's two lower corners, 2 mm either side of the middle.
    for (const v of [0, 1, 3, 4]) {
      const above = at.getY(v) - ground(at.getX(v));
      expect(above).toBeGreaterThan(0);
      expect(above).toBeLessThan(0.3);
    }
    view.dispose();
  });

  it('rebuilds only when the food changes, or when a model arrives', () => {
    const loader = new FakeLoader();
    const view = new FoodView(loader as unknown as AssetLoader, () => 0);
    const food: FoodInfo = { version: 3, items: [item(8)] };
    view.sync(food);
    const { fresh } = meshes(view, FOOD_MODELS.biscuit);
    const geometry = fresh.geometry;
    view.sync(food);
    expect(fresh.geometry).toBe(geometry);
    // Another kind came: this one stays as it is.
    view.sync({ version: 3.5, items: [item(8), item(9, { kind: 'apple' })] });
    expect(fresh.geometry).toBe(geometry);
    expect(triangles(meshes(view, FOOD_MODELS.apple).fresh)).toBe(1);
    view.sync({ version: 4, items: [] });
    expect(fresh.visible).toBe(false);
    view.sync({ version: 5, items: [item(8)] });
    loader.deliver(FOOD_MODELS.biscuit, prop(10, loader.material));
    expect(fresh.geometry.getAttribute('position').getX(0)).toBeCloseTo(5, 6);
    view.sync(null);
    expect(view.count).toBe(0);
  });
});
