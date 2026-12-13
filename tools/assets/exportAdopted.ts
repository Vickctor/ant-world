import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BlenderBinary } from './blender.ts';
import { committedOutputs, runRecipe } from './gen.ts';
import type { AssetPaths } from './paths.ts';
import {
  readSourceManifest,
  type SourceAsset,
  type SourcePart,
  sourceHash,
  writeSourceManifest,
} from './sourceManifest.ts';

export interface ExportReport {
  /** The copy made before the pipeline saved the adopted file; null if it did not save. */
  readonly backup: string | null;
  /** Script-owned parts rebuilt from the recipe. */
  readonly regenerated: readonly string[];
}

/**
 * `pnpm assets:export <id>` (`regenerate` false) and `pnpm assets:gen <id>` on an adopted asset
 * (`regenerate` true), docs/ASSETS.md. Opens the adopted .blend, stops if a script-owned part
 * was edited by hand, rebuilds the script-owned parts if asked (after a timestamped backup),
 * then checks the contract, exports the raw .glb, renders the preview and updates the manifest.
 */
export async function exportAdopted(
  paths: AssetPaths,
  blender: BlenderBinary,
  assetId: string,
  regenerate: boolean,
  verbose: boolean,
  now: Date = new Date(),
): Promise<ExportReport> {
  const entry = readSourceManifest(paths).assets[assetId];
  if (!entry) {
    throw new Error(`${assetId}: nincs a manifestben; előbb: pnpm assets:gen ${assetId}`);
  }
  if (entry.mode !== 'adopted') {
    throw new Error(
      `${assetId}: nem átvett asset; a generált assetet a pnpm assets:gen ${assetId} frissíti`,
    );
  }
  const adopted = join(paths.blendAdopted, `${assetId}.blend`);
  if (!existsSync(adopted)) {
    throw new Error(
      `${assetId}: hiányzik az átvett fájl (assets-src/blend/adopted/${assetId}.blend)`,
    );
  }
  const owners = entry.parts ?? {};
  const script = Object.keys(owners).filter((name) => owners[name]?.owner === 'script');
  if (regenerate && script.length === 0) {
    throw new Error(
      `${assetId}: minden része kézi, a szkript nem generál újra semmit; exportálás: pnpm assets:export ${assetId}`,
    );
  }
  const backup = regenerate ? backUp(paths, assetId, adopted, now) : null;
  const hash = sourceHash(paths, assetId);
  const result = await runRecipe(
    paths,
    blender,
    assetId,
    { mode: regenerate ? 'regen' : 'export', open: adopted, owners },
    verbose,
  );
  const parts: Record<string, SourcePart> = Object.fromEntries(
    Object.entries(result.parts).map(([name, fingerprint]) => [
      name,
      // A part the recipe added since the adoption belongs to the script.
      { owner: owners[name]?.owner ?? 'script', fingerprint },
    ]),
  );
  const next: SourceAsset = {
    ...entry,
    sourceHash: regenerate ? hash : entry.sourceHash,
    outputs: committedOutputs(paths, result),
    items: result.items,
    parts,
  };
  const latest = readSourceManifest(paths);
  writeSourceManifest(paths, { ...latest, assets: { ...latest.assets, [assetId]: next } });
  return { backup, regenerated: regenerate ? script : [] };
}

/** assets-src/blend/backup/<id>-<UTC timestamp>.blend */
function backUp(paths: AssetPaths, assetId: string, file: string, now: Date): string {
  mkdirSync(paths.blendBackup, { recursive: true });
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\..*$/, '');
  const target = join(paths.blendBackup, `${assetId}-${stamp}.blend`);
  copyFileSync(file, target);
  return target;
}
