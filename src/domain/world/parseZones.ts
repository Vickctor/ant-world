import { list, nonNegative, oneOf, record, SaveFormatError } from '../sim/saveFields';
import type { SavedZone } from './NestZones';
import { CHAMBER_PURPOSES } from './Zone';

/** The chambers a save's colony dug (M3-02, schema 27); null where there is no colony. */
export function parseZones(raw: unknown): SavedZone[] | null {
  if (raw === null) return null;
  return list(raw, 'world.zones').map((value, k): SavedZone => {
    const path = `world.zones.${k}`;
    const zone = record(value, path);
    const radiusX = nonNegative(zone.radiusX, `${path}.radiusX`);
    const radiusY = nonNegative(zone.radiusY, `${path}.radiusY`);
    if (radiusX === 0 || radiusY === 0) throw new SaveFormatError(path, 'must not be empty');
    return {
      purpose: oneOf(zone.purpose, CHAMBER_PURPOSES, `${path}.purpose`),
      x: nonNegative(zone.x, `${path}.x`),
      y: nonNegative(zone.y, `${path}.y`),
      radiusX,
      radiusY,
    };
  });
}
