import {
  finite,
  list,
  nonNegative,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { TrailData } from './Trail';

/** The save's trails (schema 37, MS-06): each slot and each ant laying one at most once. */
export function parseTrails(raw: unknown): TrailData[] {
  const path = 'directives.trails';
  const trails = list(raw, path).map((value, k) => parseTrail(value, `${path}[${k}]`));
  const slots = trails.map(({ slot }) => slot);
  const layers = trails.flatMap((trail) => trail.layers);
  if (new Set(slots).size !== slots.length || new Set(layers).size !== layers.length) {
    throw new SaveFormatError(path, 'slots and ant ids must be unique');
  }
  return trails;
}

function parseTrail(raw: unknown, path: string): TrailData {
  const trail = record(raw, path);
  const points = list(trail.points, `${path}.points`).map((at, k) =>
    finite(at, `${path}.points[${k}]`),
  );
  if (points.length < 4 || points.length % 2 !== 0) {
    throw new SaveFormatError(`${path}.points`, 'must be at least two places');
  }
  const strength = nonNegative(trail.strength, `${path}.strength`);
  if (strength > 1) throw new SaveFormatError(`${path}.strength`, 'must be at most 1');
  return {
    slot: positiveInteger(trail.slot, `${path}.slot`),
    points,
    strength,
    laidMm: nonNegative(trail.laidMm, `${path}.laidMm`),
    layers: list(trail.layers, `${path}.layers`).map((ant, k) =>
      positiveInteger(ant, `${path}.layers[${k}]`),
    ),
    roof: trail.roof === null ? null : nonNegative(trail.roof, `${path}.roof`),
  };
}
