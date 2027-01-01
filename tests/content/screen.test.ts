import { readdirSync, readFileSync } from 'node:fs';
import { LOW_SCREEN, SCREEN_FRAME, screenFrame, TEXT_SCALE, TOUCH_SCREEN } from '@content/screen';
import { TOUCH_QUERY } from '@ui/touchQuery';
import { describe, expect, it } from 'vitest';

const UI = new URL('../../src/ui/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, UI), 'utf8');

/** The heights in `tokens.css`, in the order they stand there: usual, then low window, then touch. */
function heights(name: string): number[] {
  return [
    ...read('styles/tokens.css').matchAll(
      new RegExp(`--${name}: calc\\((\\d+)px \\* var\\(--text-scale\\)`, 'g'),
    ),
  ].map((m) => Number(m[1]));
}

describe('the frame round the scene (M5-02k)', () => {
  it('is as high as the bars the style sheet draws', () => {
    expect(heights('top-bar-h')).toEqual([
      SCREEN_FRAME.topPx,
      LOW_SCREEN.topPx,
      TOUCH_SCREEN.topPx,
    ]);
    expect(heights('console-h')).toEqual([
      SCREEN_FRAME.bottomPx,
      LOW_SCREEN.bottomPx,
      TOUCH_SCREEN.bottomPx,
    ]);
  });

  it('is thinner in a low window, from the same height in every style sheet', () => {
    expect(screenFrame(LOW_SCREEN.maxHeightPx)).toBe(LOW_SCREEN);
    expect(screenFrame(LOW_SCREEN.maxHeightPx + 1)).toBe(SCREEN_FRAME);
    const sheets = readdirSync(UI, { recursive: true, encoding: 'utf8' }).filter((path) =>
      path.endsWith('.css'),
    );
    const limits = sheets.flatMap((path) =>
      [...read(path).matchAll(/max-height: (\d+)px\) \{/g)].map((m) => Number(m[1])),
    );
    expect(limits.length).toBeGreaterThan(5);
    expect(new Set(limits)).toEqual(new Set([LOW_SCREEN.maxHeightPx]));
  });

  it('grows with the letters, as the style sheet does (M11-03)', () => {
    const sheet = read('styles/tokens.css');
    for (const size of ['large', 'largest'] as const) {
      const scale = TEXT_SCALE[size];
      expect(sheet).toContain(`[data-text="${size}"] {\n  --text-scale: ${scale};`);
      expect(screenFrame(700, false, scale).bottomPx).toBeCloseTo(LOW_SCREEN.bottomPx * scale);
    }
  });

  it('is the same in every window of a touch screen, by the style sheets’ query (M8-16)', () => {
    expect(screenFrame(600, true)).toBe(TOUCH_SCREEN);
    expect(screenFrame(1_200, true)).toBe(TOUCH_SCREEN);
    expect(read('styles/tokens.css')).toContain(`@media ${TOUCH_QUERY}`);
  });
});
