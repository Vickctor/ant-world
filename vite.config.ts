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

export default defineConfig({
  plugins: [react()],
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
  },
});
