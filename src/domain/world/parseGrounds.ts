import { GROUNDS_BALANCE } from '@content/balance/grounds';
import { list, nonNegative, nonNegativeInteger, record, SaveFormatError } from '../sim/saveFields';
import type { SavedGrounds } from './ForageGrounds';

const AREAS = GROUNDS_BALANCE.side ** 2;

/** The foraging grounds (schema 70, MJ-01). */
export function parseGrounds(raw: unknown): SavedGrounds | null {
  if (raw === null) return null;
  const path = 'world.grounds';
  const saved = record(raw, path);
  return {
    chosen: saved.chosen === null ? null : areaOf(saved.chosen, `${path}.chosen`),
    tired: list(saved.tired, `${path}.tired`).map((value, k) => {
      const at = `${path}.tired.${k}`;
      const item = record(value, at);
      const tired = nonNegative(item.tired, `${at}.tired`);
      if (tired > 1) throw new SaveFormatError(`${at}.tired`, 'must be at most 1');
      return { area: areaOf(item.area, `${at}.area`), tired };
    }),
  };
}

function areaOf(raw: unknown, path: string): number {
  const area = nonNegativeInteger(raw, path);
  if (area >= AREAS) throw new SaveFormatError(path, 'must be an area of the grounds');
  return area;
}
