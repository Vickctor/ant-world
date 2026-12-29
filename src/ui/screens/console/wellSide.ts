/** Which of the panel's two sides shows on a touch screen (M8-16). */
export type WellSide = 'work' | 'selection';

/**
 * The side to show once what is picked changed from `was` to `now` (`pickedIn`): a new
 * pick comes to the front, and with nothing picked any more the work split comes back.
 */
export function sideAfter(side: WellSide, was: string, now: string): WellSide {
  if (now === was) return side;
  return now === '' ? 'work' : 'selection';
}
