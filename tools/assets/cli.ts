import { adoptAsset } from './adopt.ts';
import { type BlenderBinary, findBlender } from './blender.ts';
import { buildAssets } from './build.ts';
import { type AssetStatus, assetStatuses, checkAssets } from './check.ts';
import { doctor } from './doctor.ts';
import { exportAdopted } from './exportAdopted.ts';
import { generateAsset } from './gen.ts';
import { type AssetPaths, assetPaths } from './paths.ts';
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

/** What a command is given; it answers the exit code. */
interface Call extends Arguments {
  readonly paths: AssetPaths;
  readonly verbose: boolean;
}

/** The recipes to generate: the named ones, all, or by default the stale ones. */
function genTargets({ ids, flags }: Arguments, statuses: readonly AssetStatus[]): string[] {
  if (ids.length > 0) return ids;
  const wanted = flags.has('--all')
    ? ({ state }: AssetStatus) => state !== 'orphan' && state !== 'adopted'
    : ({ state }: AssetStatus) => state === 'stale' || state === 'missing';
  return statuses.filter(wanted).map(({ id }) => id);
}

async function generateOne(call: Call, blender: BlenderBinary, id: string, adopted: boolean) {
  const { paths, verbose } = call;
  const started = Date.now();
  process.stdout.write(`${id}:\n`);
  if (adopted) {
    const result = await exportAdopted(paths, blender, id, true, verbose);
    process.stdout.write(
      `  átvett: csak a szkript részei készültek újra (${result.regenerated.join(', ')})\n  biztonsági másolat: ${result.backup}\n`,
    );
  } else {
    await generateAsset(paths, blender, id, verbose);
  }
  process.stdout.write(`  kész, ${((Date.now() - started) / 1000).toFixed(1)} s\n`);
}

async function gen(call: Call): Promise<number> {
  const blender = requireBlender();
  if (!blender) return 1;
  const statuses = assetStatuses(call.paths);
  const known = new Set(statuses.filter((s) => s.state !== 'orphan').map((s) => s.id));
  const unknown = call.ids.filter((id) => !known.has(id));
  if (unknown.length > 0) {
    console.error(`HIBA  nincs ilyen recept: ${unknown.join(', ')}`);
    return 1;
  }
  const targets = genTargets(call, statuses);
  if (targets.length === 0) {
    process.stdout.write('Minden asset friss; --all újragenerál mindent.\n');
  }
  const adopted = new Set(statuses.filter((s) => s.state === 'adopted').map((s) => s.id));
  for (const id of targets) await generateOne(call, blender, id, adopted.has(id));
  if (!call.flags.has('--no-build')) await runBuild(call.paths);
  return 0;
}

/** Runs `work` on the one asset named, then the build. */
async function onOneAsset(
  { ids, paths }: Call,
  work: (blender: BlenderBinary, id: string) => Promise<void>,
): Promise<number> {
  const [id, ...extra] = ids;
  if (!id || extra.length > 0) {
    console.error(USAGE);
    return 1;
  }
  const blender = requireBlender();
  if (!blender) return 1;
  await work(blender, id);
  await runBuild(paths);
  return 0;
}

const adopt = (call: Call) =>
  onOneAsset(call, async (blender, id) => {
    const result = await adoptAsset(call.paths, blender, id, call.parts, call.verbose);
    if (result.copied) {
      process.stdout.write(`${id}: átvéve: assets-src/blend/adopted/${id}.blend\n`);
    }
    process.stdout.write(
      `  kézi: ${result.hand.join(', ') || '–'}\n  a szkripté: ${result.script.join(', ') || '–'}\n`,
    );
  });

const exportOne = (call: Call) =>
  onOneAsset(call, async (blender, id) => {
    await exportAdopted(call.paths, blender, id, false, call.verbose);
    process.stdout.write(`${id}: exportálva az átvett fájlból\n`);
  });

function status({ paths }: Call): number {
  const manifest = readSourceManifest(paths);
  for (const { id, state, items } of assetStatuses(paths)) {
    const owned = Object.entries(manifest.assets[id]?.parts ?? {});
    const hand = owned.filter(([, part]) => part.owner === 'hand').map(([name]) => name);
    const whole = hand.length === owned.length;
    const parts = whole ? ' · minden része kézi' : ` · kézi: ${hand.join(', ') || '–'}`;
    const detail = state === 'adopted' ? parts : '';
    process.stdout.write(
      `${id.padEnd(16)} ${STATE_LABELS[state].padEnd(16)} ${items} elem${detail}\n`,
    );
  }
  return 0;
}

async function check({ paths }: Call): Promise<number> {
  const problems = await checkAssets(paths);
  for (const problem of problems) console.error(`HIBA  ${problem}`);
  if (problems.length > 0) return 1;
  process.stdout.write('Az assetek frissek, és megfelelnek a szerződésnek.\n');
  return 0;
}

const COMMANDS: Readonly<Record<string, (call: Call) => number | Promise<number>>> = {
  doctor: ({ paths, verbose }) => doctor(paths, verbose),
  gen,
  adopt,
  export: exportOne,
  status,
  build: async ({ paths }) => {
    await runBuild(paths);
    return 0;
  },
  check,
};

async function main(argv: readonly string[]): Promise<number> {
  const [command, ...rest] = argv;
  const parsed = parseArguments(rest);
  const run = command && Object.hasOwn(COMMANDS, command) ? COMMANDS[command] : undefined;
  if (!run) {
    console.error(USAGE);
    return command ? 1 : 0;
  }
  return run({ ...parsed, verbose: parsed.flags.has('--verbose'), paths: assetPaths() });
}

async function runBuild(paths: AssetPaths): Promise<void> {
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
