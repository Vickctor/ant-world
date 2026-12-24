import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** An older colony's nest has no mould and no quarantine. */
const colonyOf = (colony: Raw): Raw => ({
  ...colony,
  quarantine: false,
  waste: isObject(colony.waste) ? { ...colony.waste, mouldMg: 0 } : colony.waste,
});

/**
 * Schema 63 (M10-03): mould among the waste, the quarantine against it, and the winter's
 * events, none of which an older game has had.
 */
export const V62_TO_V63: Migration = {
  from: 62,
  to: 63,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    const { colony, story } = raw.world;
    return {
      ...raw,
      world: {
        ...raw.world,
        ...(isObject(colony) ? { colony: colonyOf(colony) } : {}),
        ...(isObject(story) ? { story: { ...story, winter: null } } : {}),
      },
    };
  },
};
