import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { SAVE_SCHEMA_VERSION } from './src/domain/sim/SaveGame.ts';

/**
 * Layer aliases (@domain, @ui, ...) come from tsconfig.base.json, the single source of truth,
 * so the app, the tests and the type checker resolve them the same way.
 */
function layerAliases(): Record<string, string> {
  const tsconfig = JSON.parse(
    readFileSync(new URL('./tsconfig.base.json', import.meta.url), 'utf8'),
  );
  const paths: Record<string, string[]> = tsconfig.compilerOptions.paths;
  return Object.fromEntries(
    Object.entries(paths).map(([alias, [target]]) => [
      alias.replace(/\/\*$/, ''),
      fileURLToPath(new URL(String(target).replace(/\/\*$/, ''), import.meta.url)),
    ]),
  );
}

/** The build's version, written into every save's envelope (ADR-0018). */
function appVersion(): string {
  const manifest = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  return String(manifest.version);
}

/** The commit the build was made from, for a report of a problem (ADR-0156). */
function buildCommit(): string {
  try {
    const args = ['rev-parse', '--short=8', 'HEAD'];
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'dev';
  }
}

/**
 * `version.json` beside the page (M11-02, ADR-0185): an open game sees in it that a newer one is
 * out, and whether that writes newer saves. The same `build` as `BUILD` in src/app/appVersion.ts.
 */
function versionFile() {
  return {
    name: 'hangyavilag-version',
    apply: 'build' as const,
    generateBundle(this: { emitFile(file: object): string }) {
      const build = `${appVersion()} (${buildCommit()})`;
      const source = JSON.stringify({ build, saveSchema: SAVE_SCHEMA_VERSION });
      this.emitFile({ type: 'asset', fileName: 'version.json', source });
    },
  };
}

/** Holds a time budget (docs/ARCHITECTURE.md "Teljesítménykeret"). */
const TIMED_TEST = 'tests/scenario/catchUpPerf.test.ts';

export default defineConfig({
  plugins: [react(), versionFile()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
  },
  resolve: {
    alias: layerAliases(),
  },
  build: {
    sourcemap: true,
  },
  test: {
    environment: 'node',
    // Scenario tests run minutes of headless simulation; a CI runner takes about
    // twice as long as a dev machine, so the 5 s default is too tight for them.
    testTimeout: 30_000,
    projects: [
      {
        extends: true,
        test: {
          name: 'model',
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/e2e/**', 'node_modules/**', TIMED_TEST],
          sequence: { groupOrder: 0 },
        },
      },
      {
        // Alone, after all the others: next to them it would measure how busy the machine is.
        extends: true,
        test: { name: 'timed', include: [TIMED_TEST], sequence: { groupOrder: 1 } },
      },
    ],
  },
});
