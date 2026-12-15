import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** `items` with `favourite: false` added to each that is an object. */
function unstarred(items: unknown): unknown {
  if (!Array.isArray(items)) return items;
  return items.map((item) => (isObject(item) ? { ...item, favourite: false } : item));
}

/**
 * Schema 20 (M2-07d, ADR-0044): the favourites and the queen's lines. A version 19 game had no
 * favourites, among its ants or its memories; the chronicle meets its queen at the first step
 * after loading and takes her age and condition as known.
 */
export const V19_TO_V20: Migration = {
  from: 19,
  to: 20,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    let game: Raw = raw;
    const world = game.world;
    if (isObject(world) && isObject(world.colony)) {
      const colony = world.colony;
      const starred = {
        ...colony,
        ants: unstarred(colony.ants),
        departed: unstarred(colony.departed),
      };
      game = { ...game, world: { ...world, colony: starred } };
    }
    const chronicle = game.chronicle;
    if (isObject(chronicle) && isObject(chronicle.watch)) {
      const watch = { ...chronicle.watch, queenMark: null, queenWeak: false };
      game = { ...game, chronicle: { ...chronicle, watch } };
    }
    return game;
  },
};
