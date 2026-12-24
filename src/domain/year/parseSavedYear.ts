import {
  type ChronicleEntry,
  isChronicleCategory,
  isChronicleKind,
} from '../journal/ChronicleEntry';
import {
  finiteInteger,
  flag,
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { SEASONS } from '../time/Season';
import { type SavedYear, type SeasonRecord, YEAR_GOAL_IDS } from './YearBook';

/** The save's year (schema 68, M10-10); null before the colony's first season. */
export function parseYear(raw: unknown): SavedYear | null {
  if (raw === null) return null;
  const path = 'progress.year';
  const saved = record(raw, path);
  const records = list(saved.records, `${path}.records`).map((item, k) =>
    parseRecord(item, `${path}.records.${k}`),
  );
  const seen = nonNegativeInteger(saved.seen, `${path}.seen`);
  if (seen > records.length) throw new SaveFormatError(`${path}.seen`, 'exceeds the records');
  return {
    year: positiveInteger(saved.year, `${path}.year`),
    season: oneOf(saved.season, SEASONS, `${path}.season`),
    sinceWorldMs: nonNegative(saved.sinceWorldMs, `${path}.sinceWorldMs`),
    met: list(saved.met, `${path}.met`).map((id, k) =>
      oneOf(id, YEAR_GOAL_IDS, `${path}.met.${k}`),
    ),
    records,
    seen,
  };
}

function parseRecord(raw: unknown, path: string): SeasonRecord {
  const saved = record(raw, path);
  return {
    year: positiveInteger(saved.year, `${path}.year`),
    season: oneOf(saved.season, SEASONS, `${path}.season`),
    goals: list(saved.goals, `${path}.goals`).map((item, k) => {
      const at = `${path}.goals.${k}`;
      const goal = record(item, at);
      return { id: oneOf(goal.id, YEAR_GOAL_IDS, `${at}.id`), met: flag(goal.met, `${at}.met`) };
    }),
    workers: nonNegativeInteger(saved.workers, `${path}.workers`),
    lines: list(saved.lines, `${path}.lines`).map((item, k) =>
      parseLine(item, `${path}.lines.${k}`),
    ),
  };
}

function parseLine(raw: unknown, path: string): ChronicleEntry {
  const line = record(raw, path);
  const { kind, category } = line;
  if (!isChronicleKind(kind)) throw new SaveFormatError(`${path}.kind`, 'unknown');
  if (!isChronicleCategory(category)) throw new SaveFormatError(`${path}.category`, 'unknown');
  const text = (value: unknown, at: string): string | null => {
    if (value === null || typeof value === 'string') return value;
    throw new SaveFormatError(at, 'must be a string');
  };
  return {
    kind,
    category,
    worldMs: nonNegative(line.worldMs, `${path}.worldMs`),
    day: finiteInteger(line.day, `${path}.day`),
    antId: line.antId === null ? null : positiveInteger(line.antId, `${path}.antId`),
    name: text(line.name, `${path}.name`),
    param: text(line.param, `${path}.param`),
    count: line.count === null ? null : finiteInteger(line.count, `${path}.count`),
  };
}
