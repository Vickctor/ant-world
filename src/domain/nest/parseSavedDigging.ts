import {
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { CHAMBER_PURPOSES, type ChamberPurpose } from '../world/Zone';
import type { DigMarkData, SavedDigging } from './NestDigging';

/** A chamber's purpose, or null for a plain rectangle (M3-02). */
function purposeOf(raw: unknown, path: string): ChamberPurpose | null {
  if (raw === null) return null;
  const purpose = CHAMBER_PURPOSES.find((p) => p === raw);
  if (!purpose) throw new SaveFormatError(path, 'must be a chamber purpose or null');
  return purpose;
}

/** The digging of a save (M3-01, schema 25); null where the game has no colony. */
export function parseDigging(raw: unknown): SavedDigging | null {
  if (raw === null) return null;
  const saved = record(raw, 'world.digging');
  const nextId = positiveInteger(saved.nextId, 'world.digging.nextId');
  const marks = list(saved.marks, 'world.digging.marks').map((value, k): DigMarkData => {
    const path = `world.digging.marks.${k}`;
    const mark = record(value, path);
    const id = positiveInteger(mark.id, `${path}.id`);
    if (id >= nextId) throw new SaveFormatError(`${path}.id`, 'must be below nextId');
    const x0 = nonNegativeInteger(mark.x0, `${path}.x0`);
    const y0 = nonNegativeInteger(mark.y0, `${path}.y0`);
    const x1 = nonNegativeInteger(mark.x1, `${path}.x1`);
    const y1 = nonNegativeInteger(mark.y1, `${path}.y1`);
    if (x1 < x0 || y1 < y0) throw new SaveFormatError(path, 'must not be empty');
    return { id, x0, y0, x1, y1, purpose: purposeOf(mark.purpose, `${path}.purpose`) };
  });
  if (new Set(marks.map((mark) => mark.id)).size !== marks.length) {
    throw new SaveFormatError('world.digging.marks', 'one mark per id');
  }
  const begun = list(saved.begun, 'world.digging.begun').map((value, k) => {
    const path = `world.digging.begun.${k}`;
    const pair = list(value, path);
    if (pair.length !== 2) throw new SaveFormatError(path, 'must be a cell and its pellets');
    return [
      nonNegativeInteger(pair[0], `${path}.0`),
      positiveInteger(pair[1], `${path}.1`),
    ] as const;
  });
  if (new Set(begun.map(([cell]) => cell)).size !== begun.length) {
    throw new SaveFormatError('world.digging.begun', 'one entry per voxel');
  }
  return { nextId, marks, begun, moundMm3: nonNegative(saved.moundMm3, 'world.digging.moundMm3') };
}
