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

/** How much bigger the letters, and the bars with them, are at each size the player can ask for. */
export const TEXT_SCALE = { normal: 1, large: 1.15, largest: 1.3 } as const;

/** The frame in a window `heightPx` high, with the letters `textScale` times their own size. */
export function screenFrame(heightPx: number, touch = false, textScale = 1): ScreenFrame {
  const low = heightPx <= LOW_SCREEN.maxHeightPx;
  const frame = touch ? TOUCH_SCREEN : low ? LOW_SCREEN : SCREEN_FRAME;
  if (textScale === 1) return frame;
  const { topPx, bottomPx } = frame;
  return { topPx: topPx * textScale, bottomPx: bottomPx * textScale };
}
