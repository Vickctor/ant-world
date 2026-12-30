import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { generateAssetIds } from './codegen.ts';
import { generateFoodOutlines } from './foodOutlines.ts';
import type { AssetPaths } from './paths.ts';
import { readScans, validateScans } from './scans.ts';
import {
  listRecipes,
  readSourceManifest,
  type SourceManifest,
  sourceHash,
} from './sourceManifest.ts';
import { validateAsset } from './validate.ts';

export type AssetState = 'fresh' | 'stale' | 'missing' | 'adopted' | 'orphan';

export interface AssetStatus {
  readonly id: string;
  readonly state: AssetState;
  readonly items: number;
}

/** Whether each recipe's committed output matches the recipe and the pipeline that made it. */
export function assetStatuses(paths: AssetPaths): AssetStatus[] {
  const manifest = readSourceManifest(paths);
  const recipes = listRecipes(paths);
  const ids = [...new Set([...recipes, ...Object.keys(manifest.assets)])].sort();
  return ids.map((id) => {
    const asset = manifest.assets[id];
    const items = asset ? Object.keys(asset.items).length : 0;
    if (!recipes.includes(id)) return { id, state: 'orphan', items };
    if (!asset) return { id, state: 'missing', items };
    if (asset.mode === 'adopted') return { id, state: 'adopted', items };
    return { id, state: asset.sourceHash === sourceHash(paths, id) ? 'fresh' : 'stale', items };
  });
}

/**
 * `pnpm assets:check` (CI): stale or missing generations, the contract on the raw output, and
 * the generated asset ids. Returns readable problems; empty when everything is in order.
 */
export async function checkAssets(paths: AssetPaths): Promise<string[]> {
  const problems: string[] = [];
  for (const status of assetStatuses(paths)) {
    if (status.state === 'stale') {
      problems.push(
        `${status.id}: elavult: futtasd a \`pnpm assets:gen ${status.id}\` parancsot (a recept, a hvart vagy a Blender-verzió változott)`,
      );
    } else if (status.state === 'missing') {
      problems.push(
        `${status.id}: nincs generálva: futtasd a \`pnpm assets:gen ${status.id}\` parancsot`,
      );
    } else if (status.state === 'orphan') {
      problems.push(
        `${status.id}: a manifestben szerepel, de nincs receptje (recipes/${status.id}.py)`,
      );
    }
  }
  const manifest = readSourceManifest(paths);
  for (const [id, asset] of Object.entries(manifest.assets)) {
    if (asset.mode === 'adopted' && !existsSync(join(paths.blendAdopted, `${id}.blend`))) {
      problems.push(`${id}: átvett, de hiányzik az assets-src/blend/adopted/${id}.blend`);
    }
    problems.push(...(await validateAsset(paths, id, asset)));
  }
  problems.push(...validateScans(paths));
  problems.push(...(await checkGenerated(paths, manifest)));
  return problems;
}

/** The committed modules made from the assets: the ids and the food's outlines. */
async function checkGenerated(paths: AssetPaths, manifest: SourceManifest): Promise<string[]> {
  const ids = generateAssetIds(manifest, Object.keys(readScans(paths)?.textures ?? {}));
  const modules = [
    { file: paths.codegen, expected: ids },
    { file: paths.foodOutlines, expected: await generateFoodOutlines(paths, manifest) },
  ];
  return modules
    .filter(({ file, expected }) => !existsSync(file) || readFileSync(file, 'utf8') !== expected)
    .map(
      ({ file }) =>
        `${relative(paths.root, file)}: nem egyezik az assetekkel: futtasd a \`pnpm assets:build\` parancsot`,
    );
}
