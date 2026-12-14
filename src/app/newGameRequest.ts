import { isNewGameChoice, type NewGameChoice } from '@application/newGame';

/** Where a new colony's choice waits while the page loads again (this tab only). */
const KEY = 'hangyavilag-new-game';

/**
 * A new colony over a running one (M2-03) starts on a fresh page: the old game saves and lets
 * go of everything, and the choice from the dialog waits here for the next start.
 */
export function leaveNewGameRequest(choice: NewGameChoice): boolean {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(choice));
    return true;
  } catch {
    // Storage refused (some private modes): the new colony cannot be handed over.
    return false;
  }
}

/** The choice left for this start, if any; it is taken once. */
export function takeNewGameRequest(): NewGameChoice | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw === null) return null;
    window.sessionStorage.removeItem(KEY);
    const choice: unknown = JSON.parse(raw);
    return isNewGameChoice(choice) ? choice : null;
  } catch {
    return null;
  }
}
