import { CASTES, type Caste, isAntName } from '../colony/Ant';
import { LIFE_DEEDS, type SavedLife } from '../colony/AntLife';
import type { SavedRecord } from '../colony/ColonyRecord';
import { CORPSE_POSE_FLOATS, type CorpseData, UNPLACED } from '../colony/Corpses';
import { DEPARTURE_CAUSES, type DepartedAnt } from '../colony/Departed';
import type { SavedHardship } from '../colony/Hardship';
import {
  finite,
  finiteInteger,
  flag,
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  positiveInteger,
  record,
  SaveFormatError,
} from './saveFields';

/**
 * The save's ledgers of dying (M2-03, schema 14): an ant's life story, the colony's hardship,
 * its dead and the ants it remembers.
 */
export function parseCaste(raw: unknown, path: string): Caste {
  return oneOf(raw, CASTES, path);
}

export function parseAntName(raw: unknown, path: string): string {
  if (typeof raw !== 'string' || !isAntName(raw)) {
    throw new SaveFormatError(path, 'must be a usable name');
  }
  return raw;
}

export function parseLife(raw: unknown, path: string): SavedLife {
  const life = record(raw, path);
  const first = (key: string) => (life[key] === null ? null : finite(life[key], `${path}.${key}`));
  for (const deed of LIFE_DEEDS) nonNegativeInteger(life[deed], `${path}.${deed}`);
  return {
    loads: life.loads as number,
    milkings: life.milkings as number,
    feedings: life.feedings as number,
    cleanings: life.cleanings as number,
    pellets: life.pellets as number,
    led: life.led as number,
    outsideMs: nonNegative(life.outsideMs, `${path}.outsideMs`),
    chillMs: nonNegative(life.chillMs, `${path}.chillMs`),
    firstOutAt: first('firstOutAt'),
    firstLoadAt: first('firstLoadAt'),
    firstMilkingAt: first('firstMilkingAt'),
  };
}

export function parseHardship(raw: unknown): SavedHardship {
  const path = 'world.colony.hardship';
  const hardship = record(raw, path);
  const credit = (key: string) => {
    const value = nonNegative(hardship[key], `${path}.${key}`);
    if (value >= 1) throw new SaveFormatError(`${path}.${key}`, 'must be below 1');
    return value;
  };
  return {
    hungerDays: nonNegative(hardship.hungerDays, `${path}.hungerDays`),
    thirstDays: nonNegative(hardship.thirstDays, `${path}.thirstDays`),
    proteinDays: nonNegative(hardship.proteinDays, `${path}.proteinDays`),
    hungerDeaths: credit('hungerDeaths'),
    thirstDeaths: credit('thirstDeaths'),
    broodMeals: credit('broodMeals'),
    drowned: credit('drowned'),
    chilled: credit('chilled'),
  };
}

/** The bodies: each a dead ant's (an id the colony gave out), no two of one ant. */
export function parseCorpses(raw: unknown, nextAntId: number): CorpseData[] {
  const ids = new Set<number>();
  return list(raw, 'world.colony.corpses').map((item, k) => {
    const path = `world.colony.corpses[${k}]`;
    const corpse = record(item, path);
    const id = pastAntId(corpse.id, nextAntId, `${path}.id`);
    if (ids.has(id)) throw new SaveFormatError(`${path}.id`, 'lies twice');
    ids.add(id);
    const region = finiteInteger(corpse.region, `${path}.region`);
    if (region < UNPLACED) throw new SaveFormatError(`${path}.region`, 'unknown region');
    const pose = list(corpse.pose, `${path}.pose`).map((v, i) => finite(v, `${path}.pose[${i}]`));
    if (pose.length !== CORPSE_POSE_FLOATS) {
      throw new SaveFormatError(`${path}.pose`, `must hold ${CORPSE_POSE_FLOATS} numbers`);
    }
    const cell = finiteInteger(corpse.cell, `${path}.cell`);
    if (cell < UNPLACED || (region === UNPLACED) !== (cell === UNPLACED)) {
      throw new SaveFormatError(`${path}.cell`, 'does not fit its region');
    }
    return {
      id,
      caste: parseCaste(corpse.caste, `${path}.caste`),
      massMg: nonNegative(corpse.massMg, `${path}.massMg`),
      diedAt: finite(corpse.diedAt, `${path}.diedAt`),
      region,
      cell,
      pose,
    };
  });
}

export function parseDeparted(raw: unknown, nextAntId: number): DepartedAnt[] {
  return list(raw, 'world.colony.departed').map((item, k) => {
    const path = `world.colony.departed[${k}]`;
    const ant = record(item, path);
    return {
      id: pastAntId(ant.id, nextAntId, `${path}.id`),
      caste: parseCaste(ant.caste, `${path}.caste`),
      name: parseAntName(ant.name, `${path}.name`),
      bornAt: finite(ant.bornAt, `${path}.bornAt`),
      leftAt: finite(ant.leftAt, `${path}.leftAt`),
      cause: oneOf(ant.cause, DEPARTURE_CAUSES, `${path}.cause`),
      life: parseLife(ant.life, `${path}.life`),
      favourite: flag(ant.favourite, `${path}.favourite`),
    };
  });
}

/** An id the colony has given out. */
function pastAntId(raw: unknown, nextAntId: number, path: string): number {
  const id = positiveInteger(raw, path);
  if (id >= nextAntId) throw new SaveFormatError(path, 'must be below nextAntId');
  return id;
}

/** The colony's record (schema 15, M2-06). */
export function parseRecord(raw: unknown): SavedRecord {
  const saved = record(raw, 'world.colony.record');
  return {
    peakWorkers: nonNegativeInteger(saved.peakWorkers, 'world.colony.record.peakWorkers'),
    hatched: nonNegativeInteger(saved.hatched, 'world.colony.record.hatched'),
  };
}
