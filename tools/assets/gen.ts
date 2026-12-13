import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { type BlenderBinary, logTail, runBlender } from './blender.ts';
import type { AssetPaths } from './paths.ts';
import {
  readSourceManifest,
  recipePath,
  type SourceAsset,
  type SourceItem,
  sourceHash,
  writeSourceManifest,
} from './sourceManifest.ts';

interface RecipeResult {
  readonly asset: string;
  /** Absolute paths by role: `model`, `preview`, `blend`, `texture:<item>`. */
  readonly outputs: Readonly<Record<string, string>>;
  readonly items: Readonly<Record<string, SourceItem>>;
}

/** Roles that are committed and listed in the manifest; the .blend is thrown away. */
const COMMITTED_OUTPUTS = /^(model|preview|texture:.+)$/;

/**
 * `pnpm assets:gen <id>`: runs the recipe in its own Blender process, then records the result
 * and the sourceHash in assets-src/manifest.json. Refuses an adopted asset: its .blend is
 * hand-owned (docs/ASSETS.md), and only `assets:export` (M0-10) may touch it.
 */
export async function generateAsset(
  paths: AssetPaths,
  blender: BlenderBinary,
  assetId: string,
  verbose: boolean,
): Promise<void> {
  const manifest = readSourceManifest(paths);
  if (manifest.assets[assetId]?.mode === 'adopted') {
    throw new Error(
      `${assetId}: átvett asset, az assets:gen nem írja felül (assets-src/blend/adopted/${assetId}.blend)`,
    );
  }
  const scratch = mkdtempSync(join(tmpdir(), `hv-gen-${assetId}-`));
  try {
    const resultFile = join(scratch, 'result.json');
    const hash = sourceHash(paths, assetId);
    const run = await runBlender(
      blender,
      join(paths.pipeline, 'run.py'),
      [
        '--asset',
        assetId,
        '--recipe',
        recipePath(paths, assetId),
        '--raw',
        paths.raw,
        '--previews',
        paths.previews,
        '--blend',
        paths.blendGenerated,
        '--result',
        resultFile,
      ],
      verbose,
    );
    if (run.code !== 0) {
      throw new Error(`${assetId}: a recept hibával állt le\n${logTail(run.log)}`);
    }
    const result = JSON.parse(readFileSync(resultFile, 'utf8')) as RecipeResult;
    const outputs = Object.fromEntries(
      Object.entries(result.outputs)
        .filter(([role]) => COMMITTED_OUTPUTS.test(role))
        .map(([role, file]) => [role, relative(paths.src, file).split(sep).join('/')]),
    );
    const entry: SourceAsset = {
      recipe: `recipes/${assetId}.py`,
      mode: 'generated',
      sourceHash: hash,
      outputs,
      items: result.items,
    };
    const latest = readSourceManifest(paths);
    writeSourceManifest(paths, { ...latest, assets: { ...latest.assets, [assetId]: entry } });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
