import { type LeafCard, PlantMesh } from '@app/scene/forest/undergrowth/PlantMesh';
import { describe, expect, it } from 'vitest';

const LEAF: LeafCard = {
  foot: [10, 2, -5],
  yaw: 0,
  pitch: 0,
  length: 20,
  width: 8,
  droop: 0,
  fold: 0,
  slot: 'plant_green',
  kind: 'oval',
  column: 0,
  pieces: 4,
};

describe('PlantMesh (MR-04)', () => {
  it('draws nothing when it got nothing', () => {
    expect(new PlantMesh().build()).toBeNull();
  });

  it('lays a leaf from its foot to its tip, facing up', () => {
    const mesh = new PlantMesh();
    mesh.leaf(LEAF);
    const made = mesh.build();
    made?.computeBoundingBox();
    expect(made?.boundingBox?.min.toArray()).toEqual([10, 2, -9]);
    expect(made?.boundingBox?.max.toArray()).toEqual([30, 2, -1]);
    expect(made?.getAttribute('normal').getY(0)).toBeCloseTo(1, 5);
    expect(made?.getIndex()?.count).toBe(4 * 4 * 3);
  });

  it('keeps every corner inside its palette cell, and none at the middle: that is a plain face', () => {
    const mesh = new PlantMesh();
    mesh.leaf({ ...LEAF, kind: 'moss', column: 3 });
    const uv = mesh.build()?.getAttribute('uv');
    for (let k = 0; k < (uv?.count ?? 0); k++) {
      const local = [((uv?.getX(k) ?? 0) * 16) % 1, ((uv?.getY(k) ?? 0) * 16) % 1] as const;
      expect(Math.hypot(local[0] - 0.5, local[1] - 0.5)).toBeGreaterThan(0.001);
      expect(local[0]).toBeGreaterThan(0.75);
      expect(local[1]).toBeGreaterThan(0.875);
    }
  });
});
