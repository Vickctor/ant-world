import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';

const MAC_APP = '/Applications/Blender.app/Contents/MacOS/Blender';

export interface BlenderBinary {
  readonly path: string;
  /** How it was found: the BLENDER_BIN variable, the macOS app, or the PATH. */
  readonly source: 'BLENDER_BIN' | 'Blender.app' | 'PATH';
}

/** Finds Blender: `$BLENDER_BIN`, then the macOS app, then `blender` on the PATH. */
export function findBlender(env: NodeJS.ProcessEnv = process.env): BlenderBinary | null {
  const fromEnv = env.BLENDER_BIN;
  if (fromEnv) {
    return existsSync(fromEnv) ? { path: fromEnv, source: 'BLENDER_BIN' } : null;
  }
  if (existsSync(MAC_APP)) {
    return { path: MAC_APP, source: 'Blender.app' };
  }
  for (const dir of (env.PATH ?? '').split(delimiter)) {
    const candidate = join(dir, 'blender');
    if (dir && existsSync(candidate)) {
      return { path: candidate, source: 'PATH' };
    }
  }
  return null;
}

/** `5.3.1` from `blender --version`, or null if it does not run. */
export function blenderVersion(binary: BlenderBinary): string | null {
  const result = spawnSync(binary.path, ['--version'], { encoding: 'utf8' });
  const match = /Blender (\d+\.\d+(?:\.\d+)?)/.exec(result.stdout ?? '');
  return match?.[1] ?? null;
}

export interface BlenderRun {
  readonly code: number;
  /** Everything Blender printed, stdout and stderr interleaved. */
  readonly log: string;
}

/**
 * Runs a Python script in background Blender with the factory settings:
 * `blender --background --factory-startup --python-exit-code 1 --python <script> -- <args>`.
 * Lines the pipeline prints with a `hvart:` prefix are echoed as they come; `verbose` echoes
 * everything.
 */
export function runBlender(
  binary: BlenderBinary,
  script: string,
  args: readonly string[],
  verbose = false,
): Promise<BlenderRun> {
  const argv = [
    '--background',
    '--factory-startup',
    '--python-exit-code',
    '1',
    '--python',
    script,
    '--',
    ...args,
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(binary.path, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    let pending = '';
    const onData = (chunk: Buffer): void => {
      const text = chunk.toString('utf8');
      log += text;
      pending += text;
      const lines = pending.split('\n');
      pending = lines.pop() ?? '';
      for (const line of lines) {
        if (verbose) {
          process.stdout.write(`${line}\n`);
        } else if (line.startsWith('hvart: ')) {
          process.stdout.write(`  ${line.slice('hvart: '.length)}\n`);
        }
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? 1, log }));
  });
}

/** The last lines of a failed run's log, for the error report. */
export function logTail(log: string, lines = 40): string {
  return log.trimEnd().split('\n').slice(-lines).join('\n');
}
