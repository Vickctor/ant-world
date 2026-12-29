import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';
import { startAt } from './support/startAt';

/**
 * Decision notes (M2-06b, ADR-0039): when the larvae want protein, the journal asks among the
 * news; an answer shifts the work, the colony's panel says so, and moving a slider ends it.
 * The settings switch the notes off, on the device.
 */
test('a note asks, an answer shifts the work, and a slider ends it', async ({ page }) => {
  // The scene draws slowly with software WebGL in CI (as in directives.spec.ts).
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  // With rain on its way the journal asks about that first: none comes at this hour.
  await startAt(page, '2026-07-01T10:00:00Z');
  await openColony(page, '/?debug&backend=webgl2&seed=5&phase=established');
  await expect(page.getByTestId('view-switch')).toHaveAttribute('data-view', 'garden', {
    timeout: 20_000,
  });
  await page.getByTestId('debug-empty-stores').click();
  await page.getByTestId('debug-add-larva').click();
  const note = page.getByTestId('decision-note');
  await expect(note).toHaveAttribute('data-occasion', 'protein', { timeout: 20_000 });
  await expect(note).toContainText('Sok a lárva, és fogy a fehérje.');
  await expect(note.getByRole('button')).toHaveText([
    'Keressenek fehérjét többen',
    'A levéltetvek várjanak',
    'Maradjon így',
  ]);
  await page.getByTestId('decision-note-seekProtein').click();
  await expect(note).toHaveCount(0);

  await page.getByTestId('colony-panel-open').click();
  const shift = page.getByTestId('colony-panel-shift');
  await expect(shift).toContainText('Ideiglenesen: többen gyűjtenek');
  await expect(shift).toContainText('Legfeljebb még');
  // The rows still show the player's own split; changing one ends the shift.
  await expect(page.getByTestId('crew-count-forage')).toHaveValue('2');
  await page.getByTestId('crew-less-forage').click();
  await expect(shift).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the notes can be switched off, and stay off on the device', async ({ page }) => {
  await page.goto('/?debug&scene=off&seed=42&phase=established');
  await expect(page.getByTestId('debug-panel')).toBeVisible();
  await page.getByTestId('settings-open').click();
  const notes = page.getByTestId('settings-notes');
  await expect(notes).toBeChecked();
  // The panel follows the settings at its own pace (4 Hz), as with the time of day.
  await notes.click();
  await expect(notes).not.toBeChecked();
  await page.getByTestId('debug-empty-stores').click();
  await page.getByTestId('debug-add-larva').click();
  await expect(page.getByTestId('hud-census')).toContainText('lárva');
  // A few refreshes: no note comes.
  await page.waitForTimeout(1_500);
  await expect(page.getByTestId('decision-note')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('debug-panel')).toBeVisible();
  await page.getByTestId('settings-open').click();
  await expect(page.getByTestId('settings-notes')).not.toBeChecked();
});
