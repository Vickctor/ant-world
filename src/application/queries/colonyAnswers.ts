import type { AntActivities } from '@domain/agents/AntActivity';
import type { SavedLife } from '@domain/colony/AntLife';
import type { Colony } from '@domain/colony/Colony';
import { LACK_HUNGER, LACK_THIRST } from '@domain/colony/Hardship';
import { bioMs } from '@domain/core/units';
import { hungerPatience } from '@domain/rules/queenCare';
import type { AntDetail, ColonyInfo, LifeInfo, LossesInfo, WasteInfo } from '../SimulationPort';

/** What the losses' answer needs besides the colony (M2-03). */
export interface LossesParts {
  /** How fast the colony's ants walk now, 0 … 1. */
  readonly paceOf: (colony: Colony) => number;
  /** The colony's patience with hunger and thirst in this game (biological days). */
  readonly graceDays: { readonly hunger: number; readonly thirst: number };
}

/** The waste in the nest and on the midden (M1-10). */
export function wasteInfo(colony: Colony): WasteInfo {
  const { waste } = colony;
  const { version, nestMg, middenMg, mouldMg, apartMg } = waste;
  return { version, nestMg, middenMg, mouldMg, apartMg };
}

/** The colony's ants, in the order they joined. */
export function colonyInfo(colony: Colony): ColonyInfo {
  return {
    ants: colony.population.agents.map(({ id, caste, name, bornAt }) => ({
      id,
      caste,
      name,
      bornAt,
    })),
  };
}

/**
 * One ant for its card: a living one with what it is doing, or one the colony remembers
 * (M2-03); null when there is no such ant.
 */
export function antDetail(
  colony: Colony,
  activities: AntActivities | null,
  id: number,
): AntDetail | null {
  const ant = colony.population.byId(id);
  if (ant) {
    return {
      id: ant.id,
      caste: ant.caste,
      name: ant.name,
      bornAt: ant.bornAt,
      activity: activities?.activityOf(id) ?? null,
      life: lifeInfo(ant.life.data()),
      familiar: ant.familiar,
      favourite: ant.favourite,
      leaving: ant.leaving,
      biggerPercent: Math.round((ant.size - 1) * 100),
      soldier: ant.soldier,
      gone: null,
    };
  }
  const gone = colony.departed.byId(id);
  if (!gone) return null;
  return {
    id: gone.id,
    caste: gone.caste,
    name: gone.name,
    bornAt: bioMs(gone.bornAt),
    activity: null,
    life: lifeInfo(gone.life),
    familiar: true,
    favourite: gone.favourite,
    leaving: false,
    biggerPercent: 0,
    soldier: false,
    gone: { at: bioMs(gone.leftAt), cause: gone.cause },
  };
}

function lifeInfo(life: SavedLife): LifeInfo {
  const at = (value: number | null) => (value === null ? null : bioMs(value));
  return {
    loads: life.loads,
    milkings: life.milkings,
    feedings: life.feedings,
    cleanings: life.cleanings,
    pellets: life.pellets,
    led: life.led,
    firstOutAt: at(life.firstOutAt),
    firstLoadAt: at(life.firstLoadAt),
    firstMilkingAt: at(life.firstMilkingAt),
  };
}

/** Hunger, thirst and what they have cost so far. */
export function lossesInfo(colony: Colony, parts: LossesParts | null): LossesInfo {
  const { hardship, corpses } = colony;
  return {
    hunger: {
      days: hardship.days[LACK_HUNGER] ?? 0,
      graceDays: (parts?.graceDays.hunger ?? 0) * hungerPatience(colony),
    },
    thirst: {
      days: hardship.days[LACK_THIRST] ?? 0,
      graceDays: parts?.graceDays.thirst ?? 0,
    },
    pace: parts ? parts.paceOf(colony) : 1,
    queenCondition: colony.queen?.condition ?? null,
    bodies: corpses.items.length,
    bodiesInNest: corpses.inNest,
    remembered: colony.departed.items.length,
  };
}
