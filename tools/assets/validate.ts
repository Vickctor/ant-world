import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Document, NodeIO, type Primitive } from '@gltf-transform/core';
import type { AssetPaths } from './paths.ts';
import type { SourceAsset, SourcePropItem } from './sourceManifest.ts';

/** The contract of docs/ASSETS.md, checked on the raw output after export. */
export const CONTRACT = {
  lodCount: 3,
  material: 'palette',
  groundToleranceMm: 0.01,
  sizeRangeMm: [0.2, 120] as const,
  identityTolerance: 1e-6,
  paletteSizePx: 128,
} as const;

const PRIMITIVE_TRIANGLES = 4;
const REQUIRED_ATTRIBUTES = ['POSITION', 'NORMAL', 'TEXCOORD_0'] as const;

/** Problems with one asset's committed output, as readable lines; empty when all is well. */
export async function validateAsset(
  paths: AssetPaths,
  assetId: string,
  asset: SourceAsset,
): Promise<string[]> {
  const problems: string[] = [];
  for (const [role, file] of Object.entries(asset.outputs)) {
    if (!existsSync(join(paths.src, file))) {
      problems.push(`${assetId}: hiányzik a kimenet (${role}): assets-src/${file}`);
    }
  }
  if (problems.length > 0) {
    return problems;
  }
  const props = Object.entries(asset.items).filter(
    (entry): entry is [string, SourcePropItem] => entry[1].kind === 'prop',
  );
  if (props.length > 0) {
    const model = asset.outputs.model;
    if (!model) {
      return [`${assetId}: kellékei vannak, de nincs model kimenete`];
    }
    const document = await new NodeIO().read(join(paths.src, model));
    problems.push(...validatePropDocument(document, assetId, props));
  }
  for (const [itemId, item] of Object.entries(asset.items)) {
    if (item.kind === 'texture') {
      const file = asset.outputs[`texture:${itemId}`];
      problems.push(
        ...(file ? validatePng(join(paths.src, file), itemId) : [`${itemId}: nincs PNG kimenet`]),
      );
    }
  }
  return problems;
}

export function validatePropDocument(
  document: Document,
  assetId: string,
  props: readonly (readonly [string, SourcePropItem])[],
): string[] {
  const problems: string[] = [];
  const root = document.getRoot();
  const nodes = new Map(root.listNodes().map((node) => [node.getName(), node]));
  const expected = new Set<string>();

  if (root.listTextures().length > 0) {
    problems.push(`${assetId}: a .glb nem tartalmazhat képet (a palettát a játék adja)`);
  }
  if (root.listAnimations().length > 0) {
    problems.push(`${assetId}: a kellékeknek nincs animációjuk`);
  }

  for (const [itemId, item] of props) {
    const counts: number[] = [];
    for (let level = 0; level < CONTRACT.lodCount; level++) {
      const name = `${itemId}_LOD${level}`;
      expected.add(name);
      const node = nodes.get(name);
      const mesh = node?.getMesh();
      if (!node || !mesh) {
        problems.push(`${name}: hiányzik a .glb-ből`);
        continue;
      }
      if (!isIdentity(node.getTranslation(), node.getRotation(), node.getScale())) {
        problems.push(`${name}: a csomópont transzformációja nem egységnyi`);
      }
      let triangles = 0;
      let minY = Number.POSITIVE_INFINITY;
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (const primitive of mesh.listPrimitives()) {
        problems.push(...checkPrimitive(primitive, name));
        triangles += triangleCount(primitive);
        const position = primitive.getAttribute('POSITION');
        if (position) {
          const lo = position.getMin([]);
          const hi = position.getMax([]);
          for (let axis = 0; axis < 3; axis++) {
            min[axis] = Math.min(min[axis] ?? 0, lo[axis] ?? 0);
            max[axis] = Math.max(max[axis] ?? 0, hi[axis] ?? 0);
          }
          minY = Math.min(minY, lo[1] ?? 0);
        }
      }
      counts.push(triangles);
      if (Math.abs(minY) > CONTRACT.groundToleranceMm) {
        problems.push(`${name}: az origó nem a talajon van (legalsó y = ${minY.toFixed(3)})`);
      }
      const size = Math.max(...max.map((hi, axis) => hi - (min[axis] ?? 0)));
      const [low, high] = CONTRACT.sizeRangeMm;
      if (!(size >= low && size <= high)) {
        problems.push(
          `${name}: ${size.toFixed(2)} mm széles; 1 egység = 1 mm, ${low}–${high} mm várható`,
        );
      }
    }
    if (counts.length === CONTRACT.lodCount) {
      if (counts.join() !== item.triangles.join()) {
        problems.push(
          `${itemId}: háromszögszám ${counts.join('/')}, a manifest szerint ${item.triangles.join('/')}`,
        );
      }
      for (let level = 1; level < counts.length; level++) {
        if ((counts[level] ?? 0) >= (counts[level - 1] ?? 0)) {
          problems.push(`${itemId}: a LOD${level} nem egyszerűbb, mint a LOD${level - 1}`);
        }
      }
    }
  }
  for (const name of nodes.keys()) {
    if (!expected.has(name)) {
      problems.push(`${assetId}: váratlan csomópont a .glb-ben: ${name}`);
    }
  }
  return problems;
}

function checkPrimitive(primitive: Primitive, name: string): string[] {
  const problems: string[] = [];
  if (primitive.getMode() !== PRIMITIVE_TRIANGLES) {
    problems.push(`${name}: csak háromszöglista lehet`);
  }
  const material = primitive.getMaterial()?.getName();
  if (material !== CONTRACT.material) {
    problems.push(`${name}: anyaga '${material}', '${CONTRACT.material}' kell`);
  }
  for (const semantic of REQUIRED_ATTRIBUTES) {
    if (!primitive.getAttribute(semantic)) {
      problems.push(`${name}: hiányzik a ${semantic} attribútum`);
    }
  }
  return problems;
}

function triangleCount(primitive: Primitive): number {
  const indices = primitive.getIndices();
  const count = indices
    ? indices.getCount()
    : (primitive.getAttribute('POSITION')?.getCount() ?? 0);
  return count / 3;
}

function isIdentity(
  translation: readonly number[],
  rotation: readonly number[],
  scale: readonly number[],
): boolean {
  const near = (a: number | undefined, b: number): boolean =>
    Math.abs((a ?? Number.NaN) - b) <= CONTRACT.identityTolerance;
  return (
    translation.every((t) => near(t, 0)) &&
    near(rotation[0], 0) &&
    near(rotation[1], 0) &&
    near(rotation[2], 0) &&
    near(rotation[3], 1) &&
    scale.every((s) => near(s, 1))
  );
}

/** Reads the size from a PNG's IHDR chunk. */
export function pngSize(bytes: Uint8Array): readonly [number, number] | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || signature.some((b, i) => bytes[i] !== b)) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return [view.getUint32(16), view.getUint32(20)];
}

function validatePng(file: string, itemId: string): string[] {
  const size = pngSize(readFileSync(file));
  if (!size) {
    return [`${itemId}: nem PNG fájl`];
  }
  const [width, height] = size;
  const expected = CONTRACT.paletteSizePx;
  if (itemId === 'palette' && (width !== expected || height !== expected)) {
    return [`${itemId}: ${width} × ${height} px, ${expected} × ${expected} várható`];
  }
  return [];
}
