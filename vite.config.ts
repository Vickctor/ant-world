import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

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

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
  },
  resolve: {
    alias: layerAliases(),
  },
  build: {
    sourcemap: true,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    environment: 'node',
    // Scenario tests run minutes of headless simulation; a CI runner takes about
    // twice as long as a dev machine, so the 5 s default is too tight for them.
    testTimeout: 30_000,
  },
});
