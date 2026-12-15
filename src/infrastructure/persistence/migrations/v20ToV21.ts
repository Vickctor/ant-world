import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 21 (M2-07e, ADR-0045): the gauges' levels. A version 20 game had none; the first step
 * after loading reads the gauges and takes their levels as known, so it brings no news.
 */
export const V20_TO_V21: Migration = {
  from: 20,
  to: 21,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.chronicle)) return raw;
    return { ...raw, chronicle: { ...raw.chronicle, gauges: [] } };
  },
};
