import { readdirSync, readFileSync } from 'node:fs';
import { LOW_SCREEN, SCREEN_FRAME, screenFrame } from '@content/screen';
import { describe, expect, it } from 'vitest';

const UI = new URL('../../src/ui/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, UI), 'utf8');

/** The heights in `tokens.css`, in the order they stand there: usual, then low window. */
function heights(name: string): number[] {
  return [...read('styles/tokens.css').matchAll(new RegExp(`--${name}: (\\d+)px`, 'g'))].map((m) =>
    Number(m[1]),
  );
}

describe('the frame round the scene (M5-02k)', () => {
  it('is as high as the bars the style sheet draws', () => {
    expect(heights('top-bar-h')).toEqual([SCREEN_FRAME.topPx, LOW_SCREEN.topPx]);
    expect(heights('console-h')).toEqual([SCREEN_FRAME.bottomPx, LOW_SCREEN.bottomPx]);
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
});
