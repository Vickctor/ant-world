// Pictures of the same views in the usual and in the film look, with the installed Chrome.
// pnpm dev, then from the repo's root: node assets-src/cinematic/compare.cjs OUT_DIR [views] [tier]
// Views: clearing, close, nest, nestclose, eye-clearing, eye-grass, eye-stalk, eye-tunnel, eye-chamber
const { createRequire } = require('node:module');
const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');

const [, , out = 'shots', list = 'clearing,close,nest', tier = 'medium'] = process.argv;
const START =
  'http://localhost:5173/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=300';
const LOOKS = { usual: '', film: '&look=film' };
/** The light and the haze ease in over about two seconds. */
const SETTLE_MS = 5200;

async function open(browser, query) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(
    (quality) =>
      localStorage.setItem(
        'hangyavilag.settings',
        JSON.stringify({ quality, qualityFrom: 'player', sparing: false }),
      ),
    tier,
  );
  await page.goto(START + query);
  await page.getByTestId('view-switch').waitFor();
  for (const id of ['debug-weather-clear', 'debug-time-noon', 'debug-see-garden'])
    await press(page, id);
  await page.addStyleTag({
    content: 'body *{visibility:hidden!important}canvas{visibility:visible!important}',
  });
  await page.mouse.move(960, 400);
  return page;
}

const press = (page, id) => page.getByTestId(id).evaluate((e) => e.click());

async function wheel(page, by) {
  for (let k = 0; k < Math.abs(by) / 100; k++) await page.mouse.wheel(0, 100 * Math.sign(by));
}

/** Brings the camera to `view`, from the page's start. */
async function goTo(page, view) {
  if (view.startsWith('eye-')) await press(page, `debug-${view}`);
  if (view === 'close') await wheel(page, -2200);
  if (view.startsWith('nest')) await press(page, 'view-to-slice');
  if (view === 'nestclose') {
    await page.waitForTimeout(2000);
    await wheel(page, -3000);
  }
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' });
  for (const [look, query] of Object.entries(LOOKS))
    for (const view of list.split(',')) {
      const page = await open(browser, query);
      await goTo(page, view);
      await page.waitForTimeout(SETTLE_MS);
      await page.screenshot({ path: `${out}/${view}-${look}.png` });
      await page.close();
    }
  await browser.close();
}

main().catch((error) => {
  process.stderr.write(`${error}\n`);
  process.exit(1);
});
