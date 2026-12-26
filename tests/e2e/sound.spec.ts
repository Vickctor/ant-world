import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

test('the sound starts on the first click, mutes from the HUD and keeps its volumes (M5-01)', async ({
  page,
}) => {
  // It loads the garden twice.
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug&scene=off');

  // The browser lets the page sound only after a gesture; the speaker is on the HUD from the start.
  const mute = page.getByTestId('sound-mute');
  await expect(mute).toHaveAttribute('data-muted', 'false');
  await mute.click();
  await expect(mute).toHaveAttribute('data-muted', 'true');
  await expect(mute).toHaveAttribute('aria-label', 'Hang bekapcsolása');
  await mute.click();
  await expect(mute).toHaveAttribute('data-muted', 'false');

  // Music and effects have their own slider in the settings, kept on the device.
  await page.getByTestId('settings-open').click();
  const music = page.getByTestId('settings-music');
  await expect(music).toHaveValue('60');
  await music.fill('20');
  await expect(music).toHaveValue('20');
  await page.reload();
  await page.getByTestId('settings-open').click();
  await expect(page.getByTestId('settings-music')).toHaveValue('20');
  await expect(page.getByTestId('settings-effects')).toHaveValue('70');
  await page.screenshot({ path: 'test-results/sound-settings.png' });
  expect(errors).toEqual([]);
});
