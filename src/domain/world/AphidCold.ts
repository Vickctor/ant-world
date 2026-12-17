import { MS_PER_DAY } from '../core/units';
import type { AphidLot, AphidWinter } from './AphidColony';

/**
 * The aphids and the cold (M4-02b, ADR-0081), one garden hour at a time by its air: they grow
 * and feed less in the cold; from the summer to the end of winter a cold hour kills some of
 * them, each leaving its winter eggs; in the spring the first warm hour hatches the eggs. The
 * year's two halves keep a mild autumn day from hatching the eggs just laid, and a cold spring
 * night from laying more.
 */
export class AphidCold {
  readonly #winter: AphidWinter;
  readonly #layPerMs: number;

  constructor(winter: AphidWinter) {
    if (!(winter.growthFullC > winter.growthFromC)) throw new RangeError('Bad aphid growth range');
    this.#winter = winter;
    this.#layPerMs = winter.layPerDay / MS_PER_DAY;
  }

  /** Sets `lot`'s growth and egg-laying for an hour of `airC` on `yearDay`. */
  fill(lot: AphidLot, airC: number, yearDay: number): void {
    const w = this.#winter;
    lot.growth = Math.max(0, Math.min(1, (airC - w.growthFromC) / (w.growthFullC - w.growthFromC)));
    const laying = this.#shortening(yearDay) && airC < w.layBelowC;
    lot.layPerMs = laying ? this.#layPerMs : 0;
    lot.eggsPerAphid = w.eggsPerAphid;
    lot.lossPerMs += lot.layPerMs;
  }

  /** Whether eggs hatch in an hour of `airC` on `yearDay`. */
  hatches(airC: number, yearDay: number): boolean {
    return !this.#shortening(yearDay) && airC > this.#winter.hatchAboveC;
  }

  /** Below how many aphids only their eggs are left. */
  get lastBelow(): number {
    return this.#winter.lastBelow;
  }

  get hatchShare(): number {
    return this.#winter.hatchShare;
  }

  get leastHatched(): number {
    return this.#winter.leastHatched;
  }

  /** The laying half of the year: from the summer to the end of winter, round the new year. */
  #shortening(yearDay: number): boolean {
    const { layFromDay: from, layUntilDay: until } = this.#winter;
    return from < until ? yearDay >= from && yearDay < until : yearDay >= from || yearDay < until;
  }
}
