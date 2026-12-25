import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCi = Boolean(process.env.CI);

/**
 * Every test starts on the low quality tier (M1-12): no shadow, thin grass. CI draws the 3D
 * scene with software WebGL, where the medium tier made the scene tests take minutes; what
 * they check does not depend on the tier. The quality test clears it.
 */
const LOW_QUALITY = {
  cookies: [],
  origins: [
    {
      origin: `http://localhost:${PORT}`,
      localStorage: [{ name: 'hangyavilag.settings', value: JSON.stringify({ quality: 'low' }) }],
    },
  ],
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  // The list reporter puts every test's time (and the smoke test's frame time) in the CI log.
  reporter: isCi ? [['list'], ['github'], ['html', { open: 'never' }]] : 'list',
  // CI draws the 3D scene with software WebGL, slowly: a click needs a few frames before the
  // game answers (the model applies commands at the next step), so assertions wait longer there.
  expect: { timeout: isCi ? 20_000 : 5_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    storageState: LOW_QUALITY,
    // Every test sees the build as it is now; offline.spec.ts turns the kept files on (ADR-0153).
    serviceWorkers: 'block',
  },
  // The console covers the bottom 246 px (ADR-0105): the game is laid out for 1366 px and up.
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        // CI's macOS runners have a graphics card, which a headless browser uses only if asked.
        launchOptions: { args: isCi && process.platform === 'darwin' ? ['--use-angle=metal'] : [] },
      },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCi,
    timeout: 120_000,
  },
});
