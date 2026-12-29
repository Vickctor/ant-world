import { type ScreenFrame, screenFrame } from '@content/screen';
import { TOUCH_QUERY } from '@ui/touchQuery';

/** Whether the player points with a finger (a tablet, M8-16); it may change with a mouse put in. */
export function touchScreen(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(TOUCH_QUERY).matches;
}

/** The bars round the scene in this window, on this screen. */
export function frameNow(heightPx: number): ScreenFrame {
  return screenFrame(heightPx, touchScreen());
}
