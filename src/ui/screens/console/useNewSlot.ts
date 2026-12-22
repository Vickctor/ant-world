import { useEffect, useRef } from 'react';

/**
 * Calls `onNew` with the slot of a squad, post or trail that has just appeared (ADR-0105): what
 * the player made shows in the selection panel, as its card used to show among the events.
 * The ones there at the first render are not new.
 */
export function useNewSlot(
  slots: readonly { readonly slot: number }[],
  onNew: ((slot: number) => void) | undefined,
): void {
  const known = useRef<ReadonlySet<number> | null>(null);
  const key = slots.map((item) => item.slot).join(',');
  useEffect(() => {
    const now = new Set(key === '' ? [] : key.split(',').map(Number));
    const before = known.current;
    known.current = now;
    if (!before || !onNew) return;
    for (const slot of now) {
      if (!before.has(slot)) {
        onNew(slot);
        return;
      }
    }
  }, [key, onNew]);
}
