import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { blenderVersion, findBlender, logTail, runBlender } from './blender.ts';
import type { AssetPaths } from './paths.ts';

/**
 * `pnpm assets:doctor`: finds Blender, compares its version with assets-src/BLENDER_VERSION,
 * then runs pipeline/doctor.py (action slots, a bake, a render, a GLB export). Returns the exit
 * code: 0 when every check passed.
 */
export async function doctor(paths: AssetPaths, verbose: boolean): Promise<number> {
  const blender = findBlender();
  if (!blender) {
    console.error(
      'HIBA  Blender nem található. Telepítsd: brew install --cask blender, vagy add meg a BLENDER_BIN változóban.',
    );
    return 1;
  }
  const version = blenderVersion(blender);
  const expected = readFileSync(paths.versionFile, 'utf8').trim();
  process.stdout.write(`Blender: ${blender.path} (${blender.source}), ${version ?? '?'}\n`);
  if (!version?.startsWith(`${expected}.`) && version !== expected) {
    console.error(`HIBA  a pipeline Blender ${expected}-öt vár (assets-src/BLENDER_VERSION)`);
    return 1;
  }
  const scratch = mkdtempSync(join(tmpdir(), 'hv-doctor-'));
  try {
    const run = await runBlender(
      blender,
      join(paths.pipeline, 'doctor.py'),
      ['--out', scratch],
      verbose,
    );
    if (run.code !== 0) {
      if (!verbose) {
        console.error(logTail(run.log));
      }
      console.error('HIBA  a füstteszt nem sikerült');
      return 1;
    }
    process.stdout.write('Rendben: a pipeline futtatható.\n');
    return 0;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
