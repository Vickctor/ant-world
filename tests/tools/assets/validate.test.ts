import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document, type Material } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { assetPaths } from '../../../tools/assets/paths.ts';
import type { SourcePropItem } from '../../../tools/assets/sourceManifest.ts';
import { pngSize, validatePropDocument } from '../../../tools/assets/validate.ts';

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
