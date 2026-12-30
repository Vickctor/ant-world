import { expect, type Page, test } from '@playwright/test';
import { FakeCloudServer, INVITE } from './support/fakeCloudServer';
import { startColony } from './support/newColony';

/** One colony on two devices (MF-02b, ADR-0168): two browser profiles and a cloud in memory. */
const GAME = '/?backend=webgl2';
test.setTimeout(180_000);

const loaded = (page: Page) =>
  expect(page.getByTestId('start-loading')).toHaveCount(0, { timeout: 60_000 });

test('a colony goes on on another device, and stops on the first', async ({ browser }) => {
  const cloud = new FakeCloudServer();
  const [here, there] = [await browser.newContext(), await browser.newContext()];
  await cloud.serve(here);
  await cloud.serve(there);
  const [laptop, tablet] = [await here.newPage(), await there.newPage()];

  // The invite's link waits in the profile panel for a yes; the code leaves the address bar.
  await laptop.goto(GAME);
  await laptop.getByTestId('new-game-colony').fill('Mohavár');
  await startColony(laptop);
  await loaded(laptop);
  await laptop.getByTestId('profile-open').click();
  await laptop.getByTestId('profile-name').fill('Viola');
  await laptop.getByTestId('cloud-code').fill(INVITE);
  await laptop.getByTestId('cloud-sign-in').click();
  await expect(laptop.getByTestId('cloud-status')).toContainText('A felhőben:', {
    timeout: 40_000,
  });
  expect(cloud.saves).toHaveLength(1);
  expect(cloud.saves[0]?.toString('latin1')).not.toContain('Viola');
  await laptop.getByTestId('cloud-add-device').click();
  const link = new URL(await laptop.getByTestId('cloud-link').inputValue());

  // The other device has no colony: it signs in with the link, and goes on with this one.
  await tablet.goto(`${GAME}${link.hash}`);
  await expect(tablet.getByTestId('first-sign-in')).toBeVisible();
  expect(tablet.url()).not.toContain('#');
  await tablet.getByTestId('cloud-sign-in').click();
  await expect(tablet.getByTestId('start-note-elsewhere')).toBeVisible();
  await expect(tablet.getByTestId('start-continue')).toContainText('Mohavár');
  await tablet.getByTestId('start-continue').click();
  await expect(tablet.getByTestId('hud-colony-name')).toHaveText('Mohavár');
  await loaded(tablet);
  await expect(tablet.getByTestId('profile-open')).toHaveAttribute('title', 'Profil: Viola');

  // The first one learns it when it is looked at again, and stops.
  await laptop.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(laptop.getByTestId('colony-taken')).toBeVisible();
  await laptop.getByTestId('colony-taken-here').click();
  await expect(laptop.getByTestId('start-note-elsewhere')).toBeVisible();
  await expect(laptop.getByTestId('start-continue')).toContainText('Mohavár');
  await here.close();
  await there.close();
});

test('without a network the colony here goes on', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(GAME);
  await page.getByTestId('new-game-colony').fill('Mohavár');
  await startColony(page);
  await loaded(page);
  await context.route('https://saves.example/**', (route) => route.abort());
  await page.evaluate(() => {
    const account = { server: 'https://saves.example', secret: 'A'.repeat(43), revision: 3 };
    localStorage.setItem('hangyavilag.cloud', JSON.stringify({ ...account, device: 'a' }));
  });
  await page.reload();
  await expect(page.getByTestId('start-note-offline')).toBeVisible();
  await page.getByTestId('start-continue').click();
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Mohavár');
});
