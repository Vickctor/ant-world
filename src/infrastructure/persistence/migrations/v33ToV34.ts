import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/**
 * Schema 34 (MS-11, ADR-0067): the wandering spider and the alarm. In a version 33 save no
 * spider has come yet (the first one comes the day after the game goes on), no insect has caught
 * an ant, and nobody calls the ants home; no ant fell to a spider in the last absence.
 */
export const V33_TO_V34: Migration = {
  from: 33,
  to: 34,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const { world, directives, chronicle } = raw;
    return {
      ...raw,
      world: withSpider(world),
      directives: isObject(directives) ? { ...directives, alarm: null } : directives,
      chronicle: withSpiderDeaths(chronicle),
    };
  },
};

function withSpider(world: unknown): unknown {
  if (!isObject(world) || !isObject(world.prey) || !Array.isArray(world.prey.items)) return world;
  const items = world.prey.items.map((item) => (isObject(item) ? { ...item, ...fed(item) } : item));
  return { ...world, prey: { ...world.prey, spiderDay: null, items } };
}

/** An insect that has eaten no ant, as a new one starts. */
function fed({ arrivesAt }: Raw) {
  return { meals: 0, mealUntil: arrivesAt, hungryAt: arrivesAt };
}

function withSpiderDeaths(chronicle: unknown): unknown {
  if (!isObject(chronicle) || !isObject(chronicle.lastAbsence)) return chronicle;
  const { lastAbsence } = chronicle;
  if (!isObject(lastAbsence.departed)) return chronicle;
  const departed = { ...lastAbsence.departed, spider: 0 };
  return { ...chronicle, lastAbsence: { ...lastAbsence, departed } };
}
