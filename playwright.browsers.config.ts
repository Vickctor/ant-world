import { defineConfig } from '@playwright/test';

const PORT = 4175;

/**
 * The game in the other browsers installed on this Mac (M11-04), not part of CI: the real
 * Firefox with a profile of its own, and Safari's engine in a window of its own.
 *
 *   pnpm test:browsers
 */
export default defineConfig({
  testDir: 'tests/browsers',
  testMatch: '**/*.browser.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 3 * 60_000,
  expect: { timeout: 30_000 },
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    headless: true,
    serviceWorkers: 'block',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
