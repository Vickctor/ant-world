import { list, nonNegative, nonNegativeInteger, record, SaveFormatError } from '../sim/saveFields';
import type { SavedSight } from './GardenSight';

/** What the colony has seen of the garden (schema 36, MS-04). */
export function parseSight(raw: unknown): SavedSight | null {
  if (raw === null) return null;
  const path = 'world.sight';
  const saved = record(raw, path);
  if (typeof saved.begun !== 'boolean') {
    throw new SaveFormatError(`${path}.begun`, 'must be true or false');
  }
  return {
    begun: saved.begun,
    walked: list(saved.walked, `${path}.walked`).map((at, k) =>
      nonNegative(at, `${path}.walked.${k}`),
    ),
    food: list(saved.food, `${path}.food`).map((id, k) =>
      nonNegativeInteger(id, `${path}.food.${k}`),
    ),
    prey: list(saved.prey, `${path}.prey`).map((item, k) => {
      const at = `${path}.prey.${k}`;
      const seen = record(item, at);
      return { id: nonNegativeInteger(seen.id, `${at}.id`), at: nonNegative(seen.at, `${at}.at`) };
    }),
    far: parseFar(saved.far, `${path}.far`),
  };
}

/** The 20 m forest's explored regions as hex (schema 49). */
function parseFar(raw: unknown, path: string): string {
  if (typeof raw !== 'string' || !/^(?:[0-9a-f]{2})*$/.test(raw)) {
    throw new SaveFormatError(path, 'must be hex digits in pairs');
  }
  return raw;
}
