import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Where the asset pipeline reads and writes; tests point it at a temporary copy. */
export interface AssetPaths {
  readonly root: string;
  /** assets-src: recipes, pipeline, raw output, previews, the source manifest. */
  readonly src: string;
  readonly recipes: string;
  readonly pipeline: string;
  readonly hvart: string;
  readonly raw: string;
  /** Scanned (CC0) surfaces and their list (MR-02). */
  readonly scans: string;
  readonly previews: string;
  readonly blendGenerated: string;
  readonly blendAdopted: string;
  /** Timestamped copies of an adopted .blend, made before the pipeline saves it (not committed). */
  readonly blendBackup: string;
  readonly versionFile: string;
  readonly manifest: string;
  /** public/assets: the optimized runtime files (phase 2, not committed). */
  readonly publicAssets: string;
  /** The generated, committed asset-id module of the game. */
  readonly codegen: string;
  /** The generated, committed outlines of the food (M8-19). */
  readonly foodOutlines: string;
}

export const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

export function assetPaths(root: string = REPO_ROOT): AssetPaths {
  const src = join(root, 'assets-src');
  const pipeline = join(src, 'pipeline');
  return {
    root,
    src,
    recipes: join(src, 'recipes'),
    pipeline,
    hvart: join(pipeline, 'hvart'),
    raw: join(src, 'raw'),
    scans: join(src, 'scans'),
    previews: join(src, 'previews'),
    blendGenerated: join(src, 'blend', 'generated'),
    blendAdopted: join(src, 'blend', 'adopted'),
    blendBackup: join(src, 'blend', 'backup'),
    versionFile: join(src, 'BLENDER_VERSION'),
    manifest: join(src, 'manifest.json'),
    publicAssets: join(root, 'public', 'assets'),
    codegen: join(root, 'src', 'view3d', 'assets', 'assetIds.gen.ts'),
    foodOutlines: join(root, 'src', 'content', 'foodOutlines.gen.ts'),
  };
}
