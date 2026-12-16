import type { Page } from '@playwright/test';

/**
 * The page's clock starts at `time` and runs on from there. The garden lives by the real time
 * (which insects come, where they and the ants walk), so a test that looks for something in it
 * would else find another garden at every hour.
 */
export async function startAt(page: Page, time: string): Promise<void> {
  await page.addInitScript((start) => {
    const ahead = start - Date.now();
    const now = Date.now.bind(Date);
    Date.now = () => now() + ahead;
  }, Date.parse(time));
}
