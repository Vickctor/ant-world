import { expect, type Locator, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * The saves page (M2-04, ADR-0036): export and import, the days' copies, the state before the
 * last change, the restore page of a broken save, and the quiet fall back to an older copy.
 * The browser's clock is Playwright's, so a test can move to the next day.
 */

const DAY = 86_400_000;
const START = new Date('2027-05-01T09:00:00');

async function value(page: Page, testId: string): Promise<number> {
  return Number(await page.getByTestId(testId).getAttribute('data-value'));
}

async function openGame(page: Page): Promise<void> {
  await openColony(page, '/?debug&scene=off');
  await expect(page.getByTestId('debug-panel')).toBeVisible();
  await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(20);
}

/** Pauses the loop (if it runs), saves, and returns the tick that was written. */
async function pauseAndSave(page: Page): Promise<number> {
  const pause = page.getByTestId('debug-pause');
  if ((await pause.getAttribute('aria-pressed')) !== 'true') await pause.click();
  await page.waitForTimeout(400); // the panel catches up with the paused state
  const tick = await value(page, 'debug-tick');
  await page.getByTestId('debug-save-now').click();
  await expect.poll(() => value(page, 'debug-save-tick')).toBe(tick);
  return tick;
}

/** Lets the loop run on until the tick has moved. */
async function runOn(page: Page): Promise<void> {
  const tick = await value(page, 'debug-tick');
  await page.getByTestId('debug-pause').click();
  await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(tick + 20);
}

/** A day went by: the game caught it up, and its summary is read and closed (M2-06). */
async function readSummary(page: Page): Promise<void> {
  const summary = page.getByTestId('away-summary');
  await expect(summary).toBeVisible();
  await page.getByTestId('field-journal-close').click();
  await expect(summary).toBeHidden();
}

async function openSaves(page: Page): Promise<void> {
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-open-saves').click();
  await expect(page.getByTestId('saves')).toBeVisible();
}

/** Clicks a button that asks twice, and says yes both times. */
async function confirmTwice(scope: Locator, testId: string) {
  await scope.getByTestId(testId).click();
  await scope.getByTestId(`${testId}-yes`).click();
  await scope.getByTestId(`${testId}-yes`).click();
}

/** Spoils the checksum of the ring's records: all of them, or only the latest. */
async function spoilRing(page: Page, onlyLatest: boolean): Promise<void> {
  await page.evaluate(async (latestOnly) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('hangyavilag');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('saves', 'readwrite');
    const store = tx.objectStore('saves');
    const keys = await new Promise<IDBValidKey[]>((resolve) => {
      const request = store.getAllKeys();
      request.onsuccess = () => resolve(request.result);
    });
    const slots = await Promise.all(
      keys.map(
        (key) =>
          new Promise<{ key: IDBValidKey; slot: { seq: number; save: { checksum: number } } }>(
            (resolve) => {
              const request = store.get(key);
              request.onsuccess = () => resolve({ key, slot: request.result });
            },
          ),
      ),
    );
    slots.sort((a, b) => b.slot.seq - a.slot.seq);
    for (const { key, slot } of latestOnly ? slots.slice(0, 1) : slots) {
      slot.save.checksum = 1;
      store.put(slot, key);
    }
    await new Promise((resolve) => {
      tx.oncomplete = resolve;
    });
    db.close();
  }, onlyLatest);
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: START });
});

test('exports the colony to a file and imports it back, keeping the state it replaced', async ({
  page,
}) => {
  await openGame(page);
  const exported = await pauseAndSave(page);
  await openSaves(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('save-export').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^hangyavilag-.+-2027-05-01-\d{4}\.hvsave$/);
  const file = await download.path();
  await page.getByTestId('saves-close').click();

  await runOn(page);
  await openSaves(page);
  await page.getByTestId('save-import-file').setInputFiles(file);
  const pending = page.getByTestId('save-import-pending');
  await expect(pending).toContainText('normál mód');
  await confirmTwice(pending, 'save-import-load');

  // The page starts again with the file's colony, at the exported moment.
  await expect(page.getByTestId('debug-started')).toContainText('mentésből');
  expect(await value(page, 'debug-loaded-tick')).toBe(exported);
  await openSaves(page);
  await expect(page.getByTestId('save-copy-previous')).toContainText('a fájl betöltése előtt');
});

test('a file that is not a save is refused, and nothing changes', async ({ page }) => {
  await openGame(page);
  await openSaves(page);
  await page.getByTestId('save-import-file').setInputFiles({
    name: 'level.hvsave',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('not a save'),
  });
  await expect(page.getByTestId('save-import-problem')).toBeVisible();
  await expect(page.getByTestId('save-import-pending')).toHaveCount(0);
});

test("brings back yesterday's copy, and then the state it replaced", async ({ page }) => {
  await openGame(page);
  const yesterday = await pauseAndSave(page);
  await runOn(page);
  await page.clock.setSystemTime(START.getTime() + DAY);
  await readSummary(page);
  const today = await pauseAndSave(page);
  expect(today).toBeGreaterThan(yesterday);

  await openSaves(page);
  await expect(page.getByTestId('save-copy-daily')).toHaveCount(2);
  const oldest = page.getByTestId('save-copy-daily').last();
  await expect(oldest).toContainText('tegnap');
  await confirmTwice(oldest, 'save-restore-daily');
  await expect(page.getByTestId('debug-started')).toContainText('mentésből');
  expect(await value(page, 'debug-loaded-tick')).toBe(yesterday);
  // Yesterday's colony has a day to catch up, and tells it.
  await readSummary(page);

  // The state before the restore comes back the same way, and swaps places with it.
  await pauseAndSave(page);
  await openSaves(page);
  const previous = page.getByTestId('save-copy-previous');
  await expect(previous).toContainText('a visszatöltés előtt');
  await confirmTwice(previous, 'save-restore-previous');
  // The page was already started from a save: wait for the new start's tick.
  await expect.poll(() => value(page, 'debug-loaded-tick')).toBe(today);
});

test('a broken save opens the restore page, and a daily copy brings the colony back', async ({
  page,
}) => {
  await openGame(page);
  const saved = await pauseAndSave(page);
  await spoilRing(page, false);
  await page.reload();

  const restore = page.getByTestId('restore');
  await expect(restore).toBeVisible();
  await expect(restore).toContainText('megsérült');
  await expect(page.getByTestId('debug-panel')).toHaveCount(0);
  await expect(page.getByTestId('save-copy-latest')).toContainText('nem tölthető be');
  const daily = page.getByTestId('save-copy-daily');
  await confirmTwice(daily, 'save-restore-daily');

  await expect(page.getByTestId('debug-started')).toContainText('mentésből');
  expect(await value(page, 'debug-loaded-tick')).toBe(saved);
});

test('a broken latest save falls back to the copy before it, and says so', async ({ page }) => {
  await openGame(page);
  const older = await pauseAndSave(page);
  await runOn(page);
  await pauseAndSave(page);
  await spoilRing(page, true);
  await page.reload();

  await expect(page.getByTestId('debug-started')).toContainText('1. régebbi másolatból');
  expect(await value(page, 'debug-loaded-tick')).toBe(older);
  await expect(page.getByTestId('save-fell-back')).toBeVisible();
});
