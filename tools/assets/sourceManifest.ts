import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { PlaceholderSpec, TextureFilter } from '../../src/view3d/assets/RuntimeManifest.ts';
import type { AssetPaths } from './paths.ts';

/**
 * assets-src/manifest.json: one entry per recipe (a generation unit, e.g. `props`), with the
 * items it declares (e.g. `pebble`). The pipeline writes it after every `assets:gen`; it is
 * committed with the raw output it describes.
 */
export interface SourceManifest {
  readonly version: 1;
  readonly assets: Readonly<Record<string, SourceAsset>>;
}

export interface SourceAsset {
  /** Relative to assets-src. */
  readonly recipe: string;
  /** `generated`: the recipe is the truth; `adopted`: a hand-edited .blend (assets:adopt). */
  readonly mode: 'generated' | 'adopted';
  /** sha256 of the recipe, hvart/**, run.py and BLENDER_VERSION when it was last generated. */
  readonly sourceHash: string;
  /** Committed outputs, relative to assets-src: `model`, `preview`, `texture:<item>`. */
  readonly outputs: Readonly<Record<string, string>>;
  readonly items: Readonly<Record<string, SourceItem>>;
}

export type SourceItem = SourcePropItem | SourceTextureItem;

export interface SourcePropItem {
  readonly kind: 'prop';
  readonly label: string;
  /** Per level of detail, LOD0 first. */
  readonly triangles: readonly number[];
  readonly placeholder: PlaceholderSpec;
}

export interface SourceTextureItem {
  readonly kind: 'texture';
  readonly label: string;
  readonly filter: TextureFilter;
}

export const EMPTY_MANIFEST: SourceManifest = { version: 1, assets: {} };

export function readSourceManifest(paths: AssetPaths): SourceManifest {
  if (!existsSync(paths.manifest)) {
    return EMPTY_MANIFEST;
  }
  return JSON.parse(readFileSync(paths.manifest, 'utf8')) as SourceManifest;
}

export function writeSourceManifest(paths: AssetPaths, manifest: SourceManifest): void {
  const assets = Object.fromEntries(
    Object.keys(manifest.assets)
      .sort()
      .map((id) => [id, manifest.assets[id]]),
  );
  writeFileSync(paths.manifest, formatJson({ version: manifest.version, assets }));
}

/** Asset ids of the recipes on disk (`recipes/props.py` → `props`), sorted. */
export function listRecipes(paths: AssetPaths): string[] {
  if (!existsSync(paths.recipes)) {
    return [];
  }
  return readdirSync(paths.recipes)
    .filter((name) => name.endsWith('.py') && !name.startsWith('_'))
    .map((name) => name.slice(0, -'.py'.length))
    .sort();
}

export function recipePath(paths: AssetPaths, assetId: string): string {
  return join(paths.recipes, `${assetId}.py`);
}

/**
 * sha256 over everything that shapes a generated asset: its recipe, every hvart module, the
 * runner and the Blender version (docs/ASSETS.md). Line endings are normalised, so a checkout
 * with CRLF gives the same hash.
 */
export function sourceHash(paths: AssetPaths, assetId: string): string {
  const hash = createHash('sha256');
  const add = (file: string): void => {
    hash.update(toPosix(relative(paths.src, file)));
    hash.update('\0');
    hash.update(readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
    hash.update('\0');
  };
  add(recipePath(paths, assetId));
  for (const file of pythonFiles(paths.hvart)) {
    add(file);
  }
  add(join(paths.pipeline, 'run.py'));
  add(paths.versionFile);
  return hash.digest('hex');
}

function pythonFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__pycache__') {
        files.push(...pythonFiles(path));
      }
    } else if (entry.name.endsWith('.py')) {
      files.push(path);
    }
  }
  return files.sort((a, b) => toPosix(a).localeCompare(toPosix(b)));
}

function toPosix(path: string): string {
  return path.split(sep).join('/');
}

/**
 * JSON the way Biome formats it: two-space indent, objects expanded, arrays of plain values on
 * one line. The manifest is committed and linted, so it must not fight the formatter.
 */
export function formatJson(value: unknown, indent = ''): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.every((v) => v === null || typeof v !== 'object')) {
      return `[${value.map((v) => JSON.stringify(v)).join(', ')}]${indent ? '' : '\n'}`;
    }
    const items = value.map((v) => `${inner}${formatJson(v, inner)}`);
    return `[\n${items.join(',\n')}\n${indent}]${indent ? '' : '\n'}`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (entries.length === 0) {
      return `{}${indent ? '' : '\n'}`;
    }
    const lines = entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${formatJson(v, inner)}`);
    return `{\n${lines.join(',\n')}\n${indent}}${indent ? '' : '\n'}`;
  }
  return JSON.stringify(value);
}
