import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { ManifestEntry, RuntimeManifest } from '../../src/view3d/assets/RuntimeManifest.ts';
import { BAKE_VERSION, bakeGlb, tableLayout } from './bakeAnim.ts';
import { generateAssetIds } from './codegen.ts';
import { OPTIMIZE_VERSION, optimizeGlb } from './optimize.ts';
import type { AssetPaths } from './paths.ts';
import { readSourceManifest, type SourceManifest } from './sourceManifest.ts';
import { CONTRACT } from './validate.ts';

const MISSING_TEXTURE_COLOR = '#808080';
const CACHE_FILE = '.build-cache.json';
const HASH_CHARS = 10;

export interface BuildReport {
  readonly written: string[];
  readonly reused: string[];
  readonly removed: string[];
  readonly codegenChanged: boolean;
}

/**
 * Phase 2 (docs/ASSETS.md): raw output → public/assets with content-hashed file names, the
 * runtime manifest and the generated asset ids. Runs before `dev` and `build`; unchanged inputs
 * reuse their cached output, so a no-op run takes a moment.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
export async function buildAssets(
  paths: AssetPaths,
  manifest: SourceManifest = readSourceManifest(paths),
): Promise<BuildReport> {
  const report: BuildReport = { written: [], reused: [], removed: [], codegenChanged: false };
  const out = paths.publicAssets;
  mkdirSync(join(out, 'models'), { recursive: true });
  mkdirSync(join(out, 'tex'), { recursive: true });
  mkdirSync(join(out, 'anim'), { recursive: true });
  const cachePath = join(out, CACHE_FILE);
  const cache: Record<string, string> = existsSync(cachePath)
    ? JSON.parse(readFileSync(cachePath, 'utf8'))
    : {};
  const nextCache: Record<string, string> = {};
  const assets: Record<string, ManifestEntry> = {};
  const groups: Record<string, string[]> = {};

  const emit = async (
    source: string,
    folder: 'models' | 'tex' | 'anim',
    stem: string,
    extension: string,
    transform: ((bytes: Uint8Array) => Promise<Uint8Array>) | null,
    salt = '',
  ): Promise<string | null> => {
    if (!existsSync(source)) {
      return null;
    }
    const input = readFileSync(source);
    const key = sha256(input, `${folder}:${OPTIMIZE_VERSION}:${BAKE_VERSION}:${salt}`);
    const cached = cache[key];
    if (cached && existsSync(join(out, cached))) {
      nextCache[key] = cached;
      report.reused.push(cached);
      return cached;
    }
    const output = transform ? await transform(input) : input;
    const name = `${folder}/${stem}.${sha256(output).slice(0, HASH_CHARS)}${extension}`;
    writeFileSync(join(out, name), output);
    nextCache[key] = name;
    report.written.push(name);
    return name;
  };

  for (const assetId of Object.keys(manifest.assets).sort()) {
    const asset = manifest.assets[assetId];
    if (!asset) continue;
    const model = asset.outputs.model
      ? await emit(join(paths.src, asset.outputs.model), 'models', assetId, '.glb', optimizeGlb)
      : null;
    groups[assetId] = Object.keys(asset.items);
    for (const [itemId, item] of Object.entries(asset.items)) {
      if (assets[itemId]) {
        throw new Error(`asset id '${itemId}' is declared twice (in ${assetId} too)`);
      }
      if (item.kind === 'creature') {
        const source = asset.outputs.model ? join(paths.src, asset.outputs.model) : '';
        const animation = await emit(
          source,
          'anim',
          itemId,
          '.bin',
          (bytes) => bakeGlb(bytes, item.bones, item.clips),
          JSON.stringify([item.bones, item.clips]),
        );
        const layout = tableLayout(item.clips);
        assets[itemId] = {
          kind: 'creature',
          url: model,
          animation,
          lods: Array.from({ length: CONTRACT.lodCount }, (_, level) => `${itemId}_LOD${level}`),
          triangles: item.triangles,
          bones: item.bones,
          sockets: item.sockets,
          table: { width: layout.width, height: layout.height, fps: layout.fps },
          clips: layout.clips,
          strideLength: item.strideLength,
          placeholder: item.placeholder,
        };
      } else if (item.kind === 'prop') {
        assets[itemId] = {
          kind: 'prop',
          url: model,
          lods: Array.from({ length: CONTRACT.lodCount }, (_, level) => `${itemId}_LOD${level}`),
          triangles: item.triangles,
          placeholder: item.placeholder,
        };
      } else {
        const file = asset.outputs[`texture:${itemId}`];
        const url = file
          ? await emit(join(paths.src, file), 'tex', itemId, extname(file), null)
          : null;
        assets[itemId] = {
          kind: 'texture',
          url,
          filter: item.filter,
          placeholder: { color: MISSING_TEXTURE_COLOR },
        };
      }
    }
  }

  const runtime: RuntimeManifest = { version: 1, assets, groups };
  writeIfChanged(join(out, 'manifest.json'), `${JSON.stringify(runtime, null, 2)}\n`);
  writeFileSync(cachePath, `${JSON.stringify(nextCache, null, 2)}\n`);

  const keep = new Set(Object.values(nextCache));
  for (const folder of ['models', 'tex', 'anim']) {
    for (const file of readdirSync(join(out, folder))) {
      const name = `${folder}/${file}`;
      if (!keep.has(name)) {
        rmSync(join(out, name));
        report.removed.push(name);
      }
    }
  }
  return { ...report, codegenChanged: writeIfChanged(paths.codegen, generateAssetIds(manifest)) };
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
