import {
  finite,
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { SquadData } from './Squad';

/** The save's squads (schema 31, MS-05b): each slot and each ant at most once. */
export function parseSquads(raw: unknown): SquadData[] {
  const path = 'directives.squads';
  const squads = list(raw, path).map((value, k) => parseSquad(value, `${path}[${k}]`));
  unique(
    squads.map((squad) => squad.slot),
    path,
  );
  unique(
    squads.flatMap((squad) => squad.ants),
    path,
  );
  return squads;
}

function parseSquad(raw: unknown, path: string): SquadData {
  const squad = record(raw, path);
  const ants = list(squad.ants, `${path}.ants`).map((id, k) =>
    positiveInteger(id, `${path}.ants[${k}]`),
  );
  const radiusMm = nonNegative(squad.radiusMm, `${path}.radiusMm`);
  if (radiusMm === 0) throw new SaveFormatError(`${path}.radiusMm`, 'must be positive');
  if (typeof squad.awake !== 'boolean') {
    throw new SaveFormatError(`${path}.awake`, 'must be true or false');
  }
  return {
    slot: positiveInteger(squad.slot, `${path}.slot`),
    x: finite(squad.x, `${path}.x`),
    z: finite(squad.z, `${path}.z`),
    radiusMm,
    item: squad.item === null ? null : nonNegativeInteger(squad.item, `${path}.item`),
    awake: squad.awake,
    ants,
    loads: nonNegativeInteger(squad.loads, `${path}.loads`),
  };
}

function unique(ids: readonly number[], path: string): void {
  if (new Set(ids).size !== ids.length) {
    throw new SaveFormatError(path, 'slots and ant ids must be unique');
  }
}
