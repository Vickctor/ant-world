import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Document, NodeIO, type Primitive } from '@gltf-transform/core';
import { ANT_BONES } from '../../src/view3d/crowd/antRig.ts';
import { bakeBoneTable } from './bakeAnim.ts';
import type { AssetPaths } from './paths.ts';
import type { SourceAsset, SourceCreatureItem, SourcePropItem } from './sourceManifest.ts';

/** The contract of docs/ASSETS.md, checked on the raw output after export. */
export const CONTRACT = {
  lodCount: 3,
  material: 'palette',
  groundToleranceMm: 0.01,
  sizeRangeMm: [0.2, 120] as const,
  identityTolerance: 1e-6,
  paletteSizePx: 128,
  /** Rigged models (docs/ASSETS.md "A hangya"). */
  requiredClips: ['idle', 'walk', 'carry_walk', 'feed', 'tend', 'rest'],
  clipFps: 30,
  loopTolerance: 1e-4,
  footGroundMm: 0.01,
  minFeetDown: 3,
  maxFootSlip: 0.02,
} as const;

const PRIMITIVE_TRIANGLES = 4;
const REQUIRED_ATTRIBUTES = ['POSITION', 'NORMAL', 'TEXCOORD_0'] as const;

/** Problems with one asset's committed output, as readable lines; empty when all is well. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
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
  const creatures = Object.entries(asset.items).filter(
    (entry): entry is [string, SourceCreatureItem] => entry[1].kind === 'creature',
  );
  for (const [itemId, item] of creatures) {
    const model = asset.outputs.model;
    if (!model) {
      problems.push(`${itemId}: nincs model kimenete`);
      continue;
    }
    const document = await new NodeIO().read(join(paths.src, model));
    problems.push(...validateCreatureDocument(document, itemId, item));
  }
  for (const [itemId, item] of Object.entries(asset.items)) {
    if (item.kind === 'texture') {
      const file = asset.outputs[`texture:${itemId}`];
      problems.push(
        ...(file ? validateImage(join(paths.src, file), itemId) : [`${itemId}: nincs képkimenet`]),
      );
    }
  }
  return problems;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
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

/**
 * A rigged model's contract: the LOD nodes are skinned meshes on the contract skeleton, each
 * vertex follows one bone, sockets have no vertices, the required clips loop at 30 fps, and
 * played through the baked bone table at least three feet stay down and planted feet do not
 * slide (the same table the game draws with).
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
export function validateCreatureDocument(
  document: Document,
  itemId: string,
  item: SourceCreatureItem,
): string[] {
  const problems: string[] = [];
  const root = document.getRoot();
  if (root.listTextures().length > 0) {
    problems.push(`${itemId}: a .glb nem tartalmazhat képet (a palettát a játék adja)`);
  }
  if (item.bones.join() !== ANT_BONES.join()) {
    problems.push(`${itemId}: a csontlista eltér a szerződéstől (src/view3d/crowd/antRig.ts)`);
  }
  const skins = root.listSkins();
  const joints = skins[0]?.listJoints().map((joint) => joint.getName()) ?? [];
  if (skins.length !== 1) {
    problems.push(`${itemId}: pontosan egy csontváz (skin) kell, ${skins.length} van`);
  }
  const missingJoints = item.bones.filter((bone) => !joints.includes(bone));
  const extraJoints = joints.filter((joint) => !item.bones.includes(joint));
  if (missingJoints.length > 0 || extraJoints.length > 0) {
    problems.push(
      `${itemId}: a csontok eltérnek (hiányzik: ${missingJoints.join(', ') || '–'}; fölös: ${extraJoints.join(', ') || '–'})`,
    );
  }
  const nodes = new Map(root.listNodes().map((node) => [node.getName(), node]));
  const counts: number[] = [];
  for (let level = 0; level < CONTRACT.lodCount; level++) {
    const name = `${itemId}_LOD${level}`;
    const node = nodes.get(name);
    const mesh = node?.getMesh();
    if (!node || !mesh) {
      problems.push(`${name}: hiányzik a .glb-ből`);
      continue;
    }
    if (!node.getSkin()) {
      problems.push(`${name}: nincs csontvázhoz kötve`);
    }
    if (!isIdentity(node.getTranslation(), node.getRotation(), node.getScale())) {
      problems.push(`${name}: a csomópont transzformációja nem egységnyi`);
    }
    let triangles = 0;
    for (const primitive of mesh.listPrimitives()) {
      problems.push(...checkPrimitive(primitive, name));
      problems.push(...checkSkinning(primitive, name, joints, item.sockets));
      triangles += triangleCount(primitive);
    }
    counts.push(triangles);
  }
  if (counts.length === CONTRACT.lodCount && counts.join() !== item.triangles.join()) {
    problems.push(
      `${itemId}: háromszögszám ${counts.join('/')}, a manifest szerint ${item.triangles.join('/')}`,
    );
  }
  for (let level = 1; level < counts.length; level++) {
    if ((counts[level] ?? 0) >= (counts[level - 1] ?? 0)) {
      problems.push(`${itemId}: a LOD${level} nem egyszerűbb, mint a LOD${level - 1}`);
    }
  }

  const animations = new Map(root.listAnimations().map((a) => [a.getName(), a]));
  for (const clip of CONTRACT.requiredClips) {
    if (!animations.has(clip) || !item.clips[clip]) {
      problems.push(`${itemId}: hiányzik a kötelező '${clip}' klip`);
    }
  }
  for (const [name, clip] of Object.entries(item.clips)) {
    const animation = animations.get(name);
    if (!animation) continue;
    if (clip.fps !== CONTRACT.clipFps) {
      problems.push(`${name}: ${clip.fps} fps, ${CONTRACT.clipFps} kell`);
    }
    for (const channel of animation.listChannels()) {
      const input = channel.getSampler()?.getInput();
      const output = channel.getSampler()?.getOutput();
      if (!input || !output) continue;
      const keys = input.getCount();
      const duration = input.getMax([])[0] ?? 0;
      if (keys !== clip.frames + 1 || Math.abs(duration - clip.frames / clip.fps) > 1e-3) {
        problems.push(
          `${name}: ${keys} kulcskocka ${duration.toFixed(3)} s alatt, ${clip.frames + 1} kell 0..${clip.frames} képkockán`,
        );
        break;
      }
      const first = output.getElement(0, []);
      const last = output.getElement(keys - 1, []);
      const gap = Math.max(...first.map((v, i) => Math.abs(v - (last[i] ?? 0))));
      if (gap > CONTRACT.loopTolerance) {
        const target = channel.getTargetNode()?.getName();
        problems.push(
          `${name}: nem hurkolódik (${target} ${channel.getTargetPath()}: az utolsó kocka ${gap.toExponential(1)}-del eltér)`,
        );
        break;
      }
    }
  }
  if (problems.length === 0) {
    problems.push(...checkFeet(document, itemId, item));
  }
  return problems;
}

function checkSkinning(
  primitive: Primitive,
  name: string,
  joints: readonly string[],
  sockets: readonly string[],
): string[] {
  const indices = primitive.getAttribute('JOINTS_0');
  const weights = primitive.getAttribute('WEIGHTS_0');
  if (!indices || !weights) {
    return [`${name}: hiányzik a JOINTS_0 vagy a WEIGHTS_0 attribútum`];
  }
  if (primitive.getAttribute('JOINTS_1')) {
    return [`${name}: csúcsonként legfeljebb egy csont lehet (JOINTS_1 van)`];
  }
  let loose = 0;
  const used = new Set<string>();
  const joint: number[] = [];
  const weight: number[] = [];
  for (let i = 0; i < weights.getCount(); i++) {
    weights.getElement(i, weight);
    indices.getElement(i, joint);
    const nonzero = weight.filter((w) => w > 1e-6);
    if (nonzero.length !== 1 || Math.abs((nonzero[0] ?? 0) - 1) > 1e-3) {
      loose++;
      continue;
    }
    used.add(joints[joint[weight.indexOf(nonzero[0] ?? 0)] ?? -1] ?? '?');
  }
  const problems: string[] = [];
  if (loose > 0) {
    problems.push(`${name}: ${loose} csúcs nem pontosan egy csonthoz kötött, 1,0 súllyal`);
  }
  for (const socket of sockets) {
    if (used.has(socket)) {
      problems.push(`${name}: a ${socket} foglalatnak nem lehetnek csúcsai`);
    }
  }
  return problems;
}

/** Plays every clip through the baked table and follows the manifest's foot points. */
function checkFeet(document: Document, itemId: string, item: SourceCreatureItem): string[] {
  const table = bakeBoneTable(document, item.bones, item.clips);
  const feet = Object.entries(item.feet).map(([bone, point]) => ({
    row: item.bones.indexOf(bone),
    point,
  }));
  if (feet.length < CONTRACT.minFeetDown || feet.some((foot) => foot.row < 0)) {
    return [`${itemId}: a manifest talppontjai hiányosak`];
  }
  const problems: string[] = [];
  const texel = (row: number, x: number): Float32Array =>
    table.texels.subarray((row * table.width + x) * 4, (row * table.width + x) * 4 + 4);
  for (const [name, placed] of Object.entries(table.clips)) {
    const speed = name.endsWith('walk') ? item.strideLength / placed.frames : 0;
    let fewest = feet.length;
    let slip = 0;
    const start: ([number, number] | null)[] = feet.map(() => null);
    for (let step = 0; step < 2 * placed.frames; step++) {
      const x = placed.start + (step % placed.frames);
      let down = 0;
      feet.forEach((foot, f) => {
        const q = texel(foot.row * 2, x);
        const t = texel(foot.row * 2 + 1, x);
        const [px, py, pz] = rotate(q, foot.point);
        const height = py + (t[1] ?? 0);
        const ground: [number, number] = [px + (t[0] ?? 0), pz + (t[2] ?? 0) + speed * step];
        if (height > CONTRACT.footGroundMm) {
          start[f] = null;
          return;
        }
        down++;
        const from = start[f];
        if (from) {
          slip = Math.max(slip, Math.hypot(ground[0] - from[0], ground[1] - from[1]));
        } else {
          start[f] = ground;
        }
      });
      fewest = Math.min(fewest, down);
    }
    if (fewest < CONTRACT.minFeetDown) {
      problems.push(`${name}: van olyan képkocka, ahol csak ${fewest} láb van a földön`);
    }
    const share = slip / item.strideLength;
    if (share > CONTRACT.maxFootSlip) {
      problems.push(
        `${name}: a talp ${(share * 100).toFixed(1)}%-ot csúszik a lépéshosszhoz képest (legfeljebb ${CONTRACT.maxFootSlip * 100}%)`,
      );
    }
  }
  return problems;
}

/** v + 2·q.xyz × (q.xyz × v + w·v) */
function rotate(q: ArrayLike<number>, v: readonly number[]): [number, number, number] {
  const [x, y, z, w] = [q[0] ?? 0, q[1] ?? 0, q[2] ?? 0, q[3] ?? 1];
  const [vx, vy, vz] = [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0];
  const cx = y * vz - z * vy + w * vx;
  const cy = z * vx - x * vz + w * vy;
  const cz = x * vy - y * vx + w * vz;
  return [vx + 2 * (y * cz - z * cy), vy + 2 * (z * cx - x * cz), vz + 2 * (x * cy - y * cx)];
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

/**
 * The pixel size of a lossy or lossless WebP (`VP8 `, `VP8L` or extended `VP8X` header), or
 * null if the bytes are not one.
 */
export function webpSize(bytes: Uint8Array): readonly [number, number] | null {
  const ascii = (from: number, length: number) =>
    String.fromCharCode(...bytes.subarray(from, from + length));
  if (bytes.length < 30 || ascii(0, 4) !== 'RIFF' || ascii(8, 4) !== 'WEBP') {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunk = ascii(12, 4);
  if (chunk === 'VP8X') {
    const width = 1 + (view.getUint32(24, true) & 0xffffff);
    const height = 1 + (view.getUint32(27, true) & 0xffffff);
    return [width, height];
  }
  if (chunk === 'VP8L') {
    const bits = view.getUint32(21, true);
    return [1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff)];
  }
  if (chunk === 'VP8 ') {
    return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
  }
  return null;
}

function validateImage(file: string, itemId: string): string[] {
  const bytes = readFileSync(file);
  const size = file.endsWith('.webp') ? webpSize(bytes) : pngSize(bytes);
  if (!size) {
    return [`${itemId}: nem ${file.endsWith('.webp') ? 'WebP' : 'PNG'} fájl`];
  }
  const [width, height] = size;
  const expected = CONTRACT.paletteSizePx;
  if (itemId === 'palette' && (width !== expected || height !== expected)) {
    return [`${itemId}: ${width} × ${height} px, ${expected} × ${expected} várható`];
  }
  return [];
}
