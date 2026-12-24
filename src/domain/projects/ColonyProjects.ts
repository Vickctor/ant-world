import type { Hashable, StateHasher } from '../core/StateHasher';
import { type AntSkills, antSkills } from './antSkills';
import { UPGRADE_IDS, type UpgradeId } from './Upgrade';

/** The colony's upgrades as plain data, for the save (schema 23, M2-08; levels schema 48). */
export interface SavedProjects {
  /** The upgrade being made, or null. */
  readonly building: UpgradeId | null;
  /** The levels made of each upgrade (M5-04). */
  readonly levels: Readonly<Record<UpgradeId, number>>;
  /** How far each upgrade's next level is, 0 … 1 (0 for all but the one being made). */
  readonly progress: Readonly<Record<UpgradeId, number>>;
  /**
   * How richly the larvae have lately been fed, 0 … 1: the bigger workers of the well-fed
   * larvae hatch with it (M2-08).
   */
  readonly richness: number;
}

/** Where each upgrade stands in the arrays: asked for every ant on a trail. */
const INDEX: Readonly<Record<UpgradeId, number>> = Object.fromEntries(
  UPGRADE_IDS.map((id, k) => [id, k]),
) as Record<UpgradeId, number>;

/** Every upgrade at `value`. */
export function eachUpgrade(value: number): Record<UpgradeId, number> {
  const out = {} as Record<UpgradeId, number>;
  for (const id of UPGRADE_IDS) out[id] = value;
  return out;
}

export const NO_PROJECTS: SavedProjects = {
  building: null,
  levels: eachUpgrade(0),
  progress: eachUpgrade(0),
  richness: 0,
};

/** No upgrade has more levels than this. */
const MAX_LEVEL = 3;

/**
 * The colony's upgrades (M2-08, ADR-0049; levels M5-04, ADR-0094): one level of one upgrade at
 * a time is made, from the surplus and the workers' time (`ProjectWork`) or of soil by the
 * ants' trips (M3-02b); a level made stays made. Also how well the larvae have been fed lately,
 * which the well-fed larvae upgrade raises and the hatching workers' size follows.
 */
export class ColonyProjects implements Hashable {
  readonly #levels = new Uint8Array(UPGRADE_IDS.length);
  readonly #progress = new Float64Array(UPGRADE_IDS.length);
  #building = -1;
  #richness: number;
  #skills: AntSkills;
  /** How much of the queen's extra ration she got in the last step, 0 … 1 (not saved). */
  queenFed = 0;

  constructor(saved: SavedProjects = NO_PROJECTS) {
    UPGRADE_IDS.forEach((id, k) => {
      const level = saved.levels[id];
      if (!(Number.isInteger(level) && level >= 0 && level <= MAX_LEVEL)) {
        throw new RangeError(`Bad level of ${id}: ${level}`);
      }
      const value = saved.progress[id];
      if (!(value >= 0 && value < 1)) throw new RangeError(`Bad progress of ${id}: ${value}`);
      this.#levels[k] = level;
      this.#progress[k] = value;
    });
    if (!(saved.richness >= 0 && saved.richness <= 1)) {
      throw new RangeError(`Bad larva richness: ${saved.richness}`);
    }
    this.#richness = saved.richness;
    this.#skills = antSkills((id) => this.level(id));
    if (saved.building !== null) this.start(saved.building);
  }

  /** The upgrade being made, or null. */
  get building(): UpgradeId | null {
    return UPGRADE_IDS[this.#building] ?? null;
  }

  get richness(): number {
    return this.#richness;
  }

  /** What the ants are good at by the levels made (M5-04b); a new object when one is made. */
  get skills(): AntSkills {
    return this.#skills;
  }

  /** The levels made of `id`. */
  level(id: UpgradeId): number {
    return this.#levels[INDEX[id]] ?? 0;
  }

  /** Whether `id` has its first level. */
  done(id: UpgradeId): boolean {
    return this.level(id) >= 1;
  }

  /** How far the next level of `id` is, 0 … 1. */
  progressOf(id: UpgradeId): number {
    return this.#progress[INDEX[id]] ?? 0;
  }

  /** How much of `id`'s first level stands, 0 … 1: what is built of soil shows as much. */
  builtOf(id: UpgradeId): number {
    return this.done(id) ? 1 : this.progressOf(id);
  }

  /** Begins the next level of `id`; nothing else may be under way. */
  start(id: UpgradeId): void {
    const k = INDEX[id];
    if (this.#building >= 0 && this.#building !== k) {
      throw new RangeError(`${this.building} is being made already`);
    }
    if ((this.#levels[k] ?? 0) >= MAX_LEVEL) throw new RangeError(`${id} has every level`);
    this.#building = k;
  }

  /** The level being made moves on by `amount`; returns true when that finished it. */
  advance(amount: number): boolean {
    const k = this.#building;
    if (k < 0 || !(amount > 0)) return false;
    const next = (this.#progress[k] ?? 0) + amount;
    if (next < 1) {
      this.#progress[k] = next;
      return false;
    }
    this.#progress[k] = 0;
    this.#levels[k] = (this.#levels[k] ?? 0) + 1;
    this.#building = -1;
    this.#skills = antSkills((id) => this.level(id));
    return true;
  }

  /** The larvae's feeding moves toward `target` (0 … 1) by `blend` of the way (0 … 1). */
  feed(target: number, blend: number): void {
    this.#richness += (target - this.#richness) * blend;
  }

  data(): SavedProjects {
    const levels = eachUpgrade(0);
    const progress = eachUpgrade(0);
    UPGRADE_IDS.forEach((id, k) => {
      levels[id] = this.#levels[k] ?? 0;
      progress[id] = this.#progress[k] ?? 0;
    });
    return { building: this.building, levels, progress, richness: this.#richness };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#building + 1).float64(this.#richness);
    for (let k = 0; k < this.#progress.length; k++) {
      hasher.uint32(this.#levels[k] ?? 0).float64(this.#progress[k] ?? 0);
    }
  }
}
