import {
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { SavedChamberPlan, SavedZone } from './NestZones';
import { CHAMBER_PURPOSES, type ChamberPurpose, STORE_KEEPS } from './Zone';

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

/** What the player changed on the chambers (M8-25b, schema 81; M8-23, schema 82). */
export function parseChamberPlans(raw: unknown): SavedChamberPlan[] {
  return list(raw, 'world.chamberPlans').map((value, k): SavedChamberPlan => {
    const path = `world.chamberPlans.${k}`;
    const plan = record(value, path);
    return {
      zone: nonNegativeInteger(plan.zone, `${path}.zone`),
      purpose: purposeOf(plan.purpose, `${path}.purpose`),
      turning: purposeOf(plan.turning, `${path}.turning`),
      keeps: oneOf(plan.keeps, STORE_KEEPS, `${path}.keeps`),
      sugarMg: nonNegative(plan.sugarMg, `${path}.sugarMg`),
      proteinMg: nonNegative(plan.proteinMg, `${path}.proteinMg`),
    };
  });
}

function purposeOf(raw: unknown, path: string): ChamberPurpose | null {
  return raw === null ? null : oneOf(raw, CHAMBER_PURPOSES, path);
}
