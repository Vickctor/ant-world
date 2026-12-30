import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { ManifestEntry, RuntimeManifest } from '../../src/view3d/assets/RuntimeManifest.ts';
import { BAKE_VERSION, bakeGlb, tableLayout } from './bakeAnim.ts';
import { generateAssetIds } from './codegen.ts';
import { generateFoodOutlines } from './foodOutlines.ts';
import { lodNames } from './gltfChecks.ts';
import { OPTIMIZE_VERSION, optimizeGlb } from './optimize.ts';
import type { AssetPaths } from './paths.ts';
import { readScans, type ScanList, scanEntry } from './scans.ts';
import {
  readSourceManifest,
  type SourceAsset,
  type SourceCreatureItem,
  type SourceItem,
  type SourceManifest,
} from './sourceManifest.ts';

const MISSING_TEXTURE_COLOR = '#808080';
const CACHE_FILE = '.build-cache.json';
const HASH_CHARS = 10;
const FOLDERS = ['models', 'tex', 'anim'] as const;

export interface BuildReport {
  readonly written: string[];
  readonly reused: string[];
  readonly removed: string[];
  readonly codegenChanged: boolean;
}

/** Where the outputs go, what the last build left there, and what this one has done so far. */
interface Outputs {
  readonly out: string;
  readonly cache: Readonly<Record<string, string>>;
  readonly nextCache: Record<string, string>;
  readonly report: Omit<BuildReport, 'codegenChanged'>;
}

/** One file to put out: its source, and how the bytes are made. */
interface Emission {
  readonly source: string;
  readonly folder: (typeof FOLDERS)[number];
  readonly stem: string;
  readonly extension: string;
  readonly transform: ((bytes: Uint8Array) => Promise<Uint8Array>) | null;
  /** What else the output depends on, besides the source's bytes. */
  readonly salt?: string;
}

/**
 * Phase 2 (docs/ASSETS.md): raw output → public/assets with content-hashed file names, the
 * runtime manifest and the generated asset ids. Runs before `dev` and `build`; unchanged inputs
 * reuse their cached output, so a no-op run takes a moment.
 */
export async function buildAssets(
  paths: AssetPaths,
  manifest: SourceManifest = readSourceManifest(paths),
): Promise<BuildReport> {
  const outputs = openOutputs(paths.publicAssets);
  const assets: Record<string, ManifestEntry> = {};
  const groups: Record<string, string[]> = {};
  for (const assetId of Object.keys(manifest.assets).sort()) {
    const asset = manifest.assets[assetId];
    if (!asset) continue;
    const model = asset.outputs.model
      ? await emit(outputs, {
          source: join(paths.src, asset.outputs.model),
          folder: 'models',
          stem: assetId,
          extension: '.glb',
          transform: optimizeGlb,
        })
      : null;
    groups[assetId] = Object.keys(asset.items);
    for (const [itemId, item] of Object.entries(asset.items)) {
      if (assets[itemId]) {
        throw new Error(`asset id '${itemId}' is declared twice (in ${assetId} too)`);
      }
      assets[itemId] = await entryOf(outputs, paths, asset, itemId, item, model);
    }
  }

  const scans = readScans(paths);
  const sky = scans ? await emitScans(outputs, paths, scans, assets) : null;
  const runtime: RuntimeManifest = { version: 1, assets, groups, sky };
  writeIfChanged(join(outputs.out, 'manifest.json'), `${JSON.stringify(runtime, null, 2)}\n`);
  writeFileSync(join(outputs.out, CACHE_FILE), `${JSON.stringify(outputs.nextCache, null, 2)}\n`);
  removeStale(outputs);
  const ids = generateAssetIds(manifest, Object.keys(scans?.textures ?? {}));
  const idsChanged = writeIfChanged(paths.codegen, ids);
  const outlines = await generateFoodOutlines(paths, manifest);
  const outlinesChanged = writeIfChanged(paths.foodOutlines, outlines);
  return { ...outputs.report, codegenChanged: idsChanged || outlinesChanged };
}

/** Puts the scans out and adds their entries to `assets`; the sky's address comes back. */
async function emitScans(
  outputs: Outputs,
  paths: AssetPaths,
  scans: ScanList,
  assets: Record<string, ManifestEntry>,
): Promise<string | null> {
  const put = (stem: string, file: string) =>
    emit(outputs, {
      source: join(paths.scans, file),
      folder: 'tex',
      stem,
      extension: extname(file),
      transform: null,
    });
  for (const [id, scan] of Object.entries(scans.textures)) {
    if (assets[id]) throw new Error(`asset id '${id}' is declared twice (in the scans too)`);
    assets[id] = scanEntry(scan, await put(id, scan.file));
  }
  return put('sky', scans.sky.file);
}

/** Makes the output folders, and reads what the last build wrote from which input. */
function openOutputs(out: string): Outputs {
  for (const folder of FOLDERS) {
    mkdirSync(join(out, folder), { recursive: true });
  }
  const cachePath = join(out, CACHE_FILE);
  const cache: Record<string, string> = existsSync(cachePath)
    ? JSON.parse(readFileSync(cachePath, 'utf8'))
    : {};
  return { out, cache, nextCache: {}, report: { written: [], reused: [], removed: [] } };
}

/**
 * Puts one file out under a content-hashed name, or reuses the one the same input gave last
 * time; null when the source is not there.
 */
async function emit(outputs: Outputs, emission: Emission): Promise<string | null> {
  const { source, folder, stem, extension, transform, salt = '' } = emission;
  if (!existsSync(source)) {
    return null;
  }
  const input = readFileSync(source);
  const key = sha256(input, `${folder}:${OPTIMIZE_VERSION}:${BAKE_VERSION}:${salt}`);
  const cached = outputs.cache[key];
  if (cached && existsSync(join(outputs.out, cached))) {
    outputs.nextCache[key] = cached;
    outputs.report.reused.push(cached);
    return cached;
  }
  const output = transform ? await transform(input) : input;
  const name = `${folder}/${stem}.${sha256(output).slice(0, HASH_CHARS)}${extension}`;
  writeFileSync(join(outputs.out, name), output);
  outputs.nextCache[key] = name;
  outputs.report.written.push(name);
  return name;
}

/** The runtime manifest's entry of item `itemId`, writing the outputs that are its own. */
async function entryOf(
  outputs: Outputs,
  paths: AssetPaths,
  asset: SourceAsset,
  itemId: string,
  item: SourceItem,
  model: string | null,
): Promise<ManifestEntry> {
  if (item.kind === 'creature') {
    return creatureEntry(outputs, paths, asset, itemId, item, model);
  }
  if (item.kind === 'prop') {
    return {
      kind: 'prop',
      url: model,
      lods: lodNames(itemId),
      triangles: item.triangles,
      placeholder: item.placeholder,
    };
  }
  const file = asset.outputs[`texture:${itemId}`];
  const url = file
    ? await emit(outputs, {
        source: join(paths.src, file),
        folder: 'tex',
        stem: itemId,
        extension: extname(file),
        transform: null,
      })
    : null;
  return {
    kind: 'texture',
    url,
    filter: item.filter,
    placeholder: { color: MISSING_TEXTURE_COLOR },
  };
}

/** A creature's entry, with its baked animation table next to the model. */
async function creatureEntry(
  outputs: Outputs,
  paths: AssetPaths,
  asset: SourceAsset,
  itemId: string,
  item: SourceCreatureItem,
  model: string | null,
): Promise<ManifestEntry> {
  const animation = await emit(outputs, {
    source: asset.outputs.model ? join(paths.src, asset.outputs.model) : '',
    folder: 'anim',
    stem: itemId,
    extension: '.bin',
    transform: (bytes) => bakeGlb(bytes, item.bones, item.clips),
    salt: JSON.stringify([item.bones, item.clips]),
  });
  const layout = tableLayout(item.clips);
  return {
    kind: 'creature',
    url: model,
    animation,
    lods: lodNames(itemId),
    triangles: item.triangles,
    bones: item.bones,
    sockets: item.sockets,
    table: { width: layout.width, height: layout.height, fps: layout.fps },
    clips: layout.clips,
    strideLength: item.strideLength,
    feet: item.feet,
    placeholder: item.placeholder,
  };
}

/** Deletes the outputs this build neither wrote nor reused. */
function removeStale(outputs: Outputs): void {
  const keep = new Set(Object.values(outputs.nextCache));
  for (const folder of FOLDERS) {
    for (const file of readdirSync(join(outputs.out, folder))) {
      const name = `${folder}/${file}`;
      if (!keep.has(name)) {
        rmSync(join(outputs.out, name));
        outputs.report.removed.push(name);
      }
    }
  }
}

function sha256(bytes: Uint8Array, salt = ''): string {
  return createHash('sha256').update(salt).update(bytes).digest('hex');
}

function writeIfChanged(path: string, content: string): boolean {
  if (existsSync(path) && readFileSync(path, 'utf8') === content) {
    return false;
  }
  writeFileSync(path, content);
  return true;
}
