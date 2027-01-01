import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { FirefoxRemote } from './firefoxRemote';

const HELPERS = `
  const at = (id) => document.querySelector('[data-testid="' + id + '"]');
  const until = async (found) => {
    for (const from = performance.now(); performance.now() - from < 120000; ) {
      const it = found();
      if (it) return it;
      await new Promise((next) => setTimeout(next, 100));
    }
    throw new Error('not found: ' + found);
  };
  const fps = () => new Promise((resolve) => {
    const from = performance.now();
    let frames = 0;
    const count = (now) => {
      frames++;
      if (now - from < 4000) requestAnimationFrame(count);
      else resolve(Math.round((frames * 1000) / (now - from)));
    };
    requestAnimationFrame(count);
  });`;

/** Looks at the forest and the nest, and finds the colony again in Firefox (M11-04). */
test('the game runs in Firefox', async ({ baseURL }) => {
  test.skip(!existsSync('/Applications/Firefox.app'), 'only where Firefox is installed');
  mkdirSync('perf-results', { recursive: true });
  const firefox = await FirefoxRemote.open();
  try {
    await firefox.goto(`${baseURL}/?debug&seed=42&phase=established&nest=ready&ants=300`);
    const loaded = await firefox.run(`${HELPERS}
      await until(() => at('view-switch') && !at('start-loading'));
      return Math.round(performance.now() / 1000);`);
    const forest = await firefox.run(`${HELPERS} return fps();`);
    writeFileSync('perf-results/firefox-forest.png', await firefox.picture());
    await firefox.run(`${HELPERS}
      at('view-to-slice').click();
      await until(() => at('view-switch').dataset.view === 'slice');`);
    const nest = await firefox.run(`${HELPERS} return fps();`);
    writeFileSync('perf-results/firefox-nest.png', await firefox.picture());
    const report = await firefox.run(`${HELPERS}
      at('settings-open').click();
      return (await until(() => at('feedback-report'))).textContent;`);
    process.stdout.write(
      `Firefox: loaded in ${loaded} s, forest ${forest} fps, nest ${nest} fps\n${report}\n`,
    );

    // The colony just left is offered again, and goes on.
    await firefox.goto(`${baseURL}/`);
    await firefox.run(`${HELPERS}
      (await until(() => at('start-continue'))).click();
      await until(() => at('hud-phase'));`);
    expect(firefox.errors).toEqual([]);
  } finally {
    await firefox.close();
  }
});
