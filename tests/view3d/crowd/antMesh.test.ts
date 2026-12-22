import { ANT_BUILDS } from '@view3d/crowd/antBuilds';
import { ANT_PARTS } from '@view3d/crowd/antColors';
import { ANT_DETAILS, buildAntMesh } from '@view3d/crowd/antMesh';
import { type AntRest, TIP_BONES } from '@view3d/crowd/antRest';
import { ANT_BONES, boneIndex } from '@view3d/crowd/antRig';
import type { CrowdMeshData } from '@view3d/crowd/crowdMesh';
import { PLACEHOLDER_JOINTS } from '@view3d/crowd/placeholderAnt';
import { describe, expect, it } from 'vitest';

const FEET = { front: 1.2, mid: 0.15, hind: -1.05 } as const;
const REST: AntRest = {
  joints: PLACEHOLDER_JOINTS,
  tips: Object.fromEntries(
    TIP_BONES.map((name) => {
      const sign = name.endsWith('.L') ? 1 : -1;
      const pair = name.split('_')[1] as keyof typeof FEET;
      return [name, name.startsWith('leg') ? [1.45 * sign, 0, FEET[pair]] : [sign, 0.7, 2.5]];
    }),
  ) as unknown as AntRest['tips'],
};
const levels = ANT_DETAILS.map((_, level) => buildAntMesh(REST, ANT_BUILDS.ant_worker, level));

function lowest(mesh: CrowdMeshData, bone: number): readonly number[] {
  let best = [0, Number.POSITIVE_INFINITY, 0];
  for (let v = 0; v < mesh.bonePart.length / 2; v++) {
    const y = mesh.positions[3 * v + 1] ?? 0;
    if (mesh.bonePart[2 * v] !== bone || y >= (best[1] ?? 0)) continue;
    best = [mesh.positions[3 * v] ?? 0, y, mesh.positions[3 * v + 2] ?? 0];
  }
  return best;
}

describe('the realistic ant (MR-03)', () => {
  it('has four levels within their triangle budgets', () => {
    const counts = levels.map((mesh) => mesh.triangleCount);
    expect(counts[0]).toBeLessThan(45_000);
    expect(counts[1]).toBeLessThan(8_500);
    expect(counts[2]).toBeLessThan(1_800);
    expect(counts[3]).toBeLessThan(420);
  });

  it('stands on the feet its clips were made with, at every level', () => {
    for (const mesh of levels) {
      for (const name of TIP_BONES) {
        if (!name.startsWith('leg')) continue;
        const [x = 0, y = 0, z = 0] = lowest(mesh, boneIndex(name));
        const [fx, fy, fz] = REST.tips[name];
        expect(Math.hypot(x - fx, y - fy, z - fz), name).toBeLessThan(0.12);
      }
    }
  });

  it('gives every vertex one bone and one part, and every triangle one of each', () => {
    for (const { bonePart, index = new Uint32Array() } of levels) {
      for (let i = 0; i < index.length; i += 3) {
        const at = (k: number) => 2 * (index[i + k] ?? 0);
        for (const k of [1, 2]) {
          expect(bonePart[at(k)]).toBe(bonePart[at(0)]);
          expect(bonePart[at(k) + 1]).toBe(bonePart[at(0) + 1]);
        }
      }
      for (let v = 0; v < bonePart.length; v += 2) {
        expect(bonePart[v]).toBeLessThan(ANT_BONES.length);
        expect(bonePart[v + 1]).toBeLessThan(ANT_PARTS.length);
      }
    }
  });
});
