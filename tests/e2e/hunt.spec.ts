import { expect, test } from '@playwright/test';
import { openActions, openEvent } from './support/actions';
import { drawSmall, liveThrough, setSpeed } from './support/liveThrough';
import { openColony } from './support/newColony';
import { openPreyCard } from './support/openPreyCard';
import { startAt } from './support/startAt';

/**
 * Hunting (MS-09, ADR-0066): an insect's card plans a squad, the estimate follows the number of
 * ants, the squad sets out, and how the hunt ended is told.
 */
test('hunts an insect from its card', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startAt(page, '2026-07-01T10:00:00Z');
  await openColony(page, '/?backend=webgl2&seed=5&ants=120&debug&nest=ready');
  // Clear weather: in rain the squad would stay in the nest. Slow ones: they are easy to click.
  await page.getByTestId('debug-weather-clear').evaluate((b) => (b as HTMLElement).click());
  for (let k = 0; k < 10; k++) {
    await page.getByTestId('debug-prey-nymph').evaluate((b) => (b as HTMLElement).click());
  }
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await liveThrough(page, 4_500);

  expect(await openPreyCard(page)).toBe(true);
  // Its toughness, on the card and over the insect (ADR-0072).
  await expect(page.getByTestId('prey-card-rank')).toHaveAttribute('data-rank', /./);
  await expect(page.getByTestId('foe-sign')).toBeVisible();
  await page.getByTestId('prey-hunt').click();
  await expect(page.getByTestId('prey-card')).toBeHidden();
  const plan = page.getByTestId('squad-plan');
  await expect(plan).toHaveAttribute('data-target', /^(beetle|nymph|larva|caterpillar)$/);
  const odds = page.getByTestId('squad-odds');
  await page.getByTestId('squad-slider').fill('1');
  await expect(odds).toHaveAttribute('data-odds', 'few');
  await page.getByTestId('squad-slider').fill('24');
  await expect(odds).toHaveAttribute('data-odds', /^(good|sure)$/);
  await page.getByTestId('squad-form').click();

  // In a pause too the order is taken; then they gather, and set on it.
  const card = page.getByTestId('squad-1');
  await expect(card).toHaveAttribute('data-ants', '24');
  await drawSmall(page);
  await setSpeed(page, '20');
  await expect(page.getByTestId('squad-hunt')).toBeVisible({ timeout: 180_000 });
  await expect(page.getByTestId('squad-hunt')).toHaveAttribute('data-outcome', /./);
  expect(errors).toEqual([]);
});

/** A selected squad pointed at an insect tells its chances before it is sent (ADR-0072). */
test("tells the selected squad's chances over an insect", async ({ page }) => {
  test.setTimeout(300_000);
  await startAt(page, '2026-07-01T10:00:00Z');
  await openColony(page, '/?backend=webgl2&seed=5&ants=120&debug&nest=ready');
  await page.getByTestId('debug-weather-clear').evaluate((b) => (b as HTMLElement).click());
  for (let k = 0; k < 10; k++) {
    await page.getByTestId('debug-prey-nymph').evaluate((b) => (b as HTMLElement).click());
  }
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await liveThrough(page, 4_500);

  // Where an insect is: its sign stands over it.
  expect(await openPreyCard(page)).toBe(true);
  const sign = page.getByTestId('foe-sign');
  await expect(sign).toBeVisible();
  const place = await sign.evaluate((element) => {
    const at = element.parentElement?.getBoundingClientRect();
    return { x: at?.x ?? 0, y: at?.y ?? 0 };
  });
  await page.keyboard.press('Escape');
  await expect(sign).toBeHidden();

  // A squad of three, to a bare place.
  await openActions(page);
  await page.getByTestId('squad-open').click();
  const box = await page.getByTestId('game-canvas').boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.6);
  await page.getByTestId('squad-slider').fill('3');
  await page.getByTestId('squad-form').click();
  await openEvent(page, 'squad-1');
  await page.getByTestId('squad-select-1').click();

  // Beside the insect is enough: it is small.
  await page.mouse.move(place.x + 20, place.y);
  const odds = page.getByTestId('foe-odds');
  await expect(odds).toHaveAttribute('data-odds', 'few');
  await expect(odds).toContainText('hangya kellene');
  await expect(sign).toBeHidden();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/hover.png` });

  // Sent: the insect is marked, and its sign and the chances are one.
  await page.mouse.down();
  await page.mouse.up();
  await expect(sign).toBeVisible();
  await expect(sign.getByTestId('foe-odds')).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/sent.png` });
  await page.keyboard.press('Escape');
  await expect(odds).toBeHidden();
});

/** A squad the player has attacks from the insect's card, and its card tells the hunt's stages. */
test('sends a standing squad from the card, and follows the hunt', async ({ page }) => {
  test.setTimeout(300_000);
  await startAt(page, '2026-07-01T10:00:00Z');
  await openColony(page, '/?backend=webgl2&seed=5&ants=120&debug&nest=ready');
  await page.getByTestId('debug-weather-clear').evaluate((b) => (b as HTMLElement).click());
  for (let k = 0; k < 10; k++) {
    await page.getByTestId('debug-prey-nymph').evaluate((b) => (b as HTMLElement).click());
  }
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await liveThrough(page, 4_500);
  await openActions(page);
  await page.getByTestId('squad-open').click();
  const box = await page.getByTestId('game-canvas').boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.6);
  await page.getByTestId('squad-slider').fill('14');
  await page.getByTestId('squad-form').click();
  const card = page.getByTestId('squad-1');
  await expect(card).toHaveAttribute('data-selected', 'false');

  expect(await openPreyCard(page)).toBe(true);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/attackers.png` });
  await page.getByTestId('prey-attack-1').click();
  await expect(page.getByTestId('prey-card')).toBeHidden();
  // The same squad goes, not a new one, and is under command.
  await expect(card).toHaveAttribute('data-selected', 'true');
  await expect(page.getByTestId('squad-2')).toBeHidden();
  await openEvent(page, 'squad-1');
  const stage = page.getByTestId('squad-stage-1');
  await expect(stage).toHaveAttribute('data-stage', /^(going|stalking)$/);
  const fullSize = await drawSmall(page);
  await setSpeed(page, '5');
  await expect(stage).toHaveAttribute('data-stage', 'fighting', { timeout: 180_000 });
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/fight.png` });
  await setSpeed(page, '20');
  await expect(page.getByTestId('squad-hunt')).toBeVisible({ timeout: 180_000 });
  await fullSize();
});

/** With two free ants the card still sends enough: outside workers go along (ADR-0159). */
test('borrows outside workers for a hunt, and says so', async ({ page }) => {
  test.setTimeout(300_000);
  await startAt(page, '2026-07-01T10:00:00Z');
  await openColony(page, '/?backend=webgl2&seed=5&debug&nest=ready');
  await page.getByTestId('debug-weather-clear').evaluate((b) => (b as HTMLElement).click());
  for (let k = 0; k < 10; k++) {
    await page.getByTestId('debug-prey-nymph').evaluate((b) => (b as HTMLElement).click());
  }
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await liveThrough(page, 4_500);
  expect(await openPreyCard(page)).toBe(true);
  await page.getByTestId('prey-hunt').click();

  const lent = page.getByTestId('squad-who');
  await expect(lent).toHaveAttribute('data-lent', /^[1-9]/);
  await expect(lent).toContainText('visszamegy');
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/lent.png` });
  // The free ones alone: nobody leaves their work.
  await page.getByTestId('squad-slider').fill('1');
  await expect(lent).toHaveAttribute('data-lent', '0');
  await page.getByTestId('squad-slider').fill('4');
  const free = page.getByTestId('crew-free');
  await page.getByTestId('squad-form').click();
  await expect(page.getByTestId('squad-1')).toHaveAttribute('data-ants', '4');
  await expect(free).toHaveAttribute('data-count', '0');
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/lentSent.png` });
});
