import {
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { SavedRaise } from './SurfaceRaise';

/** The raised ground of a save (M3-01b, schema 26); null where it was never raised. */
export function parseRaise(raw: unknown): SavedRaise | null {
  if (raw === null) return null;
  const saved = record(raw, 'world.mound');
  const side = positiveInteger(saved.side, 'world.mound.side');
  const raised = list(saved.raised, 'world.mound.raised').map((value, k) => {
    const path = `world.mound.raised.${k}`;
    const pair = list(value, path);
    if (pair.length !== 2) throw new SaveFormatError(path, 'must be a sample and its height');
    const sample = nonNegativeInteger(pair[0], `${path}.0`);
    if (sample >= side * side) throw new SaveFormatError(`${path}.0`, 'must lie on the grid');
    return [sample, nonNegative(pair[1], `${path}.1`)] as const;
  });
  if (new Set(raised.map(([sample]) => sample)).size !== raised.length) {
    throw new SaveFormatError('world.mound.raised', 'one entry per sample');
  }
  return { side, raised };
}
