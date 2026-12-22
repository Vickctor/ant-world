/**
 * The screen's frame around the 3D scene (ADR-0105): the top bar and the console cover these
 * many CSS pixels at the top and the bottom, as `--top-bar-h` and `--console-h` in
 * `src/ui/styles/tokens.css`. The camera's centre is drawn in the middle of what stays free.
 */
export const SCREEN_FRAME = {
  topPx: 56,
  bottomPx: 246,
} as const;
