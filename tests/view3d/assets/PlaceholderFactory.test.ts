import { PlaceholderFactory, UNKNOWN_PLACEHOLDER } from '@view3d/assets/PlaceholderFactory';
import type { DataTexture, MeshStandardNodeMaterial } from '@view3d/gfx/three';
import { NoColorSpace, RepeatWrapping } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

describe('PlaceholderFactory', () => {
  it('builds a stand-in of the given size that rests on the ground', () => {
    const factory = new PlaceholderFactory();
    for (const shape of ['box', 'ellipsoid'] as const) {
      const prop = factory.prop(shape, { shape, size: [3, 1.5, 2], color: '#e3a133' });
      const geometry = prop.lods[0]?.geometry;
      geometry?.computeBoundingBox();
      const box = geometry?.boundingBox;
      expect(box?.min.y).toBeCloseTo(0, 6);
      expect(box?.max.y).toBeCloseTo(1.5, 6);
      // A low-poly ellipsoid stays within its nominal size and fills most of it.
      const width = (box?.max.x ?? 0) - (box?.min.x ?? 0);
      const depth = (box?.max.z ?? 0) - (box?.min.z ?? 0);
      expect(width).toBeLessThanOrEqual(3 + 1e-6);
      expect(width).toBeGreaterThan(3 * 0.9);
      expect(depth).toBeLessThanOrEqual(2 + 1e-6);
      expect(depth).toBeGreaterThan(2 * 0.9);
      expect(prop.size).toEqual([3, 1.5, 2]);
      expect(prop.lods).toHaveLength(3);
      expect(prop.lods[0]?.triangles).toBeGreaterThan(0);
    }
  });

  it('uses the manifest colour and shares one material per colour', () => {
    const factory = new PlaceholderFactory();
    const a = factory.prop('a', { shape: 'box', size: [1, 1, 1], color: '#e3a133' });
    const b = factory.prop('b', { shape: 'ellipsoid', size: [2, 1, 2], color: '#e3a133' });
    const material = a.material as MeshStandardNodeMaterial;
    expect(material.color.getHexString()).toBe('e3a133');
    expect(b.material).toBe(a.material);
    expect(factory.prop('a', UNKNOWN_PLACEHOLDER)).toBe(a);
  });

  it('makes solid textures in the sRGB colour they name', () => {
    const factory = new PlaceholderFactory();
    const texture = factory.texture('#808080') as DataTexture;
    expect(Array.from(texture.image.data as Uint8Array)).toEqual([128, 128, 128, 255]);
    expect(factory.texture('#808080')).toBe(texture);
  });

  it('frees everything it made on dispose', () => {
    const factory = new PlaceholderFactory();
    const prop = factory.prop('a', UNKNOWN_PLACEHOLDER);
    const texture = factory.texture('#bdbdbd');
    const freed: string[] = [];
    prop.lods[0]?.geometry.addEventListener('dispose', () => freed.push('geometry'));
    prop.material.addEventListener('dispose', () => freed.push('material'));
    texture.addEventListener('dispose', () => freed.push('texture'));
    factory.dispose();
    expect(freed.sort()).toEqual(['geometry', 'material', 'texture']);
    expect(factory.prop('a', UNKNOWN_PLACEHOLDER)).not.toBe(prop);
  });

  it('gives every scan a stand-in of its own, repeating like the scan', () => {
    const factory = new PlaceholderFactory();
    const soil = factory.scan('soil_normal', '#8080ff', true);
    expect(factory.scan('soil_normal', '#8080ff', true)).toBe(soil);
    expect(factory.scan('forest_normal', '#8080ff', true)).not.toBe(soil);
    expect(soil.wrapS).toBe(RepeatWrapping);
    expect(soil.colorSpace).toBe(NoColorSpace);
  });
});
