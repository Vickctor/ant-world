import {
  finite,
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { RallyData } from './RallyCall';

/** The save's running rally (schema 30, MS-05), or null. */
export function parseRally(raw: unknown): RallyData | null {
  if (raw === null) return null;
  const path = 'directives.rally';
  const rally = record(raw, path);
  const ants = list(rally.ants, `${path}.ants`).map((id, k) =>
    positiveInteger(id, `${path}.ants[${k}]`),
  );
  if (ants.length === 0) throw new SaveFormatError(`${path}.ants`, 'must not be empty');
  if (new Set(ants).size !== ants.length) {
    throw new SaveFormatError(`${path}.ants`, 'ant ids must be unique');
  }
  const radiusMm = nonNegative(rally.radiusMm, `${path}.radiusMm`);
  if (radiusMm === 0) throw new SaveFormatError(`${path}.radiusMm`, 'must be positive');
  return {
    x: finite(rally.x, `${path}.x`),
    z: finite(rally.z, `${path}.z`),
    radiusMm,
    item: rally.item === null ? null : nonNegativeInteger(rally.item, `${path}.item`),
    untilMs: finite(rally.untilMs, `${path}.untilMs`),
    ants,
    loads: nonNegativeInteger(rally.loads, `${path}.loads`),
  };
}
