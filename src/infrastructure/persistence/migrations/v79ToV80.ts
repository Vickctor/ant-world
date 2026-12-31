import type { Migration } from './Migration';
import { isObject } from './raw';

/** Schema 80 (MV-06, ADR-0177): the animals watched. In an older colony the page is still empty. */
export const V79_TO_V80: Migration = {
  from: 79,
  to: 80,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.progress)) return raw;
    return { ...raw, progress: { ...raw.progress, sightings: { made: [], seen: 0 } } };
  },
};
