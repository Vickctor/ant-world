import { POSE_STATE_FLOATS } from '../agents/Locomotion';
import {
  finite,
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { PREY_ERRANDS, type PreyShape } from './Prey';
import { PREY_KINDS } from './PreyBalance';
import type { SavedPrey, SavedPreyItem } from './PreyHerd';

/**
 * The garden's living insects in a save (schema 32, MS-08; their shape after a hunt since 33, the
 * spider's meals since 34), or null in older ones.
 */
export function parsePrey(raw: unknown): SavedPrey | null {
  if (raw === null) return null;
  const saved = record(raw, 'world.prey');
  const items = list(saved.items, 'world.prey.items').map(parseItem);
  for (let k = 1; k < items.length; k++) {
    if ((items[k]?.id ?? 0) <= (items[k - 1]?.id ?? 0)) {
      throw new SaveFormatError(`world.prey.items.${k}.id`, 'must be in rising order');
    }
  }
  return {
    lastSlot:
      saved.lastSlot === null ? null : nonNegativeInteger(saved.lastSlot, 'world.prey.lastSlot'),
    spiderDay: saved.spiderDay === null ? null : finite(saved.spiderDay, 'world.prey.spiderDay'),
    items,
  };
}

function parseItem(raw: unknown, k: number): SavedPreyItem {
  const path = `world.prey.items.${k}`;
  const item = record(raw, path);
  const pose = list(item.pose, `${path}.pose`).map((v, n) => finite(v, `${path}.pose.${n}`));
  if (pose.length !== POSE_STATE_FLOATS) {
    throw new SaveFormatError(`${path}.pose`, `must have ${POSE_STATE_FLOATS} numbers`);
  }
  return {
    id: nonNegativeInteger(item.id, `${path}.id`),
    kind: oneOf(item.kind, PREY_KINDS, `${path}.kind`),
    arrivesAt: finite(item.arrivesAt, `${path}.arrivesAt`),
    leavesAt: finite(item.leavesAt, `${path}.leavesAt`),
    entryCell: nonNegativeInteger(item.entryCell, `${path}.entryCell`),
    exitCell: nonNegativeInteger(item.exitCell, `${path}.exitCell`),
    plant: wholeFrom(-1, item.plant, `${path}.plant`),
    errand: oneOf(item.errand, PREY_ERRANDS, `${path}.errand`),
    startledUntil: nonNegative(item.startledUntil, `${path}.startledUntil`),
    restUntil: nonNegative(item.restUntil, `${path}.restUntil`),
    turns: nonNegativeInteger(item.turns, `${path}.turns`),
    ...parseShape(item, path),
    meals: nonNegativeInteger(item.meals, `${path}.meals`),
    mealUntil: finite(item.mealUntil, `${path}.mealUntil`),
    hungryAt: finite(item.hungryAt, `${path}.hungryAt`),
    region: nonNegativeInteger(item.region, `${path}.region`),
    cell: nonNegativeInteger(item.cell, `${path}.cell`),
    target: wholeFrom(-1, item.target, `${path}.target`),
    pose,
  };
}

function parseShape(item: Record<string, unknown>, path: string): PreyShape {
  const vigour = nonNegative(item.vigour, `${path}.vigour`);
  if (vigour > 1) throw new SaveFormatError(`${path}.vigour`, 'must be at most 1');
  if (typeof item.bolting !== 'boolean') {
    throw new SaveFormatError(`${path}.bolting`, 'must be true or false');
  }
  return {
    vigour,
    tiredMs: nonNegative(item.tiredMs, `${path}.tiredMs`),
    harm: nonNegative(item.harm, `${path}.harm`),
    strain: nonNegative(item.strain, `${path}.strain`),
    hurts: nonNegativeInteger(item.hurts, `${path}.hurts`),
    escapes: nonNegativeInteger(item.escapes, `${path}.escapes`),
    bolting: item.bolting,
  };
}

function wholeFrom(least: number, raw: unknown, path: string): number {
  const value = finite(raw, path);
  if (!Number.isInteger(value) || value < least) {
    throw new SaveFormatError(path, `must be a whole number from ${least}`);
  }
  return value;
}
