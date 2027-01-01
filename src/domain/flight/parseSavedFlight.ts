import {
  flag,
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { FlightResult, SavedAlates, SavedFlight, SavedSwarm } from './NuptialFlight';

const PATH = 'world.flight';
const SIGNS = 3;

/** The winged ants and the flights (schema 84, M6); null without a garden. */
export function parseFlight(raw: unknown): SavedFlight | null {
  if (raw === null) return null;
  const saved = record(raw, PATH);
  const results = list(saved.results, `${PATH}.results`).map((item, k) =>
    parseResult(item, `${PATH}.results.${k}`),
  );
  const seen = nonNegativeInteger(saved.seen, `${PATH}.seen`);
  if (seen > results.length) throw new SaveFormatError(`${PATH}.seen`, 'exceeds the results');
  const alates = parseAlates(saved.alates);
  const swarm = parseSwarm(saved.swarm);
  if (swarm && !alates) throw new SaveFormatError(`${PATH}.swarm`, 'has no winged ants');
  const { plentySince } = saved;
  return {
    wanted: flag(saved.wanted, `${PATH}.wanted`),
    fromYear: positiveInteger(saved.fromYear, `${PATH}.fromYear`),
    plentySince: plentySince === null ? null : nonNegative(plentySince, `${PATH}.plentySince`),
    ...{ alates, swarm, results, seen },
  };
}

function parseAlates(raw: unknown): SavedAlates | null {
  if (raw === null) return null;
  const path = `${PATH}.alates`;
  const saved = record(raw, path);
  return {
    queens: positiveInteger(saved.queens, `${path}.queens`),
    males: nonNegativeInteger(saved.males, `${path}.males`),
    grown: share(saved.grown, `${path}.grown`),
  };
}

function parseSwarm(raw: unknown): SavedSwarm | null {
  if (raw === null) return null;
  const path = `${PATH}.swarm`;
  const saved = record(raw, path);
  return {
    since: nonNegative(saved.since, `${path}.since`),
    minutes: nonNegativeInteger(saved.minutes, `${path}.minutes`),
    signs: signs(saved.signs, `${path}.signs`),
    ground: share(saved.ground, `${path}.ground`),
    away: share(saved.away, `${path}.away`),
    lost: share(saved.lost, `${path}.lost`),
  };
}

function parseResult(raw: unknown, path: string): FlightResult {
  const saved = record(raw, path);
  const stars = positiveInteger(saved.stars, `${path}.stars`);
  if (stars !== 1 && stars !== 2 && stars !== 3) {
    throw new SaveFormatError(`${path}.stars`, 'must be 1 to 3');
  }
  return {
    year: positiveInteger(saved.year, `${path}.year`),
    worldMs: nonNegative(saved.worldMs, `${path}.worldMs`),
    queens: positiveInteger(saved.queens, `${path}.queens`),
    males: nonNegativeInteger(saved.males, `${path}.males`),
    queensAway: nonNegativeInteger(saved.queensAway, `${path}.queensAway`),
    lostGround: nonNegativeInteger(saved.lostGround, `${path}.lostGround`),
    lostAir: nonNegativeInteger(saved.lostAir, `${path}.lostAir`),
    signs: signs(saved.signs, `${path}.signs`),
    stars,
  };
}

function share(raw: unknown, path: string): number {
  const value = nonNegative(raw, path);
  if (value > 1 + 1e-9) throw new SaveFormatError(path, 'exceeds 1');
  return Math.min(1, value);
}

function signs(raw: unknown, path: string): number {
  const value = nonNegativeInteger(raw, path);
  if (value > SIGNS) throw new SaveFormatError(path, 'exceeds the signs of a day');
  return value;
}
