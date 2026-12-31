import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * The toad, the lizard, the hedgehog and the squirrel (MV-05), to perf-results/big-animals/, for
 * looking at by eye.
 *
 * Run: `pnpm test:perf bigAnimals` (needs Google Chrome installed).
 */
const OUT_DIR = 'perf-results/big-animals';

/** The page keeps the last pictures of the canvas, so a strike can be looked at afterwards. */
interface Reel {
  frames: ImageBitmap[];
  running: boolean;
}
declare global {
  interface Window {
    reel?: Reel;
  }
}

const click = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((button: HTMLElement) => button.click());

async function open(page: Page): Promise<string[]> {
  mkdirSync(OUT_DIR, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      'hangyavilag.settings',
      JSON.stringify({ quality: 'medium', qualityFrom: 'player', sparing: false }),
    ),
  );
  await page.goto('/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=200');
  await expect(page.getByTestId('debug-weather')).toBeVisible({ timeout: 60_000 });
  for (const id of ['season-summer', 'weather-clear', 'time-noon', 'see-garden']) {
    await click(page, `debug-${id}`);
  }
  await page.waitForTimeout(1_500);
  return errors;
}

/** Keeps the last `keep` pictures of the canvas, one in every `every` frames. */
const record = (page: Page, keep: number, every: number) =>
  page.evaluate(
    ([most, nth]) => {
      const canvas = document.querySelector('canvas');
      const reel: Reel = { frames: [], running: true };
      window.reel = reel;
      let k = 0;
      const step = async () => {
        if (!reel.running || !canvas) return;
        requestAnimationFrame(step);
        if (k++ % nth !== 0) return;
        const picture = await createImageBitmap(canvas, { resizeWidth: 900, resizeQuality: 'low' });
        reel.frames.push(picture);
        if (reel.frames.length > most) reel.frames.shift()?.close();
      };
      requestAnimationFrame(step);
    },
    [keep, every] as const,
  );

/** Stops the reel and writes its pictures. */
async function develop(page: Page, name: string): Promise<void> {
  const pictures = await page.evaluate(() => {
    const reel = window.reel;
    if (!reel) return [];
    reel.running = false;
    return reel.frames.map((frame) => {
      const canvas = document.createElement('canvas');
      canvas.width = frame.width;
      canvas.height = frame.height;
      canvas.getContext('2d')?.drawImage(frame, 0, 0);
      return canvas.toDataURL('image/png').split(',')[1] ?? '';
    });
  });
  for (const [k, data] of pictures.entries()) {
    const file = `${OUT_DIR}/${name}-${String(k).padStart(2, '0')}.png`;
    writeFileSync(file, Buffer.from(data, 'base64'));
  }
}

for (const kind of ['toad', 'lizard'] as const) {
  test(`the ${kind} comes, sits and strikes`, async ({ page }) => {
    const errors = await open(page);
    await click(page, `debug-${kind}`);
    await expect(page.getByTestId(`debug-show-${kind}`)).toBeAttached({ timeout: 10_000 });
    await click(page, `debug-show-${kind}`);
    await record(page, 24, 40);
    await page.waitForTimeout(9_000);
    await develop(page, `${kind}-comes`);
    await page.screenshot({ path: `${OUT_DIR}/${kind}.png` });
    const tries = page.getByTestId('debug-beast-tries');
    const before = (await tries.getAttribute('data-value')) ?? '0';
    await record(page, 40, 6);
    await expect(tries).not.toHaveAttribute('data-value', before, { timeout: 400_000 });
    await page.waitForTimeout(700);
    await develop(page, `${kind}-strikes`);
    expect(errors).toEqual([]);
  });
}

for (const kind of ['squirrel', 'hedgehog'] as const) {
  test(`the ${kind} passes through`, async ({ page }) => {
    const errors = await open(page);
    if (kind === 'hedgehog') await click(page, 'debug-time-dusk');
    await click(page, `debug-${kind}`);
    await page.waitForTimeout(1_500);
    await click(page, 'debug-show-guest');
    await record(page, 60, kind === 'squirrel' ? 60 : 240);
    for (let k = 0; k < (kind === 'squirrel' ? 4 : 9); k++) {
      await page.waitForTimeout(5_000);
      await page.screenshot({ path: `${OUT_DIR}/${kind}-screen-${k}.png` });
      await click(page, 'debug-show-guest');
    }
    await develop(page, kind);
    expect(errors).toEqual([]);
  });
}
