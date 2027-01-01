import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';
import { startAt } from './support/startAt';

/** Raw number behind a debug value (the panel refreshes at 4 Hz). */
async function value(page: Page, testId: string): Promise<number> {
  return Number(await page.getByTestId(testId).getAttribute('data-value'));
}

/**
 * A clear morning, held: the weather and the time of day follow the machine's clock, and in a
 * drought's midday rest, in the rain or at night the ants stay in.
 */
async function holdClearMorning(page: Page): Promise<void> {
  await page.getByTestId('debug-weather-clear').click();
  await page.getByTestId('debug-time-morning').click();
}

test.describe('debug panel (/?debug)', () => {
  test.beforeEach(async ({ page }) => {
    // The ready dug nest (M3-04): the brood chambers' depths below are its.
    await page.goto('/?debug&scene=off&seed=42&nest=ready');
    await expect(page.getByTestId('debug-panel')).toBeVisible();
  });

  test('jumps eight hours ahead, and the colony has lived them (M2-05)', async ({ page }) => {
    await page.getByTestId('debug-phase-established').click();
    await expect(page.getByTestId('hud-phase')).toHaveText('Kolónia');
    await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(50);
    const bio = await value(page, 'debug-bio-ms');
    const world = await value(page, 'debug-world-ms');
    await page.getByTestId('debug-away-jump-480').click();
    // A busy machine's hitch of a few seconds is a gap too: it is the long one that counts.
    await expect.poll(() => value(page, 'debug-away-span')).toBeGreaterThanOrEqual(8 * 3_600_000);
    expect(await value(page, 'debug-away-gaps')).toBeGreaterThanOrEqual(1);
    expect(await value(page, 'debug-away-steps')).toBeGreaterThanOrEqual(96);
    expect(await value(page, 'debug-away-rested')).toBe(0);
    // The garden's time went on eight hours, the colony's biology six days and more (×20).
    expect((await value(page, 'debug-world-ms')) - world).toBeGreaterThanOrEqual(8 * 3_600_000);
    expect((await value(page, 'debug-bio-ms')) - bio).toBeGreaterThan(6 * 86_400_000);
    // …and it lives on.
    const tick = await value(page, 'debug-tick');
    await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(tick + 10);
  });

  test('tells what happened while the player was away, and again on request (M2-06)', async ({
    page,
  }) => {
    await page.getByTestId('debug-phase-established').click();
    await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(50);
    await page.getByTestId('debug-away-jump-480').click();
    const summary = page.getByTestId('away-summary');
    await expect(summary).toBeVisible();
    await expect(page.getByTestId('away-summary-text')).toContainText('telt el, amióta itt jártál');
    await expect(summary.locator('[data-row="workers"] td')).toHaveCount(2);
    await page.getByTestId('field-journal-close').click();
    await expect(summary).toBeHidden();
    // Its page in the field journal keeps it, until the next absence (M2-07).
    await page.getByTestId('journal-open').click();
    await page.getByTestId('field-journal-tab-away').click();
    await expect(summary).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('field-journal')).toBeHidden();
  });

  test('shows three observation tasks in the journal, and swaps one a day (M2-07b)', async ({
    page,
  }) => {
    await page.getByTestId('debug-phase-established').click();
    await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(50);
    await page.keyboard.press('j');
    await page.getByTestId('field-journal-tab-observations').click();
    const tasks = page.getByTestId('observation-task');
    await expect(tasks).toHaveCount(3);
    await expect(tasks.first()).toContainText('Keress egy hangyát, amelyik');
    await expect(tasks.first()).toContainText('Hol:');
    const before = await tasks.first().getAttribute('data-observation');
    await tasks.first().getByTestId('observation-swap').click();
    await expect(tasks.first()).not.toHaveAttribute('data-observation', before ?? '');
    // One swap a day: the buttons rest until tomorrow.
    await expect(tasks.nth(1).getByTestId('observation-swap')).toBeDisabled();
    await expect(page.getByTestId('journal-observations')).toContainText('0 / 15 megfigyelés');
  });

  test('opens the field journal with the book and J, a new stamp comes, and the chronicle tells it (M2-07, M2-07c)', async ({
    page,
  }) => {
    await page.getByTestId('debug-phase-established').click();
    await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(50);
    await page.keyboard.press('j');
    const journal = page.getByTestId('field-journal');
    await expect(journal).toBeVisible();
    await expect(page.getByTestId('journal-stamp')).toHaveCount(22);
    await expect(page.getByTestId('journal-stamps')).toContainText('Létszám');
    // An empty place tells what earns it.
    await page.locator('[data-testid="journal-stamp"][data-stamp="firstWorker"]').click();
    await expect(page.getByTestId('journal-stamp-detail')).toContainText('Kikel az első dolgozó.');
    await page.keyboard.press('j');
    await expect(journal).toBeHidden();
    // Pupae, then three days away: the first worker hatches meanwhile, and the summary lists
    // its stamp; once it is read, one card tells of the new stamps.
    // A new nest has six pupae of its own (M2-09); five more join them.
    await page.getByTestId('debug-add-pupa').click();
    await expect(page.getByTestId('hud-census')).toContainText('11 báb');
    await page.getByTestId('debug-away-jump-4320').click();
    await expect(page.getByTestId('away-summary-stamps')).toBeVisible({ timeout: 30_000 });
    await expect(
      page.locator('[data-testid="away-summary-stamps"] [data-stamp="firstWorker"]'),
    ).toBeVisible();
    await page.getByTestId('field-journal-close').click();
    const card = page.getByTestId('stamp-notice');
    await expect(card).toHaveAttribute('data-stamps', /firstWorker/);
    await expect(card).toContainText(/új bélyeg a naplóban/i);
    await expect(page.getByTestId('journal-open')).toHaveAttribute('data-news', 'true');
    await card.getByRole('button', { name: /naplóban/ }).click();
    await expect(journal).toBeVisible();
    // The page still shows the stamp picked before; now earned, its detail tells the source.
    const first = page.locator('[data-testid="journal-stamp"][data-stamp="firstWorker"]');
    if ((await first.getAttribute('aria-pressed')) !== 'true') await first.click();
    await expect(page.getByTestId('journal-stamp-detail')).toContainText('Forrás:');
    // The great missions done meanwhile (M10-07) wait on their own page.
    await page.getByTestId('field-journal-tab-missions').click();
    await expect(page.getByTestId('journal-open')).toHaveAttribute('data-news', 'false');
    await expect(card).toBeHidden();
    // The chronicle tells the same stamps, by garden day, with filters (M2-07c).
    await page.getByTestId('field-journal-tab-chronicle').click();
    const lines = page.getByTestId('chronicle-line');
    await expect(lines.first()).toBeVisible();
    // A new nest's young (M2-09) earn several stamps on the first days; the chronicle keeps
    // five lines a day, so which of them it shows depends on the day.
    await expect(
      page.getByTestId('journal-chronicle').locator('[data-kind="stamp"]').first(),
    ).toBeVisible();
    await page.getByTestId('chronicle-filter-loss').click();
    await expect(lines.locator('[data-kind="stamp"]')).toHaveCount(0);
    await page.getByTestId('chronicle-filter-all').click();
    await lines.first().getByRole('button', { name: 'Bővebben' }).click();
    await expect(lines.first().getByRole('button', { name: 'Kevesebbet' })).toBeVisible();
    // The queen's page (M2-07d): her name, how she is and her laying.
    await page.getByTestId('field-journal-tab-queen').click();
    await expect(page.getByTestId('queen-name')).toContainText('királynő');
    await expect(page.getByTestId('queen-condition')).toBeVisible();
    await expect(page.getByTestId('queen-laying')).toContainText('petét');
    // Her own panel (M8-21), from her page: the journal gives way to it, and it asks for her.
    await page.getByTestId('queen-panel-open').click();
    const panel = page.getByTestId('queen-panel');
    await expect(panel.getByTestId('queen-limits')).toBeVisible();
    await expect(panel.getByTestId('queen-place')).toContainText('cm mélyen');
    const nurses = panel.getByTestId('queen-escort-count');
    const before = await nurses.innerText();
    await panel.getByTestId('queen-escort-more').click();
    await expect(nurses).not.toHaveText(before);
    await panel.getByTestId('queen-panel-close').click();
    await expect(panel).toHaveCount(0);
    await page.getByTestId('journal-open').click();
    // The statistics (M2-07e): five charts, today's values, and the spans.
    await page.getByTestId('field-journal-tab-stats').click();
    const stats = page.getByTestId('journal-stats');
    await expect(stats.locator('figure')).toHaveCount(5);
    // The pointer off the charts: one under it would show that day instead of today.
    await page.mouse.move(0, 0);
    await expect(
      page.getByTestId('stats-chart-population').getByTestId('stats-value'),
    ).toContainText('ma:');
    await page.getByTestId('stats-range-month').click();
    await expect(page.getByTestId('stats-range-month')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a gauge that gets worse is told once, and its bubble explains it (M2-07e)', async ({
    page,
  }) => {
    await page.getByTestId('debug-phase-established').click();
    // The gauges are read once before the stores go, so their emptying is news.
    await expect(page.getByTestId('hud-need-sugar')).toHaveAttribute('data-gauge', 'fine');
    await page.getByRole('button', { name: 'Készletek kiürítése' }).click();
    const news = page.getByTestId('gauge-news');
    await expect(news).toContainText('sürgős');
    await expect(page.getByTestId('gauge-dot')).toHaveCount(3);
    await page.getByTestId('hud-need-protein-explain').click();
    const bubble = page.getByTestId('gauge-bubble');
    await expect(bubble).toHaveAttribute('data-kind', 'protein');
    await expect(bubble).toContainText('Mit tehetsz');
    await expect(page.getByTestId('gauge-advice')).toContainText('gyűjtő');
    await expect(page.getByTestId('gauge-dot')).toHaveCount(2);
    await bubble.getByRole('button', { name: 'Bezárom' }).click();
    await expect(bubble).toBeHidden();
  });

  test('starts a new game with a bigger colony (M1-11)', async ({ page }) => {
    await page.getByTestId('debug-new-colony-50').click();
    await expect(page).toHaveURL(/ants=50/);
    await expect(page).toHaveURL(/seed=42/);
    await expect(page.getByTestId('debug-panel')).toBeVisible();
    await expect.poll(() => value(page, 'debug-workers')).toBe(50);
  });

  test('pauses and resumes the simulation', async ({ page }) => {
    await page.getByTestId('debug-pause').click();
    await page.waitForTimeout(400);
    const paused = await value(page, 'debug-tick');
    await page.waitForTimeout(800);
    expect(await value(page, 'debug-tick')).toBe(paused);

    await page.getByTestId('debug-step').click();
    await expect.poll(() => value(page, 'debug-tick')).toBe(paused + 1);

    await page.getByTestId('debug-pause').click();
    await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(paused + 10);
  });

  test('speeds up the simulation clock', async ({ page }) => {
    // At some hours a decision note or a visitor slows the game to 1×, as it should: not at this.
    await startAt(page, '2026-12-29T07:23:20Z');
    await page.goto('/?debug&scene=off&seed=42&nest=ready');
    await expect(page.getByTestId('debug-panel')).toBeVisible();
    await page.getByTestId('debug-speed-20').click();
    await page.waitForTimeout(400);
    const start = await value(page, 'debug-sim-ms');
    const startedAt = Date.now();
    await page.waitForTimeout(1_500);
    const simulated = (await value(page, 'debug-sim-ms')) - start;
    const real = Date.now() - startedAt;
    // ×20 nominally; generous margin for a slow CI machine.
    expect(simulated / real).toBeGreaterThan(3);
  });

  test('accelerates biology and switches phase', async ({ page }) => {
    await page.getByTestId('debug-phase-established').click();
    await expect(page.getByTestId('hud-phase')).toHaveText('Kolónia');
    await expect(page.getByText('gyorsítva')).toHaveCount(0);

    await page.getByTestId('debug-bio-10000').click();
    await expect(page.getByText('gyorsítva')).toBeVisible();
    await expect(page.getByTestId('hud-day')).not.toHaveText('1. nap', { timeout: 15_000 });
  });

  test('adds young to the brood chamber, and nurses take them on (M2-01, M2-02)', async ({
    page,
  }) => {
    await page.getByTestId('debug-phase-established').click();
    await expect(page.getByTestId('hud-census')).toBeVisible();
    await page.getByTestId('debug-add-larva').click();
    await page.getByTestId('debug-add-pupa').click();
    // Five of each join the nest's own young (M2-09): 6 eggs, 10 larvae and 6 pupae.
    await expect(page.getByTestId('hud-census')).toContainText('15 lárva');
    await expect(page.getByTestId('hud-census')).toContainText('11 báb');
    await expect(page.getByTestId('debug-brood')).toContainText('11 báb');
    // 6 eggs, 15 larvae and 11 pupae want five nurses, the queen two; they start at once.
    await expect(page.getByTestId('debug-nurses')).toContainText('/ 7 dajka');
    await expect.poll(() => value(page, 'debug-nurses'), { timeout: 20_000 }).toBeGreaterThan(0);
    await expect(page.getByTestId('debug-brood-chambers')).toContainText('36 mm');
    await expect(page.getByTestId('debug-brood-chambers')).toContainText('104 mm');
  });

  test('accelerates the garden’s time, and food turns up', async ({ page }) => {
    await expect(page.getByTestId('debug-food')).toHaveAttribute('data-value', '0');
    await page.getByTestId('debug-world-600').click();
    await expect(page.getByTestId('debug-world-600')).toHaveAttribute('aria-pressed', 'true');
    // A ten-minute slot a second, food in two of five: some within half a minute.
    await expect.poll(() => value(page, 'debug-food'), { timeout: 30_000 }).toBeGreaterThan(0);
    await expect(page.getByTestId('debug-world-ms')).toContainText('előrébb');
  });

  test('drops food near the entrance, and the ants go out for it', async ({ page }) => {
    // The polls below wait up to 90 s: the one scout may take a while to come upon the food.
    test.setTimeout(120_000);
    await holdClearMorning(page);
    await expect(page.getByTestId('debug-labor')).toContainText('felderítő');
    await page.getByTestId('debug-drop-bilberry').click();
    await page.getByTestId('debug-drop-wildApple').click();
    await expect.poll(() => value(page, 'debug-food')).toBe(2);
    await page.getByTestId('debug-speed-20').click();
    // Scouts find it and others go for it: a job, then hauling ants.
    await expect.poll(() => value(page, 'debug-jobs'), { timeout: 60_000 }).toBeGreaterThan(0);
    await expect.poll(() => value(page, 'debug-labor'), { timeout: 30_000 }).toBeGreaterThan(0);
  });

  test('puts waste into the nest, and the cleaners carry it out to the midden', async ({
    page,
  }) => {
    await holdClearMorning(page);
    await expect(page.getByTestId('hud-need-cleanliness')).toHaveAttribute('data-status', 'ok');
    await page.getByTestId('debug-add-waste').click();
    await page.getByTestId('debug-add-waste').click();
    await expect.poll(() => value(page, 'debug-waste')).toBeGreaterThanOrEqual(4);
    await expect(page.getByTestId('hud-need-cleanliness')).toHaveAttribute('data-status', 'low');
    await page.getByTestId('debug-speed-20').click();
    await expect
      .poll(() => value(page, 'debug-clean-trips'), { timeout: 60_000 })
      .toBeGreaterThan(0);
    await expect.poll(() => value(page, 'debug-waste'), { timeout: 60_000 }).toBeLessThan(4);
  });

  test('holds the rain: the HUD says so, and the ground gets wet', async ({ page }) => {
    await expect(page.getByTestId('hud-weather')).toBeVisible();
    await expect(page.getByTestId('hud-need-water')).toBeVisible();
    await expect(page.getByTestId('hud-need-humidity')).toBeVisible();
    const dry = await value(page, 'debug-ground-moisture');
    await page.getByTestId('debug-weather-rain').click();
    await expect(page.getByTestId('hud-weather')).toHaveAttribute('data-kind', 'rain');
    await expect(page.getByTestId('hud-weather')).toContainText('rögzítve');
    // Ten-minute moisture slots, one a second at ×600.
    await page.getByTestId('debug-world-600').click();
    await expect
      .poll(() => value(page, 'debug-ground-moisture'), { timeout: 30_000 })
      .toBeGreaterThan(dry + 0.1);
    await page.getByTestId('debug-weather-auto').click();
    await expect(page.getByTestId('hud-weather')).not.toContainText('rögzítve');
  });

  test('holds the time of day, and the settings let the ants ignore it (M1-12)', async ({
    page,
  }) => {
    await page.getByTestId('debug-time-midnight').click();
    await expect(page.getByTestId('debug-day')).toHaveAttribute('data-value', '0');
    await expect(page.getByTestId('debug-day')).toContainText('éjszaka (rögzítve)');
    await expect(page.getByTestId('debug-day-effects')).toContainText('kimehet 50%');
    await page.getByTestId('settings-open').click();
    await expect(page.getByTestId('settings-follow-day')).toBeChecked();
    await page.getByTestId('settings-follow-day').click();
    await expect(page.getByTestId('settings-follow-day')).not.toBeChecked();
    await expect(page.getByTestId('debug-day-effects')).toContainText('nem követik');
    await page.getByTestId('debug-time-real').click();
    await expect(page.getByTestId('debug-day')).not.toContainText('rögzítve');
  });

  test('keeps the quality on the device; it takes effect after a reload (M1-12)', async ({
    page,
  }) => {
    // The other tests start on the low tier (playwright.config.ts); this one from the default.
    await page.evaluate(() => localStorage.removeItem('hangyavilag.settings'));
    await page.reload();
    await page.getByTestId('settings-open').click();
    // The game picks one for the machine by itself (ADR-0150).
    await expect(page.getByTestId('settings-quality-auto')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('settings-quality-low').click();
    await page.reload();
    await page.getByTestId('settings-open').click();
    await expect(page.getByTestId('settings-quality-low')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('settings-reload-needed')).toHaveCount(0);
  });
});

test('the debug panel is hidden without ?debug', async ({ page }) => {
  await openColony(page, '/');
  await expect(page.getByTestId('hud-phase')).toBeVisible();
  await expect(page.getByTestId('debug-panel')).toHaveCount(0);
});
