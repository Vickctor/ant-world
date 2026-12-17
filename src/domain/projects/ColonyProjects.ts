import type { Hashable, StateHasher } from '../core/StateHasher';
import { UPGRADE_IDS, type UpgradeId } from './Upgrade';

/** The colony's upgrades as plain data, for the save (schema 23, M2-08). */
export interface SavedProjects {
  /** The upgrade being made, or null. */
  readonly building: UpgradeId | null;
  /** How far each upgrade is, 0 … 1; 1 is done. */
  readonly progress: Readonly<Record<UpgradeId, number>>;
  /**
   * How richly the larvae have lately been fed, 0 … 1: the bigger workers of the well-fed
   * larvae hatch with it (M2-08).
   */
  readonly richness: number;
}

export const NO_PROJECTS: SavedProjects = {
  building: null,
  progress: {
    larvaFeast: 0,
    queenCare: 0,
    strongRecruit: 0,
    aphidColony: 0,
    aphidBarn: 0,
    sunChamber: 0,
    autoSeal: 0,
  },
  richness: 0,
};

/**
 * The colony's upgrades (M2-08, ADR-0049): one at a time is made, from the surplus and the
 * workers' time (`ProjectWork`) or of soil by the ants' trips (M3-02b); a done one stays done. Also how well the larvae have been fed
 * lately, which the well-fed larvae upgrade raises and the hatching workers' size follows.
 */
export class ColonyProjects implements Hashable {
  readonly #progress = new Float64Array(UPGRADE_IDS.length);
  #building = -1;
  #richness: number;
  /** How much of the queen's extra ration she got in the last step, 0 … 1 (not saved). */
  queenFed = 0;

  constructor(saved: SavedProjects = NO_PROJECTS) {
    UPGRADE_IDS.forEach((id, k) => {
      const value = saved.progress[id];
      if (!(value >= 0 && value <= 1)) throw new RangeError(`Bad progress of ${id}: ${value}`);
      this.#progress[k] = value;
    });
    if (!(saved.richness >= 0 && saved.richness <= 1)) {
      throw new RangeError(`Bad larva richness: ${saved.richness}`);
    }
    this.#richness = saved.richness;
    if (saved.building !== null) this.start(saved.building);
  }

  /** The upgrade being made, or null. */
  get building(): UpgradeId | null {
    return UPGRADE_IDS[this.#building] ?? null;
  }

  get richness(): number {
    return this.#richness;
  }

  progressOf(id: UpgradeId): number {
    return this.#progress[UPGRADE_IDS.indexOf(id)] ?? 0;
  }

  done(id: UpgradeId): boolean {
    return this.progressOf(id) >= 1;
  }

  /** Begins upgrade `id`; nothing else may be under way, and it must not be done. */
  start(id: UpgradeId): void {
    const k = UPGRADE_IDS.indexOf(id);
    if (this.#building >= 0 && this.#building !== k) {
      throw new RangeError(`${this.building} is being made already`);
    }
    if ((this.#progress[k] ?? 0) >= 1) throw new RangeError(`${id} is done already`);
    this.#building = k;
  }

  /** The upgrade being made moves on by `amount`; returns true when that finished it. */
  advance(amount: number): boolean {
    const k = this.#building;
    if (k < 0 || !(amount > 0)) return false;
    const next = Math.min(1, (this.#progress[k] ?? 0) + amount);
    this.#progress[k] = next;
    if (next < 1) return false;
    this.#building = -1;
    return true;
  }

  /** The larvae's feeding moves toward `target` (0 … 1) by `blend` of the way (0 … 1). */
  feed(target: number, blend: number): void {
    this.#richness += (target - this.#richness) * blend;
  }

  data(): SavedProjects {
    return {
      building: this.building,
      progress: {
        larvaFeast: this.progressOf('larvaFeast'),
        queenCare: this.progressOf('queenCare'),
        strongRecruit: this.progressOf('strongRecruit'),
        aphidColony: this.progressOf('aphidColony'),
        aphidBarn: this.progressOf('aphidBarn'),
        sunChamber: this.progressOf('sunChamber'),
        autoSeal: this.progressOf('autoSeal'),
      },
      richness: this.#richness,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#building + 1).float64(this.#richness);
    for (let k = 0; k < this.#progress.length; k++) hasher.float64(this.#progress[k] ?? 0);
  }
}
