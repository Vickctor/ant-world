import { adoptAsset } from './adopt.ts';
import { type BlenderBinary, findBlender } from './blender.ts';
import { buildAssets } from './build.ts';
import { assetStatuses, checkAssets } from './check.ts';
import { doctor } from './doctor.ts';
import { exportAdopted } from './exportAdopted.ts';
import { generateAsset } from './gen.ts';
import { assetPaths } from './paths.ts';
import { readSourceManifest } from './sourceManifest.ts';

const USAGE = `Használat: node tools/assets/cli.ts <parancs>
  doctor                     Blender-verzió és füstteszt
  gen [id…] [--all]          recept → nyers kimenet, előnézet, manifest (alapból az elavultak);
                             átvett assetnél csak a szkript tulajdonú részeket generálja újra
  adopt <id> [--part <rész>…] kézi tulajdonba veszi az assetet vagy egyes részeit
  export <id>                az átvett .blend ellenőrzése, exportja és előnézete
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

interface Arguments {
  readonly ids: string[];
  readonly flags: Set<string>;
  /** Values of `--part <name>` (or `--part=<name>`), in order. */
  readonly parts: string[];
}

function parseArguments(rest: readonly string[]): Arguments {
  const parsed: Arguments = { ids: [], flags: new Set(), parts: [] };
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i] as string;
    if (arg === '--part') {
      const value = rest[++i];
      if (!value || value.startsWith('--')) {
        throw new Error('a --part után add meg a rész nevét (pl. --part action.walk)');
      }
      parsed.parts.push(value);
    } else if (arg.startsWith('--part=')) {
      parsed.parts.push(arg.slice('--part='.length));
    } else if (arg.startsWith('--')) {
      parsed.flags.add(arg);
    } else {
      parsed.ids.push(arg);
    }
  }
  return parsed;
}

function requireBlender(): BlenderBinary | null {
  const blender = findBlender();
  if (!blender) {
    console.error('HIBA  Blender nem található; futtasd: pnpm assets:doctor');
  }
  return blender;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
async function main(argv: readonly string[]): Promise<number> {
  const [command, ...rest] = argv;
  const { ids, flags, parts } = parseArguments(rest);
  const verbose = flags.has('--verbose');
  const paths = assetPaths();

  switch (command) {
    case 'doctor':
      return doctor(paths, verbose);

    case 'gen': {
      const blender = requireBlender();
      if (!blender) return 1;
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
      const adopted = new Set(statuses.filter((s) => s.state === 'adopted').map((s) => s.id));
      for (const id of targets) {
        const started = Date.now();
        process.stdout.write(`${id}:\n`);
        if (adopted.has(id)) {
          const result = await exportAdopted(paths, blender, id, true, verbose);
          process.stdout.write(
            `  átvett: csak a szkript részei készültek újra (${result.regenerated.join(', ')})\n  biztonsági másolat: ${result.backup}\n`,
          );
        } else {
          await generateAsset(paths, blender, id, verbose);
        }
        process.stdout.write(`  kész, ${((Date.now() - started) / 1000).toFixed(1)} s\n`);
      }
      if (!flags.has('--no-build')) {
        await runBuild(paths);
      }
      return 0;
    }

    case 'adopt':
    case 'export': {
      const [id, ...extra] = ids;
      if (!id || extra.length > 0) {
        console.error(USAGE);
        return 1;
      }
      const blender = requireBlender();
      if (!blender) return 1;
      if (command === 'adopt') {
        const result = await adoptAsset(paths, blender, id, parts, verbose);
        if (result.copied) {
          process.stdout.write(`${id}: átvéve: assets-src/blend/adopted/${id}.blend\n`);
        }
        process.stdout.write(
          `  kézi: ${result.hand.join(', ') || '–'}\n  a szkripté: ${result.script.join(', ') || '–'}\n`,
        );
      } else {
        await exportAdopted(paths, blender, id, false, verbose);
        process.stdout.write(`${id}: exportálva az átvett fájlból\n`);
      }
      await runBuild(paths);
      return 0;
    }

    case 'status': {
      const manifest = readSourceManifest(paths);
      for (const status of assetStatuses(paths)) {
        const owned = Object.entries(manifest.assets[status.id]?.parts ?? {});
        const hand = owned.filter(([, part]) => part.owner === 'hand').map(([name]) => name);
        const detail =
          status.state === 'adopted'
            ? hand.length === owned.length
              ? ' · minden része kézi'
              : ` · kézi: ${hand.join(', ') || '–'}`
            : '';
        process.stdout.write(
          `${status.id.padEnd(16)} ${STATE_LABELS[status.state].padEnd(16)} ${status.items} elem${detail}\n`,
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
