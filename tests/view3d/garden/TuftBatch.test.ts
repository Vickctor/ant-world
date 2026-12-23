import { buildGrassTuft } from '@view3d/garden/grassTuft';
import { TuftBatch } from '@view3d/garden/TuftBatch';
import { GrassMaterial } from '@view3d/gfx/materials/GrassMaterial';
import { describe, expect, it } from 'vitest';

describe('TuftBatch (MR-04)', () => {
  it('shows what was packed since `begin`, at its drawn size', () => {
    const batch = new TuftBatch(buildGrassTuft(3, 'near'), 4, new GrassMaterial());
    const source = Float32Array.from([1, 2, 3, 0.5, 1, 1.5, 0.2, 4]);
    batch.begin();
    batch.pack(source, 0, 0.8, 2);
    batch.show();
    expect(batch.count).toBe(1);
    expect(batch.triangleCount).toBe(3 * 5);
    expect(batch.object.visible).toBe(true);
    const size = batch.object.geometry.getAttribute('iTuftB');
    expect(size.getX(0)).toBeCloseTo(0.8, 5);
    expect(size.getY(0)).toBeCloseTo(3, 5);

    batch.begin();
    batch.show();
    expect(batch.object.visible).toBe(false);
    batch.dispose();
  });
});
