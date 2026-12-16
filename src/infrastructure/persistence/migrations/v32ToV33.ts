import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** An insect no ant has touched. */
const WHOLE = {
  vigour: 1,
  tiredMs: 0,
  harm: 0,
  strain: 0,
  hurts: 0,
  escapes: 0,
  bolting: false,
} as const;

/**
 * Schema 33 (MS-09, ADR-0066): hunting. In a version 32 save no squad hunts, no ant is hurt, and
 * the garden's insects are whole; nobody died in a fight in the last absence.
 */
export const V32_TO_V33: Migration = {
  from: 32,
  to: 33,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const { world, directives, chronicle } = raw;
    return {
      ...raw,
      world: withShapes(world),
      directives: withHunts(directives),
      chronicle: withFights(chronicle),
    };
  },
};

function withShapes(world: unknown): unknown {
  if (!isObject(world) || !isObject(world.prey) || !Array.isArray(world.prey.items)) return world;
  const items = world.prey.items.map((item) => (isObject(item) ? { ...item, ...WHOLE } : item));
  return { ...world, prey: { ...world.prey, items } };
}

function withHunts(directives: unknown): unknown {
  if (!isObject(directives)) return directives;
  const squads = Array.isArray(directives.squads)
    ? directives.squads.map((squad) => (isObject(squad) ? { ...squad, ...noHunt(squad) } : squad))
    : directives.squads;
  return { ...directives, squads, hurt: [] };
}

function withFights(chronicle: unknown): unknown {
  if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return chronicle;
  const { lastAbsence } = chronicle;
  if (!isObject(lastAbsence.departed)) return chronicle;
  const departed = { ...lastAbsence.departed, fight: 0 };
  return { ...chronicle, lastAbsence: { ...lastAbsence, departed } };
}

function noHunt({ ants }: Raw) {
  const sent = Array.isArray(ants) ? ants.length : 0;
  return { prey: null, sent, attacking: false, waitedMs: 0 };
}
