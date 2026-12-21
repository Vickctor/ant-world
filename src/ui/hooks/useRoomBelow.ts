import { useCallback } from 'react';

/** The gap kept between the element and the window's bottom edge. */
const EDGE_GAP_PX = 12;

/**
 * A ref that keeps an element hanging under its positioned parent within the window: its
 * greatest height is the room left below its top, and follows the window and the parent's size.
 */
export function useRoomBelow(): (element: HTMLElement | null) => (() => void) | undefined {
  return useCallback((element) => {
    if (!element) return undefined;
    const limit = () => {
      const parentTop = element.offsetParent?.getBoundingClientRect().top ?? 0;
      const room = window.innerHeight - parentTop - element.offsetTop - EDGE_GAP_PX;
      element.style.maxHeight = `${Math.max(0, room)}px`;
    };
    limit();
    window.addEventListener('resize', limit);
    const parentSize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(limit);
    if (element.offsetParent) parentSize?.observe(element.offsetParent);
    return () => {
      parentSize?.disconnect();
      window.removeEventListener('resize', limit);
    };
  }, []);
}
