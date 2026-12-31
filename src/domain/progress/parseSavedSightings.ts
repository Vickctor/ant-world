import {
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { SIGHTING_IDS } from './Sighting';
import type { SavedSightings } from './SightingLog';

/** The animals and scenes the player has watched (schema 80, MV-06). */
export function parseSightings(raw: unknown): SavedSightings {
  const path = 'progress.sightings';
  const saved = record(raw, path);
  const made = list(saved.made, `${path}.made`).map((item, k) => {
    const at = `${path}.made.${k}`;
    const one = record(item, at);
    return {
      id: oneOf(one.id, SIGHTING_IDS, `${at}.id`),
      worldMs: nonNegative(one.worldMs, `${at}.worldMs`),
    };
  });
  if (new Set(made.map(({ id }) => id)).size !== made.length) {
    throw new SaveFormatError(`${path}.made`, 'must not hold a sighting twice');
  }
  const seen = nonNegativeInteger(saved.seen, `${path}.seen`);
  if (seen > made.length) {
    throw new SaveFormatError(`${path}.seen`, 'must not exceed the sightings made');
  }
  return { made, seen };
}
