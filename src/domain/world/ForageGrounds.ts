import { mix32 } from '../core/hash';
import type { Hashable, StateHasher } from '../core/StateHasher';
import { MS_PER_DAY } from '../core/units';
import type { WholePlace } from './MarkRegistry';

/** The foraging grounds' numbers (content/balance/grounds.ts). */
export interface GroundsBalance {
  readonly areaMm: number;
  readonly side: number;
  readonly fertility: readonly [number, number];
  readonly capacityMg: { readonly sugar: number; readonly protein: number };
  readonly recoverHalfDays: number;
  readonly chosenChance: number;
  readonly bigColony: {
    readonly aboveLevel: number;
    readonly more: number;
    readonly fruitChance: number;
  };
  readonly tries: number;
}

/** How a difficulty treats the grounds (content/balance/difficulty.ts `foraging`). */
export interface ForagingRules {
  /** How fast gathering exhausts an area, against the balance's; 0: never. */
  readonly wear: number;
  /** The share of the forest's scattered food beyond the clearing that comes. */
  readonly scattered: number;
}

/** An area the ants have gathered on: its index and how exhausted it is, 0 … 1. */
export interface TiredArea {
  readonly area: number;
  readonly tired: number;
}

/** The grounds as the save holds them (schema 70). */
export interface SavedGrounds {
  /** The area the player sends the gatherers to; null: round the nest. */
  readonly chosen: number | null;
  /** The areas not wholly rested, in rising order. */
  readonly tired: readonly TiredArea[];
}

export const FRESH_GROUNDS: SavedGrounds = { chosen: null, tired: [] };

/** Keeps the areas' fertility apart from every other use of the seed. */
const FERTILITY_SALT = 0x67726f75;
const UINT32 = 2 ** 32;
/** An area rested to this is as good as new. */
const RESTED = 0.001;

/**
 * The foraging grounds (MJ-01, ADR-0143): how rich each area of the forest is now, and the one
 * the player chose. What is carried off an area exhausts it (`harvest`); it recovers by halves
 * (`recover`), the same in one long step as in many short ones. Without a choice the colony
 * gathers round its nest.
 */
export class ForageGrounds implements Hashable {
  readonly balance: GroundsBalance;
  readonly rules: ForagingRules;
  readonly home: number;
  readonly #seed: number;
  readonly #tired: Float64Array;
  #chosen: number | null;
  #focus: WholePlace | null = null;
  #version = 0;
  /** The colony's growth levels above the usual (M8-05); the colony's own, not saved here. */
  #bigLevels = 0;

  constructor(
    balance: GroundsBalance,
    rules: ForagingRules,
    seed: number,
    saved: SavedGrounds = FRESH_GROUNDS,
  ) {
    this.balance = balance;
    this.rules = rules;
    this.#seed = seed;
    const areas = balance.side * balance.side;
    this.home = (areas - 1) / 2;
    this.#tired = new Float64Array(areas);
    for (const { area, tired } of saved.tired) this.#tired[area] = tired;
    this.#chosen = null;
    this.choose(saved.chosen);
  }

  get count(): number {
    return this.#tired.length;
  }

  /** The area the player chose; null: round the nest. */
  get chosen(): number | null {
    return this.#chosen;
  }

  /** The chosen area as a circle the ants look in, as in a gather mark; null round the nest. */
  get focus(): WholePlace | null {
    return this.#focus;
  }

  /** Grows with every change; not game state. */
  get version(): number {
    return this.#version;
  }

  /** The colony has reached growth level `level` (M8-05). */
  grow(level: number): void {
    this.#bigLevels = Math.max(0, level - this.balance.bigColony.aboveLevel);
  }

  /** How many times the usual the chosen area gives a big colony (M8-05), 1 to a smaller one. */
  get plenty(): number {
    return 1 + this.balance.bigColony.more * this.#bigLevels;
  }

  /** The chance a slot brings a fruit to a rested chosen area, for a big colony (M8-05). */
  get fruitChance(): number {
    return this.balance.bigColony.fruitChance * this.#bigLevels;
  }

  /** The gatherers go to `area` from now on; null or the nest's own: round the nest. */
  choose(area: number | null): void {
    this.#chosen = area === this.home ? null : area;
    this.#focus =
      this.#chosen === null
        ? null
        : {
            x: this.middleX(this.#chosen),
            z: this.middleZ(this.#chosen),
            radiusMm: this.balance.areaMm / 2,
          };
    this.#version++;
  }

  /** The area under (x, z), or −1 beyond the grounds. */
  areaAt(x: number, z: number): number {
    const { areaMm, side } = this.balance;
    const col = Math.floor(x / areaMm + side / 2);
    const row = Math.floor(z / areaMm + side / 2);
    if (col < 0 || row < 0 || col >= side || row >= side) return -1;
    return col + row * side;
  }

  middleX(area: number): number {
    const { areaMm, side } = this.balance;
    return ((area % side) - (side - 1) / 2) * areaMm;
  }

  middleZ(area: number): number {
    const { areaMm, side } = this.balance;
    return (Math.floor(area / side) - (side - 1) / 2) * areaMm;
  }

  /** How rich `area` is when rested: its own luck, 1 round the nest. */
  fertility(area: number): number {
    if (area === this.home) return 1;
    const [least, most] = this.balance.fertility;
    const luck = (mix32(mix32(this.#seed ^ FERTILITY_SALT) ^ area) + 0.5) / UINT32;
    return least + (most - least) * luck;
  }

  /** How exhausted `area` is, 0 … 1. */
  tired(area: number): number {
    return this.#tired[area] ?? 0;
  }

  /** How rich `area` is now, 0 … its fertility; off the grounds nobody gathers: 1. */
  richness(area: number): number {
    return area < 0 ? 1 : this.fertility(area) * (1 - this.tired(area));
  }

  /** Food carried off (x, z): its area grows poorer. */
  harvest(x: number, z: number, sugarMg: number, proteinMg: number): void {
    const area = this.areaAt(x, z);
    if (area < 0 || !(this.rules.wear > 0)) return;
    const { capacityMg } = this.balance;
    const used = sugarMg / capacityMg.sugar + proteinMg / capacityMg.protein;
    if (!(used > 0)) return;
    const lasts = this.fertility(area) * (area === this.#chosen ? this.plenty : 1);
    const worn = (used * this.rules.wear) / lasts;
    this.#tired[area] = Math.min(1, this.tired(area) + worn);
    this.#version++;
  }

  /** `dtMs` of the garden's time passed. */
  recover(dtMs: number): void {
    const kept = 0.5 ** (dtMs / (this.balance.recoverHalfDays * MS_PER_DAY));
    const tired = this.#tired;
    for (let k = 0; k < tired.length; k++) {
      const before = tired[k] ?? 0;
      if (before === 0) continue;
      const after = before * kept;
      tired[k] = after < RESTED ? 0 : after;
    }
    this.#version++;
  }

  data(): SavedGrounds {
    const tired: TiredArea[] = [];
    this.#tired.forEach((value, area) => {
      if (value > 0) tired.push({ area, tired: value });
    });
    return { chosen: this.#chosen, tired };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.#chosen ?? -1);
    for (let k = 0; k < this.#tired.length; k++) {
      const value = this.#tired[k] ?? 0;
      if (value > 0) hasher.uint32(k).float64(value);
    }
  }
}
