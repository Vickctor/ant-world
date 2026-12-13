import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { BONE_TABLE_BONES, TEXELS_PER_BONE } from '@view3d/crowd/antRig';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  bakeBoneTable,
  slerp,
  TABLE_FPS,
  TABLE_ROWS,
  tableLayout,
  toHalf,
  toHalfBytes,
} from '../../../tools/assets/bakeAnim.ts';
import { assetPaths } from '../../../tools/assets/paths.ts';
import {
  readSourceManifest,
  type SourceClip,
  type SourceCreatureItem,
} from '../../../tools/assets/sourceManifest.ts';

function clip(frames: number): SourceClip {
  return { frames, fps: 30, loop: true, minFeetDown: 3, footSlip: 0 };
}

describe('tableLayout', () => {
  it('places the clips one after the other, resampled to 60 Hz', () => {
    const layout = tableLayout({ idle: clip(60), walk: clip(24) });
    expect(TABLE_FPS).toBe(60);
    expect(layout).toEqual({
      width: 168,
      height: BONE_TABLE_BONES * TEXELS_PER_BONE,
      fps: 60,
      clips: { idle: { start: 0, frames: 120 }, walk: { start: 120, frames: 48 } },
    });
  });
});

describe('half floats', () => {
  it('encodes IEEE 754 binary16, rounding to nearest', () => {
    expect(toHalf(0)).toBe(0x0000);
    expect(toHalf(-0)).toBe(0x8000);
    expect(toHalf(1)).toBe(0x3c00);
    expect(toHalf(-2)).toBe(0xc000);
    expect(toHalf(0.5)).toBe(0x3800);
    expect(toHalf(0.1)).toBe(0x2e66);
    expect(toHalf(65504)).toBe(0x7bff);
    expect(toHalf(1e6)).toBe(0x7c00);
    expect(toHalf(2 ** -24)).toBe(0x0001);
    expect(toHalf(2 ** -30)).toBe(0x0000);
  });

  it('writes little-endian bytes', () => {
    expect([...toHalfBytes(new Float32Array([1, -2]))]).toEqual([0x00, 0x3c, 0x00, 0xc0]);
  });
});

describe('slerp', () => {
  const identity = [0, 0, 0, 1] as [number, number, number, number];
  const quarterZ = [0, 0, Math.SQRT1_2, Math.SQRT1_2] as [number, number, number, number];

  it('returns its ends at 0 and 1', () => {
    expect(slerp(identity, quarterZ, 0)).toEqual(identity);
    slerp(identity, quarterZ, 1).forEach((v, i) => {
      expect(v).toBeCloseTo(quarterZ[i] ?? 0, 12);
    });
  });

  it('turns at constant speed: halfway between 0° and 90° is 45°', () => {
    const half = slerp(identity, quarterZ, 0.5);
    expect(half[2]).toBeCloseTo(Math.sin(Math.PI / 8), 12);
    expect(half[3]).toBeCloseTo(Math.cos(Math.PI / 8), 12);
  });

  it('takes the short way round', () => {
    const flipped = quarterZ.map((v) => -v) as [number, number, number, number];
    const half = slerp(identity, flipped, 0.5);
    expect(Math.abs(half[3])).toBeCloseTo(Math.cos(Math.PI / 8), 12);
  });
});

describe('the committed ant’s bone table', () => {
  const paths = assetPaths();
  const item = readSourceManifest(paths).assets.ant_worker?.items.ant_worker as
    | SourceCreatureItem
    | undefined;
  if (!item) throw new Error('ant_worker is missing from the manifest');
  let table: ReturnType<typeof bakeBoneTable>;
  beforeAll(async () => {
    const document = await new NodeIO().readBinary(
      new Uint8Array(readFileSync(join(paths.raw, 'ant_worker.glb'))),
    );
    table = bakeBoneTable(document, item.bones, item.clips);
  });
  const texel = (row: number, x: number) =>
    Array.from(table.texels.subarray((row * table.width + x) * 4, (row * table.width + x) * 4 + 4));

  it('has the manifest’s layout', () => {
    expect(table.height).toBe(TABLE_ROWS);
    expect(table.width).toBe(tableLayout(item.clips).width);
    expect(table.texels.length).toBe(table.width * table.height * 4);
  });

  it('stores unit rotations in one hemisphere', () => {
    for (let bone = 0; bone < item.bones.length; bone++) {
      for (let x = 0; x < table.width; x++) {
        const [qx = 0, qy = 0, qz = 0, qw = 0] = texel(bone * TEXELS_PER_BONE, x);
        expect(Math.hypot(qx, qy, qz, qw)).toBeCloseTo(1, 5);
        expect(qw).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('leaves the spare bone slots at identity', () => {
    for (let bone = item.bones.length; bone < BONE_TABLE_BONES; bone++) {
      expect(texel(bone * TEXELS_PER_BONE, 0)).toEqual([0, 0, 0, 1]);
      expect(texel(bone * TEXELS_PER_BONE + 1, 0)).toEqual([0, 0, 0, 0]);
    }
  });

  it('loops: the step from the last frame back to the first is an ordinary step', () => {
    for (const placed of Object.values(table.clips)) {
      const first = placed.start;
      const last = placed.start + placed.frames - 1;
      for (let row = 0; row < item.bones.length * TEXELS_PER_BONE; row++) {
        const wrap = distance(texel(row, last), texel(row, first));
        let largest = 0;
        for (let x = first; x < last; x++) {
          largest = Math.max(largest, distance(texel(row, x), texel(row, x + 1)));
        }
        expect(wrap).toBeLessThanOrEqual(largest * 1.5 + 1e-6);
      }
    }
  });
});

function distance(a: readonly number[], b: readonly number[]): number {
  return Math.hypot(...a.map((v, i) => v - (b[i] ?? 0)));
}
