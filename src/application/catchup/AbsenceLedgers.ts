import { WEATHER_KINDS, type WeatherKind } from '@domain/climate/Weather';
import type { AbsenceLedger } from '@domain/journal/AbsenceRecord';
import type { WorkTally } from '@domain/labor/WorldOps';
import type { SimulationPort } from '../SimulationPort';

/** The colony as the port shows it now, for an absence's before and after (M2-06). */
export function ledgerNow(port: SimulationPort): AbsenceLedger {
  const brood = port.query({ type: 'Brood' });
  const needs = port.query({ type: 'Needs' });
  const losses = port.query({ type: 'Losses' });
  return {
    workers: workersNow(port),
    eggs: brood?.eggs ?? 0,
    larvae: brood?.larvae ?? 0,
    pupae: brood?.pupae ?? 0,
    sugar: needs?.sugar.level ?? 0,
    protein: needs?.protein.level ?? 0,
    water: needs?.water.level ?? 0,
    aphids: knownAphidsNow(port),
    nestWasteMg: port.query({ type: 'Waste' })?.nestMg ?? 0,
    bodiesInNest: losses?.bodiesInNest ?? 0,
    queenCondition: losses?.queenCondition ?? null,
  };
}

function workersNow(port: SimulationPort): number {
  let workers = 0;
  for (const ant of port.query({ type: 'Colony' })?.ants ?? []) {
    if (ant.caste === 'worker') workers++;
  }
  return workers;
}

/** The aphids on the plants the colony's scouts have found. */
function knownAphidsNow(port: SimulationPort): number {
  let aphids = 0;
  for (const herd of port.query({ type: 'Aphids' })?.colonies ?? []) {
    if (herd.known) aphids += herd.count;
  }
  return aphids;
}

/** The weather's hours of each kind so far (none without a garden). */
export function weatherHoursNow(port: SimulationPort): Record<WeatherKind, number> {
  const seen = port.query({ type: 'Weather' })?.hoursSeen;
  const hours = {} as Record<WeatherKind, number>;
  for (const kind of WEATHER_KINDS) hours[kind] = seen?.[kind] ?? 0;
  return hours;
}

/** The hours of each kind between two counts. */
export function weatherHoursSince(
  before: Readonly<Record<WeatherKind, number>>,
  now: Readonly<Record<WeatherKind, number>>,
): Record<WeatherKind, number> {
  const hours = {} as Record<WeatherKind, number>;
  for (const kind of WEATHER_KINDS) hours[kind] = Math.max(0, now[kind] - before[kind]);
  return hours;
}

/** A copy of the work's tally, to take differences from. */
export function tallyCopy(tally: Readonly<WorkTally>): WorkTally {
  return { ...tally };
}
