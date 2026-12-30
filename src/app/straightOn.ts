/** Marks a start that the game itself asked for (this tab only). */
const KEY = 'hangyavilag-straight-on';

/**
 * Loads the page again and goes straight on with the colony, past the start page (MF-02a): the
 * player is in the middle of a game, and only a setting or a brought-back save needs the reload.
 */
export function reloadStraightOn(): void {
  try {
    window.sessionStorage.setItem(KEY, '1');
  } catch {
    // Storage refused: the start page shows, and goes on with a click.
  }
  window.location.reload();
}

/** Whether this start goes straight on; asked once. */
export function takeStraightOn(): boolean {
  try {
    const marked = window.sessionStorage.getItem(KEY) !== null;
    if (marked) window.sessionStorage.removeItem(KEY);
    return marked;
  } catch {
    return false;
  }
}
