import { bakePlacements, type DecorPlacement } from '@view3d/garden/GardenDecorView';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';

/** One triangle, 10 mm across, its tip along +x. */
function triangle(): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([10, 0, 0, 0, 0, -5, 0, 2, 5], 3));
  geometry.setAttribute('normal', new Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
  geometry.setAttribute('uv', new Float32BufferAttribute([0.1, 0.2, 0.3, 0.4, 0.5, 0.6], 2));
  geometry.setIndex([0, 1, 2]);
  return geometry;
}

function placement(overrides: Partial<DecorPlacement>): DecorPlacement {
  return { id: 'stone_round', x: 0, y: 0, z: 0, yaw: 0, widthMm: null, scale: 1, ...overrides };
}

describe('bakePlacements', () => {
  it('copies the model to every placement in one indexed geometry', () => {
    const baked = bakePlacements(
      triangle(),
      [placement({ x: 100 }), placement({ x: -100, z: 50 })],
      10,
    );
    expect(baked.getAttribute('position').count).toBe(6);
    expect(Array.from(baked.getIndex()?.array ?? [])).toEqual([0, 1, 2, 3, 4, 5]);
    expect(baked.getAttribute('position').getX(3)).toBe(-90);
    expect(baked.getAttribute('position').getZ(3)).toBe(50);
    expect(baked.getAttribute('uv').getY(5)).toBeCloseTo(0.6, 6);
  });

  it('turns about y, lifts onto the ground and fits the footprint', () => {
    const baked = bakePlacements(
      triangle(),
      [placement({ yaw: Math.PI / 2, y: 3, widthMm: 20, scale: 1.5 })],
      10,
    );
    const position = baked.getAttribute('position');
    const normal = baked.getAttribute('normal');
    // The tip (10, 0, 0), scaled ×3, turned a quarter towards −z.
    expect(position.getX(0)).toBeCloseTo(0, 6);
    expect(position.getY(0)).toBeCloseTo(3, 6);
    expect(position.getZ(0)).toBeCloseTo(-30, 6);
    expect(position.getY(2)).toBeCloseTo(3 + 6, 6);
    expect(normal.getZ(0)).toBeCloseTo(-1, 6);
  });
});
