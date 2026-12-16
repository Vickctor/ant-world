import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 27 (M3-02, ADR-0055): the player marks chambers with a purpose, and the dug ones
 * become zones. A version 26 save's marks are plain rectangles (`purpose: null`), and its
 * colony has dug no chamber yet (`world.zones: []`; null without a colony).
 */
export const V26_TO_V27: Migration = {
  from: 26,
  to: 27,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const world = raw.world;
    if (!isObject(world)) return raw;
    const digging = isObject(world.digging) ? plainMarks(world.digging) : (world.digging ?? null);
    const zones = world.colony == null ? null : [];
    return { ...raw, world: { ...world, digging, zones } };
  },
};

function plainMarks(digging: Raw): Raw {
  if (!Array.isArray(digging.marks)) return digging;
  const marks = digging.marks.map((mark: unknown) =>
    isObject(mark) ? { ...mark, purpose: null } : mark,
  );
  return { ...digging, marks };
}
