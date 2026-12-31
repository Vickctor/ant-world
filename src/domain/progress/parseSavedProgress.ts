import { parseMissions } from '../missions/parseSavedMissions';
import type { SavedProgress } from '../sim/SaveGame';
import {
  flag,
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { FOOD_KINDS } from '../world/FoodItem';
import { parseYear } from '../year/parseSavedYear';
import type { SavedStamps } from './MilestoneTracker';
import { parseObservations } from './parseSavedObservations';
import { parseSightings } from './parseSavedSightings';
import { STAMP_IDS } from './Stamp';

/** The save's progress (schema 17, M2-07; observations: schema 18; missions: 35); null without a colony. */
export function parseProgress(raw: unknown): SavedProgress | null {
  if (raw === null) return null;
  const saved = record(raw, 'progress');
  return {
    stamps: parseStamps(saved.stamps),
    observations: parseObservations(saved.observations),
    sightings: parseSightings(saved.sightings),
    missions: parseMissions(saved.missions),
    year: parseYear(saved.year),
  };
}

/** The colony's stamps. */
function parseStamps(raw: unknown): SavedStamps {
  const path = 'progress.stamps';
  const saved = record(raw, path);
  const since = saved.sinceWorldMs;
  const earned = list(saved.earned, `${path}.earned`).map((item, k) => {
    const at = `${path}.earned.${k}`;
    const stamp = record(item, at);
    return {
      id: oneOf(stamp.id, STAMP_IDS, `${at}.id`),
      worldMs: nonNegative(stamp.worldMs, `${at}.worldMs`),
    };
  });
  if (new Set(earned.map((stamp) => stamp.id)).size !== earned.length) {
    throw new SaveFormatError(`${path}.earned`, 'must not hold a stamp twice');
  }
  const seen = nonNegativeInteger(saved.seen, `${path}.seen`);
  if (seen > earned.length) {
    throw new SaveFormatError(`${path}.seen`, 'must not exceed the stamps earned');
  }
  return {
    sinceWorldMs: since === null ? null : nonNegative(since, `${path}.sinceWorldMs`),
    earned,
    seen,
    tasted: list(saved.tasted, `${path}.tasted`).map((kind, k) =>
      oneOf(kind, FOOD_KINDS, `${path}.tasted.${k}`),
    ),
    raining: flag(saved.raining, `${path}.raining`),
  };
}
