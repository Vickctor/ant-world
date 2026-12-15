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
} from '../sim/saveFields';
import type { SavedChronicle } from './Chronicle';
import { CHRONICLE_CATEGORIES, CHRONICLE_KINDS, type ChronicleEntry } from './ChronicleEntry';
import type { HiddenLines } from './ChronicleLog';
import type { SavedWatch } from './ChronicleWatch';
import { DAILY_FIELDS, type DailyRow } from './DailySeries';
import { parseGauges } from './GaugeWatch';

type Story = Pick<SavedChronicle, 'entries' | 'hidden' | 'series' | 'watch' | 'gauges'>;

/** The chronicle's story, days and counts (schema 19, M2-07c). */
export function parseStory(saved: Record<string, unknown>): Story {
  const entries = list(saved.entries, 'chronicle.entries').map((raw, k) =>
    parseEntry(raw, `chronicle.entries.${k}`),
  );
  for (let k = 1; k < entries.length; k++) {
    const previous = entries[k - 1];
    const entry = entries[k];
    if (previous && entry && entry.worldMs < previous.worldMs) {
      throw new SaveFormatError(`chronicle.entries.${k}`, 'out of order');
    }
  }
  return {
    entries,
    hidden: list(saved.hidden, 'chronicle.hidden').map((raw, k) =>
      parseHidden(raw, `chronicle.hidden.${k}`),
    ),
    series: list(saved.series, 'chronicle.series').map((raw, k) =>
      parseRow(raw, `chronicle.series.${k}`),
    ),
    watch: parseWatch(saved.watch, 'chronicle.watch'),
    gauges: parseGauges(saved.gauges, 'chronicle.gauges'),
  };
}

function parseEntry(raw: unknown, path: string): ChronicleEntry {
  const e = record(raw, path);
  const at = (key: string) => `${path}.${key}`;
  const orNull = <T>(value: unknown, parse: (v: unknown) => T): T | null =>
    value === null ? null : parse(value);
  return {
    kind: oneOf(e.kind, CHRONICLE_KINDS, at('kind')),
    category: oneOf(e.category, CHRONICLE_CATEGORIES, at('category')),
    worldMs: finite(e.worldMs, at('worldMs')),
    day: finiteInteger(e.day, at('day')),
    antId: orNull(e.antId, (v) => nonNegativeInteger(v, at('antId'))),
    name: orNull(e.name, (v) => text(v, at('name'))),
    param: orNull(e.param, (v) => text(v, at('param'))),
    count: orNull(e.count, (v) => nonNegativeInteger(v, at('count'))),
  };
}

function parseHidden(raw: unknown, path: string): HiddenLines {
  const h = record(raw, path);
  return {
    day: finiteInteger(h.day, `${path}.day`),
    count: positiveInteger(h.count, `${path}.count`),
  };
}

function parseRow(raw: unknown, path: string): DailyRow {
  const r = record(raw, path);
  const row: Record<string, number> = {};
  for (const field of DAILY_FIELDS) {
    row[field] =
      field === 'day'
        ? finiteInteger(r[field], `${path}.day`)
        : nonNegative(r[field], `${path}.${field}`);
  }
  return row as unknown as DailyRow;
}

function parseWatch(raw: unknown, path: string): SavedWatch {
  const w = record(raw, path);
  const at = (key: string) => `${path}.${key}`;
  const count = (key: string) => nonNegativeInteger(w[key], at(key));
  return {
    day: w.day === null ? null : finiteInteger(w.day, at('day')),
    worldMs: w.worldMs === null ? null : finite(w.worldMs, at('worldMs')),
    hunger: flag(w.hunger, at('hunger')),
    thirst: flag(w.thirst, at('thirst')),
    peak: count('peak'),
    hatched: count('hatched'),
    departed: count('departed'),
    foods: count('foods'),
    rainMs: nonNegative(w.rainMs, at('rainMs')),
    queenMark: w.queenMark === null ? null : nonNegativeInteger(w.queenMark, at('queenMark')),
    queenWeak: flag(w.queenWeak, at('queenWeak')),
  };
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length > 200) throw new SaveFormatError(path, 'bad text');
  return value;
}
