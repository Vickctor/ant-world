import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** An ant's life story before anything was counted. */
const NEW_LIFE = {
  loads: 0,
  milkings: 0,
  feedings: 0,
  cleanings: 0,
  outsideMs: 0,
  firstOutAt: null,
  firstLoadAt: null,
  firstMilkingAt: null,
};

/**
 * Schema 14 (M2-03, ADR-0035): the game has a difficulty and the colony a name; every ant a
 * life story, the queen a condition; the colony its hardship, its dead and the ants it
 * remembers. A version 13 game goes on in normal mode, without a name (the player can give
 * one), its ants' stories begin now, the queen is well, nobody has gone hungry or died.
 */
export const V13_TO_V14: Migration = {
  from: 13,
  to: 14,
  migrate(raw) {
    if (!isObject(raw)) return raw;
    const config = isObject(raw.config) ? raw.config : {};
    const game = { ...raw, config: { ...config, difficulty: 'normal', colonyName: '' } };
    const world = raw.world;
    if (!isObject(world) || !isObject(world.colony)) return game;
    const colony = world.colony;
    const ants = Array.isArray(colony.ants) ? colony.ants.map(withStory) : colony.ants;
    return {
      ...game,
      world: {
        ...world,
        colony: {
          ...colony,
          ants,
          hardship: {
            hungerDays: 0,
            thirstDays: 0,
            proteinDays: 0,
            hungerDeaths: 0,
            thirstDeaths: 0,
            broodMeals: 0,
          },
          corpses: [],
          departed: [],
        },
      },
    };
  },
};

function withStory(ant: unknown): unknown {
  if (!isObject(ant)) return ant;
  return {
    ...ant,
    life: { ...NEW_LIFE },
    familiar: false,
    leaving: false,
    condition: ant.caste === 'queen' ? 1 : null,
  };
}
