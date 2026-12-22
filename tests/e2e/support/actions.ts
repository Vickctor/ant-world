import { expect, type Page } from '@playwright/test';

/**
 * The commands are always on the console (ADR-0105); this waits until they are drawn, where the
 * actions sheet used to be opened.
 */
export async function openActions(page: Page): Promise<void> {
  await expect(page.getByTestId('actions')).toBeVisible();
}

/**
 * Shows a squad, post or trail in the selection panel by its button on the mound (ADR-0105),
 * or opens an event in the top right corner to its whole card. The spider's warning is the
 * banner on top: it is whole already.
 */
export async function openEvent(page: Page, testId: string): Promise<void> {
  const chip = page.getByTestId(`${testId}-chip`);
  if ((await chip.count()) > 0) {
    if ((await chip.getAttribute('aria-pressed')) !== 'true') await chip.click();
    await expect(page.getByTestId(testId)).toBeVisible();
    return;
  }
  const strip = page.getByTestId(`${testId}-strip`);
  if ((await strip.count()) === 0) return;
  if ((await strip.getAttribute('aria-expanded')) !== 'true') await strip.click();
}

/** Switches the view with the console's Erdő / Fészek buttons and waits for the camera. */
export async function switchView(page: Page, to: 'garden' | 'slice', timeout = 10_000) {
  const button = page.getByTestId(to === 'slice' ? 'view-to-slice' : 'view-to-garden');
  await button.click();
  await expect(page.getByTestId('view-switch')).toHaveAttribute('data-view', to);
  await expect(button).toBeEnabled({ timeout }); // the camera has arrived
}
