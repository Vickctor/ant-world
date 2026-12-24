import {
  finite,
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { Carried, SquadData } from './Squad';
import type { HurtAnt } from './Squads';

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

/** The ants hurt in a hunt, resting in the nest (schema 33, MS-09). */
export function parseHurt(raw: unknown): HurtAnt[] {
  const path = 'directives.hurt';
  const hurt = list(raw, path).map((value, k) => {
    const item = record(value, `${path}[${k}]`);
    return {
      ant: positiveInteger(item.ant, `${path}[${k}].ant`),
      until: finite(item.until, `${path}[${k}].until`),
    };
  });
  unique(
    hurt.map(({ ant }) => ant),
    path,
  );
  return hurt;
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
  if (typeof squad.attacking !== 'boolean') {
    throw new SaveFormatError(`${path}.attacking`, 'must be true or false');
  }
  const leader = squad.leader === null ? null : positiveInteger(squad.leader, `${path}.leader`);
  if (leader !== null && !ants.includes(leader)) {
    throw new SaveFormatError(`${path}.leader`, 'not one of its ants');
  }
  return {
    leader,
    slot: positiveInteger(squad.slot, `${path}.slot`),
    x: finite(squad.x, `${path}.x`),
    z: finite(squad.z, `${path}.z`),
    radiusMm,
    item: squad.item === null ? null : nonNegativeInteger(squad.item, `${path}.item`),
    prey: squad.prey === null ? null : nonNegativeInteger(squad.prey, `${path}.prey`),
    sent: nonNegativeInteger(squad.sent, `${path}.sent`),
    attacking: squad.attacking,
    waitedMs: nonNegative(squad.waitedMs, `${path}.waitedMs`),
    awake: squad.awake,
    ants,
    loads: nonNegativeInteger(squad.loads, `${path}.loads`),
    carried: parseCarried(squad.carried, `${path}.carried`),
  };
}

function parseCarried(raw: unknown, path: string): Carried {
  const carried = record(raw, path);
  return {
    sugarMg: nonNegative(carried.sugarMg, `${path}.sugarMg`),
    proteinMg: nonNegative(carried.proteinMg, `${path}.proteinMg`),
    waterMg: nonNegative(carried.waterMg, `${path}.waterMg`),
  };
}

function unique(ids: readonly number[], path: string): void {
  if (new Set(ids).size !== ids.length) {
    throw new SaveFormatError(path, 'slots and ant ids must be unique');
  }
}
