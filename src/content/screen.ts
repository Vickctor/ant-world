/** The CSS pixels the screen's bars cover at the top and the bottom. */
export interface ScreenFrame {
  readonly topPx: number;
  readonly bottomPx: number;
}

/**
 * The screen's frame around the 3D scene (ADR-0105): the top bar and the console, as
 * `--top-bar-h` and `--console-h` in `src/ui/styles/tokens.css`. The camera's centre is drawn in
 * the middle of what stays free.
 */
export const SCREEN_FRAME: ScreenFrame = { topPx: 56, bottomPx: 246 };

/** In a window at most this high (a 13" laptop's, M5-02k) both bars are thinner. */
export const LOW_SCREEN = { maxHeightPx: 860, topPx: 44, bottomPx: 180 } as const;

/**
 * On a touch screen (a tablet, M8-16) the bars are the same in every window: their buttons are as
 * big as a fingertip.
 */
export const TOUCH_SCREEN: ScreenFrame = { topPx: 50, bottomPx: 214 };

/** The frame in a window `heightPx` high. */
export function screenFrame(heightPx: number, touch = false): ScreenFrame {
  if (touch) return TOUCH_SCREEN;
  return heightPx <= LOW_SCREEN.maxHeightPx ? LOW_SCREEN : SCREEN_FRAME;
}
