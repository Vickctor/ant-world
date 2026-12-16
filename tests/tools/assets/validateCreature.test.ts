import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ANT_BONES, CATERPILLAR_BONES } from '@view3d/crowd/antRig';
import { describe, expect, it } from 'vitest';
import { assetPaths } from '../../../tools/assets/paths.ts';
import {
  readSourceManifest,
  type SourceCreatureItem,
} from '../../../tools/assets/sourceManifest.ts';
import { validateCreatureDocument } from '../../../tools/assets/validateCreature.ts';

describe('validateCreatureDocument', () => {
  const paths = assetPaths();
  const item = readSourceManifest(paths).assets.ant_worker?.items.ant_worker as SourceCreatureItem;
  const glb = new Uint8Array(readFileSync(join(paths.raw, 'ant_worker.glb')));
  const ant = () => new NodeIO().readBinary(glb);

  it('accepts the committed ant, whose skeleton is the game’s contract', async () => {
    expect(item.bones).toEqual([...ANT_BONES]);
    expect(validateCreatureDocument(await ant(), 'ant_worker', item)).toEqual([]);
  });

  it('accepts the caterpillar’s own skeleton (MS-08)', async () => {
    const own = readSourceManifest(paths).assets.prey_caterpillar?.items
      .prey_caterpillar as SourceCreatureItem;
    expect(own.bones).toEqual([...CATERPILLAR_BONES]);
    const bytes = new Uint8Array(readFileSync(join(paths.raw, 'prey_caterpillar.glb')));
    const document = await new NodeIO().readBinary(bytes);
    expect(validateCreatureDocument(document, 'prey_caterpillar', own)).toEqual([]);
  });

  it('wants the required clips and the contract skeleton', async () => {
    const document = await ant();
    const walk = document
      .getRoot()
      .listAnimations()
      .find((a) => a.getName() === 'walk');
    walk?.dispose();
    const renamed = { ...item, bones: item.bones.map((b) => (b === 'head' ? 'skull' : b)) };
    const problems = validateCreatureDocument(document, 'ant_worker', renamed);
    expect(problems).toContain("ant_worker: hiányzik a kötelező 'walk' klip");
    expect(problems).toContain(
      'ant_worker: a csontlista eltér a szerződéstől (src/view3d/crowd/antRig.ts)',
    );
  });

  it('wants each level skinned and lighter than the one before', async () => {
    const document = await ant();
    const lod1 = document
      .getRoot()
      .listNodes()
      .find((n) => n.getName() === 'ant_worker_LOD1');
    lod1?.setSkin(null);
    const problems = validateCreatureDocument(document, 'ant_worker', {
      ...item,
      triangles: [1436, 380, 999],
    });
    expect(problems).toContain('ant_worker_LOD1: nincs csontvázhoz kötve');
    expect(problems.some((p) => p.startsWith('ant_worker: háromszögszám'))).toBe(true);
  });

  it('notices sliding feet when the walk is played faster than its stride', async () => {
    const problems = validateCreatureDocument(await ant(), 'ant_worker', {
      ...item,
      strideLength: item.strideLength * 1.5,
    });
    expect(problems.some((p) => p.includes('walk') && p.includes('csúsz'))).toBe(true);
  });
});
