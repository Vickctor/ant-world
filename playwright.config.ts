import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCi = Boolean(process.env.CI);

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
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCi,
    timeout: 120_000,
  },
});
