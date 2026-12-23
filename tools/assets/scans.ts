import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { TextureEntry } from '../../src/view3d/assets/RuntimeManifest.ts';
import type { AssetPaths } from './paths.ts';
import { validateImage } from './validateImage.ts';

/**
 * assets-src/scans/scans.json (MR-02): the photographed and scanned surfaces, each with its
 * source and licence. They have no recipe: the committed file is the truth, resized and
 * converted from the source by hand. The repository is public, so only CC0 may go in.
 */
export interface ScanList {
  readonly version: 1;
  /** The photographed light all round (an equirectangular .hdr). */
  readonly sky: ScanSource;
  readonly textures: Readonly<Record<string, ScanTexture>>;
}

export interface ScanSource {
  readonly file: string;
  readonly label: string;
  readonly source: string;
  readonly license: string;
}

export interface ScanTexture extends ScanSource {
  /** `color`: sRGB; `data`: a normal map, or occlusion, roughness and metalness. */
  readonly space: 'color' | 'data';
  /** The mean colour (linear), so a material can use the scan as detail over its own colour. */
  readonly mean?: readonly [number, number, number];
  /** Shown while it loads (sRGB). */
  readonly missing: string;
}

const LICENSE = 'CC0';

export function readScans(paths: AssetPaths): ScanList | null {
  const file = join(paths.scans, 'scans.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as ScanList) : null;
}

export function scanEntry(scan: ScanTexture, url: string | null): TextureEntry {
  return {
    kind: 'texture',
    url,
    filter: 'tiled',
    space: scan.space,
    ...(scan.mean ? { mean: scan.mean } : {}),
    placeholder: { color: scan.missing },
  };
}

/** Every listed scan is there, is CC0 and names its source; every file there is listed. */
export function validateScans(paths: AssetPaths): string[] {
  const list = readScans(paths);
  if (!list) return [];
  const problems: string[] = [];
  const sources: [string, ScanSource][] = [['sky', list.sky], ...Object.entries(list.textures)];
  for (const [id, scan] of sources) {
    if (scan.license !== LICENSE) problems.push(`${id}: a licenc ${scan.license}, csak CC0 lehet`);
    if (!scan.source.startsWith('https://')) problems.push(`${id}: hiányzik a forrása`);
    const file = join(paths.scans, scan.file);
    if (!existsSync(file)) problems.push(`${id}: hiányzik az assets-src/scans/${scan.file}`);
    else if (extname(file) !== '.hdr') problems.push(...validateImage(file, id));
  }
  const listed = new Set(sources.map(([, scan]) => scan.file));
  for (const file of readdirSync(paths.scans)) {
    if (file.startsWith('.') || file === 'scans.json' || listed.has(file)) continue;
    problems.push(`assets-src/scans/${file}: nincs a scans.json listájában`);
  }
  return problems;
}
