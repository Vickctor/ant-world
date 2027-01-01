import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import type { AssetId } from '@view3d/assets/AssetLoader';
import type { AssetSource } from '@view3d/assets/AssetSource';
import { extractCrowdLods, jointsOf } from '@view3d/assets/creatureGeometry';
import { GltfAssetLoader } from '@view3d/assets/GltfAssetLoader';
import { PlaceholderFactory } from '@view3d/assets/PlaceholderFactory';
import type { CreatureEntry, RuntimeManifest } from '@view3d/assets/RuntimeManifest';
import { antBuildOf } from '@view3d/crowd/antBuilds';
import { ANT_PARTS } from '@view3d/crowd/antColors';
import { ANT_DETAILS, buildAntMesh } from '@view3d/crowd/antMesh';
import { antRestOf } from '@view3d/crowd/antRest';
import type { CrowdMeshData } from '@view3d/crowd/crowdMesh';
import { createGltfLoader } from '@view3d/gfx/gltf';
import type { Object3D, Texture } from '@view3d/gfx/three';
import { beforeAll, describe, expect, it } from 'vitest';
import { bakeGlb, tableLayout } from '../../../tools/assets/bakeAnim.ts';
import { checkFeet } from '../../../tools/assets/creatureFeet.ts';
import { optimizeGlb } from '../../../tools/assets/optimize.ts';
import { assetPaths } from '../../../tools/assets/paths.ts';
import {
  readSourceManifest,
  type SourceCreatureItem,
} from '../../../tools/assets/sourceManifest.ts';

const paths = assetPaths();
const item = readSourceManifest(paths).assets.ant_worker?.items.ant_worker as
  | SourceCreatureItem
  | undefined;
const LODS = ['ant_worker_LOD0', 'ant_worker_LOD1', 'ant_worker_LOD2'];

async function parse(bytes: Uint8Array): Promise<Object3D> {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return (await createGltfLoader().parseAsync(buffer as ArrayBuffer, '')).scene;
}

function mean(mesh: CrowdMeshData): number[] {
  const sum = [0, 0, 0];
  for (let i = 0; i < mesh.positions.length; i++) {
    sum[i % 3] = (sum[i % 3] ?? 0) + (mesh.positions[i] ?? 0);
  }
  return sum.map((v) => v / (mesh.positions.length / 3));
}

function bounds(mesh: CrowdMeshData): { min: number[]; max: number[] } {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.positions.length; i++) {
    const axis = i % 3;
    min[axis] = Math.min(min[axis] ?? 0, mesh.positions[i] ?? 0);
    max[axis] = Math.max(max[axis] ?? 0, mesh.positions[i] ?? 0);
  }
  return { min, max };
}

/**
 * The committed ant through the optimizer (phase 2) and the game's loader: the crowd meshes
 * come out in plain millimetres, on the ground, with valid bone rows and body parts, whether
 * read from the raw .glb or from the quantised runtime one.
 */
describe('the ant in the game', () => {
  let raw: CrowdMeshData[];
  let runtime: CrowdMeshData[];
  let optimized: Uint8Array;
  let table: Uint8Array;

  beforeAll(async () => {
    if (!item) throw new Error('ant_worker is missing from the manifest');
    const rawBytes = new Uint8Array(readFileSync(join(paths.raw, 'ant_worker.glb')));
    optimized = await optimizeGlb(rawBytes);
    table = await bakeGlb(rawBytes, item.bones, item.clips);
    raw = extractCrowdLods(await parse(rawBytes), LODS, item.bones);
    runtime = extractCrowdLods(await parse(optimized), LODS, item.bones);
  });

  it('keeps every triangle of every level', () => {
    expect(runtime.map((mesh) => mesh.triangleCount)).toEqual(item?.triangles);
    expect(raw.map((mesh) => mesh.triangleCount)).toEqual(item?.triangles);
  });

  it('lands the quantised mesh where the raw one is (within 0.01 mm)', () => {
    // The optimizer reorders vertices, so compare what does not depend on their order.
    runtime.forEach((mesh, level) => {
      const reference = raw[level] as CrowdMeshData;
      const a = bounds(mesh);
      const b = bounds(reference);
      [...a.min, ...a.max].forEach((v, i) => {
        expect(Math.abs(v - ([...b.min, ...b.max][i] ?? 0))).toBeLessThan(0.01);
      });
      mean(mesh).forEach((v, axis) => {
        expect(Math.abs(v - (mean(reference)[axis] ?? 0))).toBeLessThan(0.01);
      });
    });
  });

  it('stands on the ground, facing +z, at the manifest’s size', () => {
    const { min, max } = bounds(runtime[0] as CrowdMeshData);
    const size = max.map((v, axis) => v - (min[axis] ?? 0));
    expect(min[1]).toBeCloseTo(0, 1);
    size.forEach((v, axis) => {
      expect(v).toBeCloseTo(item?.placeholder.size[axis] ?? 0, 1);
    });
    // The head (−y in Blender) is at +z in glTF: the front of the body reaches further.
    expect(max[2]).toBeGreaterThan(-(min[2] ?? 0));
  });

  it('gives every corner a contract bone and a body part; the eyes are their own part', () => {
    for (const mesh of runtime) {
      for (let i = 0; i < mesh.bonePart.length; i += 2) {
        const bone = mesh.bonePart[i] ?? -1;
        const part = mesh.bonePart[i + 1] ?? -1;
        expect(bone >= 0 && bone < (item?.bones.length ?? 0)).toBe(true);
        expect(part >= 0 && part < ANT_PARTS.length).toBe(true);
      }
    }
    const parts = new Set<number>();
    const lod0 = runtime[0] as CrowdMeshData;
    for (let i = 1; i < lod0.bonePart.length; i += 2) parts.add(lod0.bonePart[i] ?? -1);
    expect(parts.has(ANT_PARTS.indexOf('eye'))).toBe(true);
    expect(parts.has(ANT_PARTS.indexOf('limb'))).toBe(true);
  });

  it('loads through the GltfAssetLoader: four levels built on its skeleton, the bone table and the clips', async () => {
    if (!item) throw new Error('ant_worker is missing from the manifest');
    const layout = tableLayout(item.clips);
    const entry: CreatureEntry = {
      kind: 'creature',
      url: 'models/ant_worker.glb',
      animation: 'anim/ant_worker.bin',
      lods: LODS,
      triangles: item.triangles,
      bones: item.bones,
      sockets: item.sockets,
      table: { width: layout.width, height: layout.height, fps: layout.fps },
      clips: layout.clips,
      strideLength: item.strideLength,
      feet: item.feet,
      placeholder: item.placeholder,
    };
    const manifest: RuntimeManifest = { version: 1, assets: { ant_worker: entry }, groups: {} };
    const source: AssetSource = {
      manifest: () => Promise.resolve(manifest),
      model: () => parse(optimized),
      texture: (): Promise<Texture> => Promise.reject(new Error('no textures here')),
      binary: () => Promise.resolve(Uint8Array.from(table).buffer),
    };
    const loader = new GltfAssetLoader(manifest, source, new PlaceholderFactory());
    const id = 'ant_worker' as AssetId<'creature'>;
    await loader.preload([id]);
    const handle = loader.get(id);
    expect(handle.status).toBe('ready');
    // An ant's shape is the game's own (MR-03); the file gives the skeleton and the clips.
    const triangles = handle.data.lods.map((mesh) => mesh.triangleCount);
    expect(triangles).toHaveLength(ANT_DETAILS.length);
    expect(triangles).toEqual([...triangles].sort((a, b) => b - a));
    expect([handle.data.boneTable.image.width, handle.data.boneTable.image.height]).toEqual([
      layout.width,
      layout.height,
    ]);
    // Every clip the game asks for, by its code (ANT_CLIPS), straight from the bone table; a
    // worker cannot lay, so she stands for it (M2-01). Then a body's (M2-03); rolled up
    // (MS-08) only the caterpillar lies, so she rests; then her meals outside (M8-19) and her fights; only the prey struggles (M8-26).
    expect(handle.data.animation.clips).toEqual(
      // biome-ignore format: a list
      ['idle', 'walk', 'carry_walk', 'feed', 'tend', 'rest', 'idle', 'dead', 'rest', 'bite', 'drink', 'fight', 'idle'].map(
        (name) => layout.clips[name],
      ),
    );
    expect(handle.data.animation.strideMm).toBe(item.strideLength);
    loader.dispose();
  });
});

/** The lowest point of every leg, as the manifest gives them for the recipe's own mesh. */
function feetOf(mesh: CrowdMeshData, bones: readonly string[]): Record<string, number[]> {
  const feet: Record<string, number[]> = {};
  for (let v = 0; v < mesh.bonePart.length / 2; v++) {
    const bone = bones[mesh.bonePart[v * 2] ?? -1] ?? '';
    const at = [0, 1, 2].map((axis) => mesh.positions[v * 3 + axis] ?? 0);
    if (bone.includes('_tibia.') && (at[1] ?? 0) < (feet[bone]?.[1] ?? 9)) feet[bone] = at;
  }
  return feet;
}

/** The recipes' own check, with the game's feet: no step slips more than 2% of a stride. */
describe.each(['ant_worker', 'ant_queen'])('the feet of %s in every clip (MR-03)', (id) => {
  it('stay where they were put down, at every level of detail', async () => {
    const source = readSourceManifest(paths).assets[id]?.items[id] as SourceCreatureItem;
    const bytes = new Uint8Array(readFileSync(join(paths.raw, `${id}.glb`)));
    const scene = await parse(bytes);
    const [lod0] = extractCrowdLods(scene, [`${id}_LOD0`], source.bones);
    const build = antBuildOf(id);
    if (!lod0 || !build) throw new Error(`${id} is no ant`);
    const rest = antRestOf(jointsOf(scene), lod0, source.feet);
    const document = await new NodeIO().readBinary(bytes);
    ANT_DETAILS.forEach((_, level) => {
      const feet = feetOf(buildAntMesh(rest, build, level), source.bones);
      expect(Object.keys(feet)).toHaveLength(6);
      const item = { ...source, feet } as unknown as SourceCreatureItem;
      expect(checkFeet(document, id, item), `level ${level}`).toEqual([]);
    });
  });
});
