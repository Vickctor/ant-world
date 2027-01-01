import type { Migration } from './Migration';
import { isObject } from './raw';

/**
 * Schema 84 (M6, ADR-0188): the winged ants and the nuptial flights. An older colony has had
 * none; its years so far, and the one under way, are not counted as missed.
 */
export const V83_TO_V84: Migration = {
  from: 83,
  to: 84,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const { progress } = raw;
    const book = isObject(progress) && isObject(progress.year) ? progress.year : null;
    const year = typeof book?.year === 'number' ? book.year : 1;
    const flight = {
      wanted: true,
      fromYear: year + 1,
      plentySince: null,
      alates: null,
      swarm: null,
      results: [],
      seen: 0,
    };
    return { ...raw, world: { ...raw.world, flight } };
  },
};
