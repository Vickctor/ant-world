import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 43 (M4-01, ADR-0078): the seasons. A game says how its year passes; every older one
 * goes on in a garden year that begins in early summer when it was saved, so it is summer when
 * it is loaded, as it always was. The debug panel's date shift starts at none. Snow is a new
 * weather: the latest absence's hours of weather count none of it.
 */
export const V42_TO_V43: Migration = {
  from: 42,
  to: 43,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.config) || !isObject(raw.world)) return raw;
    const time = isObject(raw.time) ? raw.time : {};
    const originMs = typeof time.worldMs === 'number' ? time.worldMs : 0;
    return {
      ...raw,
      config: { ...raw.config, calendar: { mode: 'garden', originMs } },
      world: { ...raw.world, season: raw.world.day === null ? null : { shiftDays: 0 } },
      chronicle: withoutSnow(raw.chronicle),
    };
  },
};

/** The latest absence's hours of weather, with none of snow. */
function withoutSnow(chronicle: unknown): unknown {
  if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return chronicle;
  const absence = chronicle.lastAbsence;
  if (!isObject(absence.weatherHours)) return chronicle;
  return {
    ...chronicle,
    lastAbsence: { ...absence, weatherHours: { ...absence.weatherHours, snow: 0 } },
  };
}
