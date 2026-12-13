import { findBlender } from './blender.ts';
import { buildAssets } from './build.ts';
import { assetStatuses, checkAssets } from './check.ts';
import { doctor } from './doctor.ts';
import { generateAsset } from './gen.ts';
import { assetPaths } from './paths.ts';

const USAGE = `Használat: node tools/assets/cli.ts <parancs>
  doctor                     Blender-verzió és füstteszt
  gen [id…] [--all]          recept → nyers kimenet, előnézet, manifest (alapból az elavultak)
  status                     melyik asset friss, elavult, átvett
  build                      nyers kimenet → public/assets, manifest, assetIds.gen.ts
  check                      elavultság, szerződés, generált azonosítók (CI)
Kapcsolók: --verbose (a Blender teljes kimenete), --no-build (gen után nincs build)`;

const STATE_LABELS = {
  fresh: 'friss',
  stale: 'elavult',
  missing: 'nincs generálva',
  adopted: 'átvett',
  orphan: 'nincs receptje',
} as const;

async function main(argv: readonly string[]): Promise<number> {
  const [command, ...rest] = argv;
  const flags = new Set(rest.filter((arg) => arg.startsWith('--')));
  const ids = rest.filter((arg) => !arg.startsWith('--'));
  const verbose = flags.has('--verbose');
  const paths = assetPaths();

  switch (command) {
    case 'doctor':
      return doctor(paths, verbose);

    case 'gen': {
      const blender = findBlender();
      if (!blender) {
        console.error('HIBA  Blender nem található; futtasd: pnpm assets:doctor');
        return 1;
      }
      const statuses = assetStatuses(paths);
      const known = new Set(statuses.filter((s) => s.state !== 'orphan').map((s) => s.id));
      const unknown = ids.filter((id) => !known.has(id));
      if (unknown.length > 0) {
        console.error(`HIBA  nincs ilyen recept: ${unknown.join(', ')}`);
        return 1;
      }
      const targets =
        ids.length > 0
          ? ids
          : statuses
              .filter((s) =>
                flags.has('--all')
                  ? s.state !== 'orphan' && s.state !== 'adopted'
                  : s.state === 'stale' || s.state === 'missing',
              )
              .map((s) => s.id);
      if (targets.length === 0) {
        process.stdout.write('Minden asset friss; --all újragenerál mindent.\n');
      }
      for (const id of targets) {
        const started = Date.now();
        process.stdout.write(`${id}:\n`);
        await generateAsset(paths, blender, id, verbose);
        process.stdout.write(`  kész, ${((Date.now() - started) / 1000).toFixed(1)} s\n`);
      }
      if (!flags.has('--no-build')) {
        await runBuild(paths);
      }
      return 0;
    }

    case 'status': {
      for (const status of assetStatuses(paths)) {
        process.stdout.write(
          `${status.id.padEnd(16)} ${STATE_LABELS[status.state].padEnd(16)} ${status.items} elem\n`,
        );
      }
      return 0;
    }

    case 'build':
      await runBuild(paths);
      return 0;

    case 'check': {
      const problems = await checkAssets(paths);
      for (const problem of problems) {
        console.error(`HIBA  ${problem}`);
      }
      if (problems.length === 0) {
        process.stdout.write('Az assetek frissek, és megfelelnek a szerződésnek.\n');
      }
      return problems.length === 0 ? 0 : 1;
    }

    default:
      console.error(USAGE);
      return command ? 1 : 0;
  }
}

async function runBuild(paths: ReturnType<typeof assetPaths>): Promise<void> {
  const report = await buildAssets(paths);
  const changes = [
    report.written.length > 0 ? `${report.written.length} új fájl` : '',
    report.removed.length > 0 ? `${report.removed.length} törölve` : '',
    report.codegenChanged ? 'assetIds.gen.ts frissítve' : '',
  ].filter(Boolean);
  process.stdout.write(
    `assets: public/assets kész${changes.length > 0 ? ` (${changes.join(', ')})` : ''}\n`,
  );
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`HIBA  ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  },
);
