import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** Schema 58 (M5-03b, ADR-0129): the great feast. In an older garden none has fallen yet. */
export const V57_TO_V58: Migration = {
  from: 57,
  to: 58,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.story)) return raw;
    return { ...raw, world: { ...raw.world, story: { ...raw.world.story, feast: null } } };
  },
};
