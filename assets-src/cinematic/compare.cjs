// node game.cjs TAG views(csv) [tier] [w h]  -> shots/TAG-view.png
const { chromium } = require('playwright');
const fs = require('fs');
const [, , tag, vs, tier = 'medium', w = 1280, h = 720] = process.argv;
const out = __dirname + '/../shots/';
(async () => {
  const T = Date.now(),
    log = (...a) => console.log(((Date.now() - T) / 1000).toFixed(0) + 's', ...a);
  const b = await chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.setDefaultTimeout(400000);
  p.on('pageerror', (e) => log('ERR', e.message.slice(0, 300)));
  p.on(
    'console',
    (m) =>
      ['error', 'warning'].includes(m.type()) &&
      !/GPU stall/.test(m.text()) &&
      log('C', m.text().slice(0, 400)),
  );
  await p.addInitScript(
    (q) =>
      localStorage.setItem(
        'hangyavilag.settings',
        JSON.stringify({ quality: q, qualityFrom: 'player', sparing: false }),
      ),
    tier,
  );
  await p.goto(
    'http://localhost:5200/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=300&backend=webgl2&hold' +
      (process.env.Q || ''),
  );
  const c = (id) => p.getByTestId(id).evaluate((e) => e.click());
  await p.getByTestId('view-switch').waitFor();
  await p.getByTestId('debug-weather-clear').waitFor({ state: 'attached' });
  log('up');
  for (const id of ['debug-weather-clear', 'debug-time-noon', 'debug-see-garden']) await c(id);
  await p.addStyleTag({
    content: 'body *{visibility:hidden!important}canvas{visibility:visible!important}',
  });
  const frames = (n) =>
    p.evaluate(
      (n) =>
        new Promise((r) => {
          const f = () => (n-- ? requestAnimationFrame(f) : r());
          f();
        }),
      n,
    );
  const num = () =>
    p.evaluate(() =>
      Object.fromEntries(
        ['triangles', 'draw-calls', 'textures'].map((i) => [
          i,
          document.querySelector(`[data-testid=debug-${i}]`)?.dataset.value,
        ]),
      ),
    );
  const wheel = async (n) => {
    for (let k = 0; k < Math.abs(n) / 100; k++) await p.mouse.wheel(0, 100 * Math.sign(n));
  };
  const shoot = async (v) => {
    const s = Date.now();
    await p.evaluate(() => {
      window.hvShare = 0.12;
    });
    await p.waitForTimeout(1500);
    await frames(25);
    await p.evaluate(() => {
      window.hvShare = 1;
    });
    await frames(3);
    await p.screenshot({
      timeout: 200000,
      path: out + tag + '-' + v + '.png',
      clip: { x: 0, y: 0, width: +w, height: Math.floor(h * 0.75) },
    });
    log(v, JSON.stringify(await num()), 'ms', Date.now() - s);
  };
  await p.mouse.move(w / 2, h / 2);
  let at = 0,
    nest = 0;
  for (const v of vs.split(',')) {
    if (v.startsWith('eye-')) {
      await c('debug-' + v);
      await shoot(v);
      continue;
    }
    if (v === 'clearing') {
      await shoot(v);
    }
    if (v === 'close') {
      await wheel(-2200);
      await shoot(v);
      await wheel(2200);
    }
    if (v === 'nest') {
      await c('view-to-slice');
      nest = 1;
      await p.waitForTimeout(2500);
      await shoot(v);
    }
    if (v === 'nestclose') {
      await wheel(-3000);
      await shoot(v);
    }
  }
  await b.close();
})().catch((e) => {
  console.log(String(e).slice(0, 800));
  process.exit(1);
});
