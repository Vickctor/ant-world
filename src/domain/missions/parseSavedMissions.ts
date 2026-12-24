import {
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { CHAIN_IDS } from './Chain';
import { MISSION_IDS, MISSION_KINDS } from './Mission';
import type { MissionSlot, SavedMissions } from './MissionLog';

/** The short missions (schema 35, MS-22a). */
export function parseMissions(raw: unknown): SavedMissions {
  const path = 'progress.missions';
  const saved = record(raw, path);
  const slots = list(saved.slots, `${path}.slots`).map((item, k) =>
    parseSlot(item, `${path}.slots.${k}`),
  );
  if (slots.length > MISSION_KINDS.length) {
    throw new SaveFormatError(`${path}.slots`, 'must not hold more places than kinds');
  }
  const done = nonNegativeInteger(saved.done, `${path}.done`);
  const seen = nonNegativeInteger(saved.seen, `${path}.seen`);
  if (seen > done) throw new SaveFormatError(`${path}.seen`, 'must not exceed the missions done');
  const { swappedAt } = saved;
  return {
    slots,
    recent: list(saved.recent, `${path}.recent`).map((item, k) => {
      const at = `${path}.recent.${k}`;
      const entry = record(item, at);
      return {
        id: oneOf(entry.id, MISSION_IDS, `${at}.id`),
        worldMs: nonNegative(entry.worldMs, `${at}.worldMs`),
      };
    }),
    done,
    seen,
    swappedAt: swappedAt === null ? null : nonNegative(swappedAt, `${path}.swappedAt`),
    points: nonNegativeInteger(saved.points, `${path}.points`),
    ...parseChain(saved, path),
  };
}

/** The great missions done, and how many of them the player has seen (M10-07). */
function parseChain(saved: Record<string, unknown>, path: string) {
  const chain = list(saved.chain, `${path}.chain`).map((id, k) =>
    oneOf(id, CHAIN_IDS, `${path}.chain.${k}`),
  );
  const chainSeen = nonNegativeInteger(saved.chainSeen, `${path}.chainSeen`);
  if (chainSeen > chain.length) {
    throw new SaveFormatError(`${path}.chainSeen`, 'must not exceed the goals done');
  }
  return { chain, chainSeen };
}

function parseSlot(raw: unknown, path: string): MissionSlot {
  const slot = record(raw, path);
  return {
    id: slot.id === null ? null : oneOf(slot.id, MISSION_IDS, `${path}.id`),
    count: nonNegativeInteger(slot.count, `${path}.count`),
    since: slot.since === null ? null : nonNegative(slot.since, `${path}.since`),
    fromMs: nonNegative(slot.fromMs, `${path}.fromMs`),
  };
}
