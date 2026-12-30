import { LABOR_BALANCE } from '@content/balance/labor';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import type { Caste } from '@domain/colony/Ant';
import type { Colony } from '@domain/colony/Colony';
import type { DepartureCause } from '@domain/colony/Departed';
import type { QueenTrouble } from '@domain/colony/Queen';
import type { BioMs } from '@domain/core/units';
import { bioMs } from '@domain/core/units';
import { queenNurses } from '@domain/labor/queenNurses';
import { queenHealing } from '@domain/rules/queenCare';

/** The colony's queen (M2-07d): her page in the field journal. Alive, or remembered. */
export interface QueenInfo {
  readonly id: number;
  readonly name: string;
  readonly bornAt: BioMs;
  /** 0 … 1: how well she is (a long famine wears it down). */
  readonly condition: number;
  /** What wears her down now, and until she is well again (biological days; 0: she is). */
  readonly trouble: QueenTrouble | null;
  readonly healBioDays: number;
  /** The chamber she is in (Zone.id); −1 once she is gone. */
  readonly chamber: number;
  /** She eats first in need, and how many nurses keep with her: the usual ones, and more. */
  readonly first: boolean;
  readonly nurses: number;
  readonly escort: number;
  /** When and how she died; null while she lives. */
  readonly gone: { readonly at: BioMs; readonly cause: DepartureCause } | null;
  /** How far the new queen's raising is, 0 … 1 (M10-08); null with a queen or without one. */
  readonly successor: number | null;
}

/** One of the player's favourites (M2-07d), for the list on the colony's card. */
export interface FavouriteInfo {
  readonly id: number;
  readonly name: string;
  readonly caste: Caste;
}

/** The living favourites, in the order they joined, and how many there may be. */
export interface FavouritesInfo {
  readonly ants: readonly FavouriteInfo[];
  readonly max: number;
}

/** The queen, or her memory once she is gone; null before a colony has one. */
export function queenInfo(colony: Colony): QueenInfo | null {
  const queen = colony.queen;
  const { queenFirst: first, escort } = colony.rearing;
  if (queen) {
    const { id, name, bornAt, condition, trouble, chamber } = queen;
    const healBioDays =
      ((1 - condition) * MORTALITY_BALANCE.queen.recoverBioDays) / queenHealing(colony);
    return {
      ...{ id, name, bornAt, condition, trouble, healBioDays, chamber },
      ...{ first, escort, nurses: queenNurses(LABOR_BALANCE.nurse.queenNurses, colony) },
      ...{ gone: null, successor: null },
    };
  }
  const items = colony.departed.items;
  for (let k = items.length - 1; k >= 0; k--) {
    const memory = items[k];
    if (memory?.caste !== 'queen') continue;
    return {
      id: memory.id,
      name: memory.name,
      bornAt: bioMs(memory.bornAt),
      condition: 0,
      ...{ trouble: null, healBioDays: 0, chamber: -1, first, escort, nurses: 0 },
      successor: colony.succession?.progress ?? null,
      gone: { at: bioMs(memory.leftAt), cause: memory.cause },
    };
  }
  return null;
}

/** The favourites as the port answers them: the same object while nothing changed. */
export class FavouriteAnswers {
  readonly #max: number;
  #info: FavouritesInfo | null = null;
  #key = '';

  constructor(max: number) {
    this.#max = max;
  }

  info(colony: Colony): FavouritesInfo {
    let key = '';
    for (const ant of colony.population.agents) if (ant.favourite) key += `${ant.id}:${ant.name}|`;
    if (this.#info && key === this.#key) return this.#info;
    const ants: FavouriteInfo[] = [];
    for (const ant of colony.population.agents) {
      if (ant.favourite) ants.push({ id: ant.id, name: ant.name, caste: ant.caste });
    }
    this.#key = key;
    this.#info = { ants, max: this.#max };
    return this.#info;
  }
}
