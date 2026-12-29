import { useSyncExternalStore } from 'react';
import { TOUCH_QUERY } from '../touchQuery';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(TOUCH_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Whether the player points with a finger: a tablet (M8-16). */
export function useTouch(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(TOUCH_QUERY).matches);
}
