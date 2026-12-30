import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { extractCrowdLods, jointsOf } from '@view3d/assets/creatureGeometry';
import { antBuildOf } from '@view3d/crowd/antBuilds';
import { buildAntMesh } from '@view3d/crowd/antMesh';
import { antRestOf } from '@view3d/crowd/antRest';
import type { CrowdMeshData } from '@view3d/crowd/crowdMesh';
import { createGltfLoader } from '@view3d/gfx/gltf';
import { type BakedTable, bakeBoneTable } from '../../tools/assets/bakeAnim.ts';
import { assetPaths } from '../../tools/assets/paths.ts';
import { readSourceManifest, type SourceCreatureItem } from '../../tools/assets/sourceManifest.ts';

/** The game's own worker mesh and her baked clips, to see on the CPU where a pose puts her. */
export class PosedAnt {
  readonly #mesh: CrowdMeshData;
  readonly #table: BakedTable;
  readonly #bones: readonly string[];

  constructor(mesh: CrowdMeshData, table: BakedTable, bones: readonly string[]) {
    this.#mesh = mesh;
    this.#table = table;
    this.#bones = bones;
  }

  static async load(id = 'ant_worker'): Promise<PosedAnt> {
    const paths = assetPaths();
    const item = readSourceManifest(paths).assets[id]?.items[id] as SourceCreatureItem;
    const bytes = new Uint8Array(readFileSync(join(paths.raw, `${id}.glb`)));
    const scene = (await createGltfLoader().parseAsync(bytes.slice().buffer, '')).scene;
    const [lod0] = extractCrowdLods(scene, [`${id}_LOD0`], item.bones);
    const build = antBuildOf(id);
    if (!lod0 || !build) throw new Error(`${id} is no ant`);
    const mesh = buildAntMesh(antRestOf(jointsOf(scene), lod0, item.feet), build, 0);
    const document = await new NodeIO().readBinary(bytes);
    return new PosedAnt(mesh, bakeBoneTable(document, item.bones, item.clips), item.bones);
  }

  frames(clip: string): number {
    return this.#table.clips[clip]?.frames ?? 0;
  }

  /** The box of the parts on `bones` at `frame` of `clip` (mm; she looks along +z). */
  box(clip: string, frame: number, bones: readonly string[]): { min: number[]; max: number[] } {
    const x = (this.#table.clips[clip]?.start ?? 0) + frame;
    const wanted = new Set(bones.map((bone) => this.#bones.indexOf(bone)));
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    const { bonePart, positions } = this.#mesh;
    for (let v = 0; v < bonePart.length / 2; v++) {
      const bone = Math.round(bonePart[v * 2] ?? -1);
      if (!wanted.has(bone)) continue;
      const at = this.#moved(bone, x, positions.subarray(v * 3, v * 3 + 3));
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k] ?? 0, at[k] ?? 0);
        max[k] = Math.max(max[k] ?? 0, at[k] ?? 0);
      }
    }
    return { min, max };
  }

  /** `point` moved as `bone` moves it at column `x` of the table: turned, then shifted. */
  #moved(bone: number, x: number, point: Float32Array): number[] {
    const { texels, width } = this.#table;
    const q = (bone * 2 * width + x) * 4;
    const t = ((bone * 2 + 1) * width + x) * 4;
    const [qx = 0, qy = 0, qz = 0, qw = 1] = texels.subarray(q, q + 4);
    const [px = 0, py = 0, pz = 0] = point;
    const cx = 2 * (qy * pz - qz * py);
    const cy = 2 * (qz * px - qx * pz);
    const cz = 2 * (qx * py - qy * px);
    return [
      px + qw * cx + (qy * cz - qz * cy) + (texels[t] ?? 0),
      py + qw * cy + (qz * cx - qx * cz) + (texels[t + 1] ?? 0),
      pz + qw * cz + (qx * cy - qy * cx) + (texels[t + 2] ?? 0),
    ];
  }
}
