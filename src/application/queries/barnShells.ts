import type { Colony } from '@domain/colony/Colony';
import type { AphidColonies } from '@domain/world/AphidColony';
import { BARN_PLANT, barnShare } from '@domain/world/aphidBarn';
import type { BarnInfo } from '../gardenInfo';

/**
 * The aphid barns' shells of soil (M3-02b; one per colony since M10-05): the one the ants are
 * building, or all the standing ones at once. The same lumps while the colonies are the same.
 */
export class BarnShells {
  readonly #lumps: readonly Float32Array[];
  #standing = new Float32Array(0);
  #plants = '';

  /** `lumps`: each plant's shell, by its index in the blueprint. */
  constructor(lumps: readonly Float32Array[]) {
    this.#lumps = lumps;
  }

  info(colony: Colony | null, aphids: AphidColonies | null): BarnInfo | null {
    const projects = colony?.projects ?? null;
    const share = barnShare(projects, BARN_PLANT);
    if (share <= 0) return null;
    const first = this.#lumps[BARN_PLANT] ?? this.#standing;
    if (!projects?.done('aphidBarn')) return { share, lumps: first };
    return { share: 1, lumps: this.#round(aphids) };
  }

  /** The lumps of every colony's shell, one after the other. */
  #round(aphids: AphidColonies | null): Float32Array {
    const plants = aphids?.colonies.map((herd) => herd.plant) ?? [BARN_PLANT];
    const key = plants.join();
    if (key !== this.#plants) {
      this.#plants = key;
      const shells = plants.map((plant) => this.#lumps[plant] ?? new Float32Array(0));
      const all = new Float32Array(shells.reduce((sum, shell) => sum + shell.length, 0));
      let at = 0;
      for (const shell of shells) {
        all.set(shell, at);
        at += shell.length;
      }
      this.#standing = all;
    }
    return this.#standing;
  }
}
