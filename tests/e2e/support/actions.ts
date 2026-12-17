import type { Page } from '@playwright/test';

/** Opens the actions sheet (its buttons are drawn only while it is open). */
export async function openActions(page: Page): Promise<void> {
  const tab = page.getByTestId('actions-sheet');
  if ((await tab.getAttribute('aria-expanded')) !== 'true') await tab.click();
}

/** Opens an event in the top right corner to its whole card, with its buttons. */
export async function openEvent(page: Page, testId: string): Promise<void> {
  const strip = page.getByTestId(`${testId}-strip`);
  if ((await strip.getAttribute('aria-expanded')) !== 'true') await strip.click();
}
