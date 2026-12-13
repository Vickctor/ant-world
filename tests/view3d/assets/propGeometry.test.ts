import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { extractPropLods } from '@view3d/assets/propGeometry';
import { createGltfLoader } from '@view3d/gfx/gltf';
import type { Box3, Object3D } from '@view3d/gfx/three';
import { beforeAll, describe, expect, it } from 'vitest';
import { optimizeGlb } from '../../../tools/assets/optimize.ts';
import { assetPaths } from '../../../tools/assets/paths.ts';
import { readSourceManifest, type SourcePropItem } from '../../../tools/assets/sourceManifest.ts';

const paths = assetPaths();
const props = readSourceManifest(paths).assets.props;

async function parse(bytes: Uint8Array): Promise<Object3D> {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const gltf = await createGltfLoader().parseAsync(buffer as ArrayBuffer, '');
  return gltf.scene;
}

function lodNames(id: string): string[] {
  return [0, 1, 2].map((level) => `${id}_LOD${level}`);
}

function bounds(box: Box3 | null): number[] {
  if (!box) throw new Error('no bounding box');
  return [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
}

/**
 * The committed raw props through the optimizer (phase 2) and back through the game's loader:
 * quantisation and meshopt must not change the triangles, and the dequantised geometry must
 * land where the raw geometry is.
 */
describe('optimized props in the game', () => {
  let raw: Object3D;
  let optimized: Object3D;
  let optimizedBytes = 0;
  let rawBytes = 0;

  beforeAll(async () => {
    const file = props?.outputs.model;
    if (!file) throw new Error('props have no model output');
    const bytes = new Uint8Array(readFileSync(join(paths.src, file)));
    const smaller = await optimizeGlb(bytes);
    rawBytes = bytes.byteLength;
    optimizedBytes = smaller.byteLength;
    [raw, optimized] = await Promise.all([parse(bytes), parse(smaller)]);
  });

  const items = Object.entries(props?.items ?? {}).filter(
    (entry): entry is [string, SourcePropItem] => entry[1].kind === 'prop',
  );

  it('shrinks the file', () => {
    expect(optimizedBytes).toBeLessThan(rawBytes * 0.6);
  });

  it.each(items)('%s keeps its triangles, place and size', (id, item) => {
    const before = extractPropLods(raw, lodNames(id));
    const after = extractPropLods(optimized, lodNames(id));
    expect(after.map((lod) => lod.triangles)).toEqual(item.triangles);
    after.forEach((lod, level) => {
      const expected = bounds(before[level]?.geometry.boundingBox ?? null);
      const actual = bounds(lod.geometry.boundingBox);
      // 16-bit quantisation over a few millimetres: well under a hundredth of a millimetre.
      actual.forEach((value, i) => {
        expect(Math.abs(value - (expected[i] ?? 0))).toBeLessThan(0.01);
      });
      expect(lod.geometry.getAttribute('position').array).toBeInstanceOf(Float32Array);
    });
    const box = after[0]?.geometry.boundingBox;
    expect(box?.min.y ?? 1).toBeCloseTo(0, 2);
    const size = box ? [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z] : [];
    size.forEach((value, axis) => {
      expect(value).toBeCloseTo(item.placeholder.size[axis] ?? 0, 2);
    });
  });

  it('keeps UVs inside the palette', () => {
    for (const [id] of items) {
      for (const lod of extractPropLods(optimized, lodNames(id))) {
        const uv = lod.geometry.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) {
          expect(uv.getX(i)).toBeGreaterThan(0);
          expect(uv.getX(i)).toBeLessThan(1);
          expect(uv.getY(i)).toBeGreaterThan(0);
          expect(uv.getY(i)).toBeLessThan(1);
        }
      }
    }
  });

  it('names a missing node', () => {
    expect(() => extractPropLods(optimized, ['nothing_LOD0'])).toThrow('nothing_LOD0');
  });
});
