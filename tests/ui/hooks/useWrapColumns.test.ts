import { itemCentre, lineEnd } from '@ui/hooks/useWrapColumns';
import { describe, expect, it } from 'vitest';

describe('lineEnd', () => {
  it('is the last item on the chosen item’s line', () => {
    expect(lineEnd(0, 6, 3)).toBe(2);
    expect(lineEnd(2, 6, 3)).toBe(2);
    expect(lineEnd(3, 6, 3)).toBe(5);
  });

  it('stops at the last item of a short last line, and copes with one column', () => {
    expect(lineEnd(4, 5, 3)).toBe(4);
    expect(lineEnd(1, 5, 0)).toBe(1);
  });
});

describe('itemCentre', () => {
  it('is the middle of the item in its column', () => {
    const layout = { columns: 3, itemPx: 100, gapPx: 10 };
    expect(itemCentre(0, layout)).toBe(50);
    expect(itemCentre(4, layout)).toBe(160);
  });
});
