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
  /**
   * An adopted asset's parts (`mesh.<object>`, `rig`, `action.<clip>`, `materials`): who owns
   * each, and its fingerprint when the pipeline last wrote or read it. The script regenerates
   * only its own parts, and stops if one of them was edited by hand (docs/ASSETS.md).
   */
  readonly parts?: Readonly<Record<string, SourcePart>>;
}

export interface SourcePart {
  readonly owner: 'script' | 'hand';
  readonly fingerprint: string;
}

export type SourceItem = SourcePropItem | SourceTextureItem | SourceCreatureItem;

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

/** A rigged model drawn by the crowd renderer (the ant); its clips become a bone table. */
export interface SourceCreatureItem {
  readonly kind: 'creature';
  readonly label: string;
  readonly triangles: readonly number[];
  /** The skeleton contract, in bone-table row order (src/view3d/crowd/antRig.ts). */
  readonly bones: readonly string[];
  /** Bones without vertices whose position the game reads (a carried item's anchor). */
  readonly sockets: readonly string[];
  /** In bone-table order. */
  readonly clips: Readonly<Record<string, SourceClip>>;
  /** Distance of one walk cycle (mm): the game advances the gait by distance covered. */
  readonly strideLength: number;
  readonly bodyLength: number;
  /** Rest foot point (the tarsus tip) of each leg's last bone, glTF axes (mm). */
  readonly feet: Readonly<Record<string, readonly [number, number, number]>>;
  readonly placeholder: PlaceholderSpec;
}

export interface SourceClip {
  /** Loop length; the action holds frames 0..frames with the last equal to the first. */
  readonly frames: number;
  readonly fps: number;
  readonly loop: boolean;
  /** Measured in Blender: fewest feet on the ground at any frame. */
  readonly minFeetDown: number;
  /** Measured in Blender: largest slide of a planted foot, as a share of the stride. */
  readonly footSlip: number;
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

/** Biome's `formatter.lineWidth` (biome.json). */
const LINE_WIDTH = 100;

/**
 * JSON the way Biome formats it: two-space indent, objects expanded, arrays of plain values on
 * one line while the line fits in 100 columns, else one value per line. The manifest is
 * committed and linted, so it must not fight the formatter.
 */
export function formatJson(value: unknown): string {
  return `${formatValue(value, '', 0, 0)}\n`;
}

/** `column`: where the value starts on its line; `trail`: what follows it there (a comma). */
function formatValue(value: unknown, indent: string, column: number, trail: number): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    const plain = value.every((v) => v === null || typeof v !== 'object');
    const flat = `[${value.map((v) => JSON.stringify(v)).join(', ')}]`;
    if (value.length === 0 || (plain && column + flat.length + trail <= LINE_WIDTH)) {
      return flat;
    }
    const items = value.map(
      (v, i) => `${inner}${formatValue(v, inner, inner.length, i < value.length - 1 ? 1 : 0)}`,
    );
    return `[\n${items.join(',\n')}\n${indent}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (entries.length === 0) {
      return '{}';
    }
    const lines = entries.map(([k, v], i) => {
      const key = `${inner}${JSON.stringify(k)}: `;
      return `${key}${formatValue(v, inner, key.length, i < entries.length - 1 ? 1 : 0)}`;
    });
    return `{\n${lines.join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(value);
}
