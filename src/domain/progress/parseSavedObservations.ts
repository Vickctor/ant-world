import {
  finiteInteger,
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { OBSERVATION_IDS } from './Observation';
import type { ObservationSlot, SavedObservations } from './ObservationLog';

/** The field journal's observations (schema 18, M2-07b). */
export function parseObservations(raw: unknown): SavedObservations {
  const path = 'progress.observations';
  const saved = record(raw, path);
  const slots = list(saved.slots, `${path}.slots`).map((item, k) =>
    parseSlot(item, `${path}.slots.${k}`),
  );
  const made = list(saved.made, `${path}.made`).map((item, k) => {
    const at = `${path}.made.${k}`;
    const entry = record(item, at);
    return {
      id: oneOf(entry.id, OBSERVATION_IDS, `${at}.id`),
      worldMs: nonNegative(entry.worldMs, `${at}.worldMs`),
    };
  });
  const ids = [...made.map((entry) => entry.id), ...slots.flatMap((slot) => slot.id ?? [])];
  if (new Set(ids).size !== ids.length) {
    throw new SaveFormatError(path, 'must not hold an observation twice');
  }
  const seen = nonNegativeInteger(saved.seen, `${path}.seen`);
  if (seen > made.length) {
    throw new SaveFormatError(`${path}.seen`, 'must not exceed the observations made');
  }
  const swapDay = saved.swapDay;
  return {
    slots,
    made,
    seen,
    swapDay: swapDay === null ? null : finiteInteger(swapDay, `${path}.swapDay`),
  };
}

function parseSlot(raw: unknown, path: string): ObservationSlot {
  const slot = record(raw, path);
  return {
    id: slot.id === null ? null : oneOf(slot.id, OBSERVATION_IDS, `${path}.id`),
    fromDay: finiteInteger(slot.fromDay, `${path}.fromDay`),
  };
}
