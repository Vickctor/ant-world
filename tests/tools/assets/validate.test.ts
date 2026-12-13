import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document, type Material, NodeIO } from '@gltf-transform/core';
import { ANT_BONES } from '@view3d/crowd/antRig';
import { describe, expect, it } from 'vitest';
import { assetPaths } from '../../../tools/assets/paths.ts';
import {
  readSourceManifest,
  type SourceCreatureItem,
  type SourcePropItem,
} from '../../../tools/assets/sourceManifest.ts';
import {
  pngSize,
  validateCreatureDocument,
  validatePropDocument,
  webpSize,
} from '../../../tools/assets/validate.ts';

const TRIANGLES = [4, 2, 1] as const;

function item(triangles: readonly number[] = TRIANGLES): SourcePropItem {
  return {
    kind: 'prop',
    label: 'próba',
    triangles,
    placeholder: { shape: 'box', size: [2, 1, 2], color: '#808080' },
  };
}

/** A prop of `count` triangles per LOD: a fan on the ground, 2 mm wide, 1 mm high. */
function addProp(document: Document, id: string, material: Material, counts = TRIANGLES): void {
  const buffer = document.getRoot().listBuffers()[0] ?? document.createBuffer();
  const scene = document.getRoot().listScenes()[0] ?? document.createScene();
  counts.forEach((count, level) => {
    const positions: number[] = [];
    for (let t = 0; t < count; t++) {
      const a = (t / count) * Math.PI * 2;
      const b = ((t + 1) / count) * Math.PI * 2;
      positions.push(0, 1, 0, Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b));
    }
    const vertices = positions.length / 3;
    const accessor = (type: 'VEC2' | 'VEC3', array: Float32Array<ArrayBuffer>) =>
      document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const primitive = document
      .createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(positions)))
      .setAttribute('NORMAL', accessor('VEC3', new Float32Array(vertices * 3).fill(0.5)))
      .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(vertices * 2).fill(0.5)))
      .setIndices(
        document
          .createAccessor()
          .setType('SCALAR')
          .setArray(new Uint16Array(Array.from({ length: vertices }, (_, i) => i)))
          .setBuffer(buffer),
      )
      .setMaterial(material);
    const mesh = document.createMesh(`${id}_LOD${level}`).addPrimitive(primitive);
    scene.addChild(document.createNode(`${id}_LOD${level}`).setMesh(mesh));
  });
}

function validProps(): Document {
  const document = new Document();
  const palette = document.createMaterial('palette');
  addProp(document, 'seed', palette);
  addProp(document, 'stone', palette);
  return document;
}

const ITEMS: [string, SourcePropItem][] = [
  ['seed', item()],
  ['stone', item()],
];

function node(document: Document, name: string) {
  const found = document
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === name);
  if (!found) throw new Error(`no node ${name}`);
  return found;
}

describe('validatePropDocument', () => {
  it('accepts props that follow the contract', () => {
    expect(validatePropDocument(validProps(), 'food', ITEMS)).toEqual([]);
  });

  it('names a missing LOD and an unexpected node', () => {
    const document = validProps();
    node(document, 'stone_LOD2').dispose();
    document.getRoot().listScenes()[0]?.addChild(document.createNode('Camera'));
    const problems = validatePropDocument(document, 'food', ITEMS);
    expect(problems).toContain('stone_LOD2: hiányzik a .glb-ből');
    expect(problems).toContain('food: váratlan csomópont a .glb-ben: Camera');
  });

  it('rejects a moved node, an origin off the ground and a wrong scale', () => {
    const document = validProps();
    node(document, 'seed_LOD0').setTranslation([0, 0.5, 0]);
    node(document, 'seed_LOD1').setScale([1000, 1000, 1000]);
    const positions = node(document, 'stone_LOD0').getMesh()?.listPrimitives()[0];
    const array = positions?.getAttribute('POSITION')?.getArray();
    if (array) for (let i = 1; i < array.length; i += 3) array[i] = (array[i] ?? 0) + 0.3;
    const problems = validatePropDocument(document, 'food', ITEMS);
    expect(problems).toContain('seed_LOD0: a csomópont transzformációja nem egységnyi');
    expect(problems).toContain('seed_LOD1: a csomópont transzformációja nem egységnyi');
    expect(problems).toContain('stone_LOD0: az origó nem a talajon van (legalsó y = 0.300)');
  });

  it('checks the size range (1 unit = 1 mm)', () => {
    const document = validProps();
    const primitive = node(document, 'seed_LOD0').getMesh()?.listPrimitives()[0];
    const array = primitive?.getAttribute('POSITION')?.getArray();
    if (array) for (let i = 0; i < array.length; i++) array[i] = (array[i] ?? 0) * 1000;
    expect(validatePropDocument(document, 'food', ITEMS)).toContain(
      'seed_LOD0: 2000.00 mm széles; 1 egység = 1 mm, 0.2–120 mm várható',
    );
  });

  it('wants the palette material and every attribute', () => {
    const document = validProps();
    const primitive = node(document, 'seed_LOD0').getMesh()?.listPrimitives()[0];
    primitive?.setMaterial(document.createMaterial('Material.001'));
    primitive?.setAttribute('TEXCOORD_0', null);
    const problems = validatePropDocument(document, 'food', ITEMS);
    expect(problems).toContain("seed_LOD0: anyaga 'Material.001', 'palette' kell");
    expect(problems).toContain('seed_LOD0: hiányzik a TEXCOORD_0 attribútum');
  });

  it('compares triangle counts with the manifest and wants simpler LODs', () => {
    const document = new Document();
    addProp(document, 'seed', document.createMaterial('palette'), [2, 2, 1] as never);
    const problems = validatePropDocument(document, 'food', [['seed', item()]]);
    expect(problems).toContain('seed: háromszögszám 2/2/1, a manifest szerint 4/2/1');
    expect(problems).toContain('seed: a LOD1 nem egyszerűbb, mint a LOD0');
  });

  it('forbids embedded images and animations in props', () => {
    const document = validProps();
    document.createTexture('palette').setImage(new Uint8Array(8)).setMimeType('image/png');
    document.createAnimation('spin');
    const problems = validatePropDocument(document, 'food', ITEMS);
    expect(problems).toContain('food: a .glb nem tartalmazhat képet (a palettát a játék adja)');
    expect(problems).toContain('food: a kellékeknek nincs animációjuk');
  });
});

describe('pngSize', () => {
  it('reads the committed palette as 128 × 128', () => {
    const bytes = readFileSync(join(assetPaths().raw, 'palette.png'));
    expect(pngSize(bytes)).toEqual([128, 128]);
  });

  it('returns null for anything else', () => {
    expect(pngSize(new Uint8Array(32))).toBeNull();
    expect(pngSize(new TextEncoder().encode('{"not": "a png"}'))).toBeNull();
  });
});

describe('webpSize', () => {
  it('reads the committed garden backdrop as 1024 × 512', () => {
    const bytes = readFileSync(join(assetPaths().raw, 'garden_backdrop.webp'));
    expect(webpSize(bytes)).toEqual([1024, 512]);
  });

  it('returns null for anything else', () => {
    expect(webpSize(readFileSync(join(assetPaths().raw, 'palette.png')))).toBeNull();
    expect(webpSize(new Uint8Array(64))).toBeNull();
  });
});

describe('validateCreatureDocument', () => {
  const paths = assetPaths();
  const item = readSourceManifest(paths).assets.ant_worker?.items.ant_worker as SourceCreatureItem;
  const glb = new Uint8Array(readFileSync(join(paths.raw, 'ant_worker.glb')));
  const ant = () => new NodeIO().readBinary(glb);

  it('accepts the committed ant, whose skeleton is the game’s contract', async () => {
    expect(item.bones).toEqual([...ANT_BONES]);
    expect(validateCreatureDocument(await ant(), 'ant_worker', item)).toEqual([]);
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
