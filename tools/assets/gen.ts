import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { type BlenderBinary, logTail, runBlender } from './blender.ts';
import type { AssetPaths } from './paths.ts';
import {
  readSourceManifest,
  recipePath,
  type SourceAsset,
  type SourceItem,
  type SourcePart,
  sourceHash,
  writeSourceManifest,
} from './sourceManifest.ts';

/** What run.py writes to --result. */
export interface RecipeResult {
  readonly asset: string;
  /** Absolute paths by role: `model`, `preview`, `blend`, `texture:<item>`. */
  readonly outputs: Readonly<Record<string, string>>;
  readonly items: Readonly<Record<string, SourceItem>>;
  /** Every part's fingerprint (`missing` if the file lacks it); none for a texture recipe. */
  readonly parts: Readonly<Record<string, string>>;
}

/** How run.py treats the scene: build from the recipe, or work on an adopted .blend. */
export type RecipeMode = 'gen' | 'adopt' | 'export' | 'regen';

export interface RecipeRun {
  readonly mode: RecipeMode;
  /** The adopted .blend to open (every mode but `gen`). */
  readonly open?: string;
  /** Each part's owner and last fingerprint (`export`, `regen`). */
  readonly owners?: Readonly<Record<string, SourcePart>>;
}

/** Roles that are committed and listed in the manifest; the .blend is not one. */
const COMMITTED_OUTPUTS = /^(model|preview|texture:.+)$/;

/** Runs a recipe in its own Blender process (assets-src/pipeline/run.py) and reads its result. */
export async function runRecipe(
  paths: AssetPaths,
  blender: BlenderBinary,
  assetId: string,
  run: RecipeRun,
  verbose: boolean,
): Promise<RecipeResult> {
  const scratch = mkdtempSync(join(tmpdir(), `hv-${run.mode}-${assetId}-`));
  try {
    const resultFile = join(scratch, 'result.json');
    const extra: string[] = ['--mode', run.mode];
    if (run.open) {
      extra.push('--open', run.open);
    }
    if (run.owners) {
      const ownersFile = join(scratch, 'owners.json');
      writeFileSync(ownersFile, JSON.stringify(run.owners));
      extra.push('--owners', ownersFile);
    }
    const result = await runBlender(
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
        ...extra,
      ],
      verbose,
    );
    if (result.code !== 0) {
      throw new Error(`${assetId}: a recept hibával állt le\n${logTail(result.log)}`);
    }
    return JSON.parse(readFileSync(resultFile, 'utf8')) as RecipeResult;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** The committed outputs of a run, relative to assets-src. */
export function committedOutputs(paths: AssetPaths, result: RecipeResult): Record<string, string> {
  return Object.fromEntries(
    Object.entries(result.outputs)
      .filter(([role]) => COMMITTED_OUTPUTS.test(role))
      .map(([role, file]) => [role, relative(paths.src, file).split(sep).join('/')]),
  );
}

/**
 * `pnpm assets:gen <id>`: runs the recipe in its own Blender process, then records the result
 * and the sourceHash in assets-src/manifest.json. An adopted asset is not built here: its
 * .blend is hand-owned, and `regenerateAdopted` (exportAdopted.ts) rebuilds only the parts the
 * script still owns (docs/ASSETS.md).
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
      `${assetId}: átvett asset, az assets:gen nem építi újra egészben (assets-src/blend/adopted/${assetId}.blend)`,
    );
  }
  const hash = sourceHash(paths, assetId);
  const result = await runRecipe(paths, blender, assetId, { mode: 'gen' }, verbose);
  const entry: SourceAsset = {
    recipe: `recipes/${assetId}.py`,
    mode: 'generated',
    sourceHash: hash,
    outputs: committedOutputs(paths, result),
    items: result.items,
  };
  const latest = readSourceManifest(paths);
  writeSourceManifest(paths, { ...latest, assets: { ...latest.assets, [assetId]: entry } });
}
