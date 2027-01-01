import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * What the animals do to each other, and the journal's page of those watched (MV-06), to
 * perf-results/food-web/, for looking at by eye; and how much ten minutes of watching brings.
 *
 * Run: `pnpm test:perf foodWeb` (needs Google Chrome installed).
 */
const OUT_DIR = 'perf-results/food-web';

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
  page
    .getByTestId(id)
    .evaluate((button: HTMLElement) => button.click(), undefined, { timeout: 60_000 });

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

/** The scene has been written in the journal: so it was on the screen. */
const noted = (page: Page, id: string, ms: number) =>
  expect(page.locator(`[data-testid="sighting-notice"][data-sighting="${id}"]`)).toBeAttached({
    timeout: ms,
  });

test('a moth in the web', async ({ page }) => {
  const errors = await open(page);
  // The spider spins across the ants' way to the aphids: they have to find those first.
  await click(page, 'speed-20');
  await expect(async () => {
    await click(page, 'debug-web');
    await expect(page.getByRole('group', { name: 'Pókháló az úton' })).toBeAttached({
      timeout: 4_000,
    });
  }).toPass({ timeout: 120_000 });
  await click(page, 'speed-1');
  await click(page, 'debug-show-web');
  await page.waitForTimeout(3_000);
  await page.screenshot({ path: `${OUT_DIR}/web-screen.png` });
  await record(page, 36, 45);
  await noted(page, 'webCatch', 60_000);
  await page.waitForTimeout(9_000);
  await develop(page, 'web');
  expect(errors).toEqual([]);
});

test('a cricket by the toad', async ({ page }) => {
  const errors = await open(page);
  await click(page, 'debug-toad');
  await click(page, 'debug-show-toad');
  await record(page, 50, 10);
  await noted(page, 'cricketEscape', 90_000);
  await develop(page, 'cricket');
  expect(errors).toEqual([]);
});

test('a dragonfly and its fly', async ({ page }) => {
  await setClock(page, 10);
  const errors = await open(page);
  await record(page, 40, 4);
  await noted(page, 'dragonflyHunt', 170_000);
  await develop(page, 'dragonfly');
  expect(errors).toEqual([]);
});

test('a pair of fireflies', async ({ page }) => {
  await setClock(page, 22);
  const errors = await open(page);
  await click(page, 'debug-time-midnight');
  const from = Date.now();
  await record(page, 30, 20);
  await noted(page, 'fireflyPair', 170_000);
  process.stdout.write(`the pair after ${Math.round((Date.now() - from) / 1_000)} s\n`);
  await develop(page, 'fireflies');
  expect(errors).toEqual([]);
});

test('the robin and its caterpillar', async ({ page }) => {
  const errors = await open(page);
  await expect(async () => {
    await click(page, 'debug-bird');
    await expect(page.getByTestId('sighting-mark')).toBeAttached({ timeout: 20_000 });
    await click(page, 'debug-show-guest');
    await record(page, 50, 10);
    await noted(page, 'robinMeal', 50_000);
  }).toPass({ timeout: 400_000 });
  await develop(page, 'robin');
  expect(errors).toEqual([]);
});

test('the hedgehog and its worm', async ({ page }) => {
  const errors = await open(page);
  await click(page, 'debug-time-dusk');
  await click(page, 'debug-hedgehog');
  await page.waitForTimeout(1_500);
  await record(page, 30, 25);
  await expect(async () => {
    await click(page, 'debug-show-guest');
    await noted(page, 'hedgehogMeal', 4_000);
  }).toPass({ timeout: 200_000 });
  await page.waitForTimeout(1_500);
  await develop(page, 'hedgehog');
  // Its page in the journal, by the note.
  await page.getByTestId('sighting-notice').getByRole('button').first().click();
  await expect(page.getByTestId('journal-sighting-detail')).toBeVisible();
  await page.screenshot({ path: `${OUT_DIR}/journal.png` });
  await page.getByTestId('sighting-antlionStrike').click();
  await page.screenshot({ path: `${OUT_DIR}/journal-empty.png` });
  expect(errors).toEqual([]);
});

/** The page believes it is `hour` o'clock: the visitors keep to the clock, not to the light shown. */
const setClock = (page: Page, hour: number) =>
  page.addInitScript((at) => {
    const real = Date;
    const day = new real();
    const offset = new real(day.getFullYear(), day.getMonth(), day.getDate(), at).getTime() - +day;
    const now = () => real.now() + offset;
    window.Date = new Proxy(real, {
      construct: (target, args) => Reflect.construct(target, args.length > 0 ? args : [now()]),
      get: (target, key) => (key === 'now' ? now : Reflect.get(target, key)),
    });
  }, hour);

for (const hour of [10, 22]) {
  test(`ten minutes of watching from ${hour} o'clock`, async ({ page }) => {
    await setClock(page, hour);
    const errors = await open(page);
    if (hour === 22) await click(page, 'debug-time-midnight');
    const from = Date.now();
    const told = (what: string) =>
      process.stdout.write(`${hour}: ${Math.round((Date.now() - from) / 1_000)} s ${what}\n`);
    const seen = new Set<string>();
    let visitor = false;
    while (Date.now() - from < 600_000) {
      await page.waitForTimeout(2_000);
      const notice = page.getByTestId('sighting-notice');
      const id = (await notice.count()) > 0 ? await notice.getAttribute('data-sighting') : null;
      if (id && !seen.has(id)) told(id);
      if (id) seen.add(id);
      const here = (await page.getByTestId('sighting-mark').count()) > 0;
      if (here && !visitor) told('a visitor');
      visitor = here;
    }
    await page.keyboard.press('j');
    await page.getByTestId('field-journal-tab-sightings').click();
    const places = page.locator('[data-testid^="sighting-"][data-seen="true"]');
    told(`seen in all: ${await places.count()}`);
    await page.screenshot({ path: `${OUT_DIR}/ten-minutes-${hour}.png` });
    expect(errors).toEqual([]);
  });
}
