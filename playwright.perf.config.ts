import { defineConfig } from '@playwright/test';

const PORT = 4174;

/**
 * Local performance measurements (not part of CI: the CI machines have no GPU).
 * Runs the installed Google Chrome headless, which uses the real GPU for WebGPU and WebGL 2;
 * Playwright's bundled Chromium falls back to a software adapter for WebGPU.
 *
 *   pnpm test:perf
 */
export default defineConfig({
  testDir: 'tests/perf',
  testMatch: '**/*.perf.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 15 * 60_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    headless: true,
    serviceWorkers: 'block',
    viewport: { width: 1920, height: 1080 },
    // `HV_DPR=2`: a high-density display.
    deviceScaleFactor: Number(process.env.HV_DPR ?? 1),
    launchOptions: {
      // Unquantized GPU timestamps (Chrome rounds them to 100 µs otherwise).
      // Frames as fast as they come, not in steps of the display's 16.7 ms (MR-01).
      args: [
        '--enable-webgpu-developer-features',
        '--disable-frame-rate-limit',
        '--disable-gpu-vsync',
      ],
    },
  },
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
