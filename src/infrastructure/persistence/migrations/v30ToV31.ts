import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 31 (MS-05b, ADR-0064): the player's squads in the place of the one rally. A rally that
 * runs becomes the first squad, without its hour; it went on at night, so it goes on in this one.
 */
export const V30_TO_V31: Migration = {
  from: 30,
  to: 31,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    const { rally, ...directives } = raw.directives;
    return { ...raw, directives: { ...directives, squads: isObject(rally) ? [squad(rally)] : [] } };
  },
};

function squad({ untilMs: _, ...rally }: Raw): Raw {
  return { slot: 1, ...rally, awake: true };
}
