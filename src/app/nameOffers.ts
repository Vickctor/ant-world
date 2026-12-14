import type { NameOffers } from '@application/newGame';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { COLONY_NAMES_HU } from '@content/names/colonyNames';

/**
 * The names the new-game dialog offers (M2-03): a kind word for the colony and for the queen,
 * never the one offered just before. Drawn with the platform's random source: the dialog is
 * outside the model, and the name the player keeps goes into the game as data.
 */
export function nameOffers(): NameOffers {
  return { colony: picker(COLONY_NAMES_HU), queen: picker(ANT_NAMES_HU.queens) };
}

function picker(names: readonly string[]): () => string {
  let last = -1;
  return () => {
    let next = randomBelow(names.length);
    if (next === last && names.length > 1) next = (next + 1) % names.length;
    last = next;
    return names[next] ?? '';
  };
}

function randomBelow(count: number): number {
  const draw = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  return draw % count;
}
