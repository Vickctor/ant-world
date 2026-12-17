import { finite, oneOf, record, SaveFormatError } from '../sim/saveFields';
import { type SavedSeal, SEAL_PHASES } from './EntranceSeal';

/** The save's nest entrance (schema 39, MS-07). */
export function parseSeal(raw: unknown): SavedSeal {
  const seal = record(raw, 'directives.seal');
  const phase = oneOf(seal.phase, SEAL_PHASES, 'directives.seal.phase');
  const sinceMs = finite(seal.sinceMs, 'directives.seal.sinceMs');
  const fill = seal.fillFromMs;
  const fillFromMs = fill === null ? null : finite(fill, 'directives.seal.fillFromMs');
  if (fillFromMs !== null && phase !== 'closing') {
    throw new SaveFormatError('directives.seal.fillFromMs', 'only while closing');
  }
  return { phase, sinceMs, fillFromMs };
}
