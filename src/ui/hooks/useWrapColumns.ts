import { type RefObject, useLayoutEffect, useState } from 'react';

/** How a wrapping row of equal items is laid out: items per line, one item's width, the gap. */
export interface WrapColumns {
  readonly columns: number;
  readonly itemPx: number;
  readonly gapPx: number;
}

const ONE: WrapColumns = { columns: 1, itemPx: 0, gapPx: 0 };

/**
 * Follows how many of the equal-width children of `ref` fit on one line of its wrapping flex
 * row, from its width, its first child's width and its gap (re-measured when it is resized).
 */
export function useWrapColumns(ref: RefObject<HTMLElement | null>): WrapColumns {
  const [layout, setLayout] = useState<WrapColumns>(ONE);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const next = measured(element);
      setLayout((last) => (sameLayout(last, next) ? last : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return layout;
}

/** The index of the last item on the line of item `index`, `count` items in all. */
export function lineEnd(index: number, count: number, columns: number): number {
  const perLine = Math.max(1, columns);
  return Math.min(count - 1, Math.floor(index / perLine) * perLine + perLine - 1);
}

/** The middle of item `index` from the row's left edge (px). */
export function itemCentre(index: number, { columns, itemPx, gapPx }: WrapColumns): number {
  return (index % Math.max(1, columns)) * (itemPx + gapPx) + itemPx / 2;
}

function measured(element: HTMLElement): WrapColumns {
  const first = element.firstElementChild as HTMLElement | null;
  const itemPx = first?.offsetWidth ?? 0;
  const gapPx = Number.parseFloat(getComputedStyle(element).columnGap) || 0;
  if (itemPx <= 0) return ONE;
  const columns = Math.max(1, Math.floor((element.clientWidth + gapPx) / (itemPx + gapPx)));
  return { columns, itemPx, gapPx };
}

function sameLayout(a: WrapColumns, b: WrapColumns): boolean {
  return a.columns === b.columns && a.itemPx === b.itemPx && a.gapPx === b.gapPx;
}
