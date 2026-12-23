import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const OUT_DIR = 'perf-results/portraits';

/** Shoots the animals of the console's portraits on blue; `tools/art/console/portrait.py` cuts them out. */
test('the portraits\u2019 animals', async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  for (const id of ['ant_worker', 'ant_queen', 'prey_spider', 'prey_caterpillar']) {
    await page.goto(`/?viewer=${id}&ground=blue`);
    await expect(page.getByTestId('viewer-panel')).toHaveAttribute('data-status', 'running');
    await page.getByRole('button', { name: 'közelről' }).first().click();
    await page.addStyleTag({ content: '[data-testid="viewer-panel"] { visibility: hidden; }' });
    await page.mouse.move(960, 540);
    for (let k = 0; k < 4; k++) await page.mouse.wheel(0, -100);
    // The caterpillar is long: from a turned camera it fits a narrow picture.
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(960 + (TURN[id] ?? 0), 540, { steps: 8 });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(1_500);
    await page.screenshot({ path: `${OUT_DIR}/${id}.png` });
  }
});

/** How far the camera is dragged round each animal (px), so it stands along the picture. */
const TURN: Readonly<Record<string, number>> = {
  ant_worker: 200,
  ant_queen: 200,
  prey_spider: 160,
  prey_caterpillar: 90,
};
