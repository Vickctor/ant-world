import type { Migration } from './Migration';
import { isObject } from './raw';

/** Schema 81 (M8-25b, ADR-0181): what the store chambers keep. Older ones keep both foods. */
export const V80_TO_V81: Migration = {
  from: 80,
  to: 81,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    return { ...raw, world: { ...raw.world, chamberPlans: [] } };
  },
};
