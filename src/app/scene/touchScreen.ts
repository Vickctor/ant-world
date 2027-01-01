import { type ScreenFrame, screenFrame, TEXT_SCALE } from '@content/screen';
import { TOUCH_QUERY } from '@ui/touchQuery';

/** Whether the player points with a finger (a tablet, M8-16); it may change with a mouse put in. */
export function touchScreen(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(TOUCH_QUERY).matches;
}

/** The bars round the scene in this window, on this screen. */
export function frameNow(heightPx: number): ScreenFrame {
  return screenFrame(heightPx, touchScreen(), textScale());
}

/** The size of the letters the page is marked with (`PageMarks`). */
function textScale(): number {
  const size = typeof document === 'undefined' ? undefined : document.documentElement.dataset.text;
  return size === 'large' || size === 'largest' ? TEXT_SCALE[size] : TEXT_SCALE.normal;
}
