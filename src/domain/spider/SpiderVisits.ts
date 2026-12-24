import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import { SeededRng } from '../core/SeededRng';
import { MS_PER_MINUTE } from '../core/units';
import type { PreyVisit } from '../prey/Prey';
import { PREY_IDS_PER_SLOT, type PreyVisits } from '../prey/PreyVisits';
import type { SpiderBalance } from './SpiderBalance';

const DAY_SALT = hashString('spider-day');
const APPETITE_SALT = hashString('spider-appetite');
const PREY_SALT = hashString('spider-prey');

/** The spider takes the last id of the slot it comes in: no other insect of the garden has it. */
const SPIDER_PLACE = PREY_IDS_PER_SLOT - 1;

/**
 * When the spider comes, and how hungry (MS-11, ADR-0067): every day and every visit draws from
 * a stream of its own, so the same spider comes whether the player is there or not.
 */
export class SpiderVisits {
  readonly #seed: number;
  readonly #visits: PreyVisits;
  readonly #balance: Pick<SpiderBalance, 'arriveMin' | 'appetite'>;

  constructor(
    seed: number,
    visits: PreyVisits,
    balance: Pick<SpiderBalance, 'arriveMin' | 'appetite'>,
  ) {
    this.#seed = seed >>> 0;
    this.#visits = visits;
    this.#balance = balance;
  }

  /** The minute of garden day `day` it comes at. */
  minuteOf(day: number): number {
    const [first, last] = this.#balance.arriveMin;
    return first + Math.floor(this.#draw(DAY_SALT, day) * (last - first));
  }

  /** The visit that begins at garden time `at`. */
  from(at: number): PreyVisit {
    const arrivesAt = Math.floor(at / MS_PER_MINUTE) * MS_PER_MINUTE;
    const id = this.#visits.slotOf(arrivesAt) * PREY_IDS_PER_SLOT + SPIDER_PLACE;
    return this.#visits.call(id, 'spider', arrivesAt, []);
  }

  /** How many ants the spider of visit `id` wants, before the mode's toll. */
  appetite(id: number): number {
    const [least, most] = this.#balance.appetite;
    return least + Math.floor(this.#draw(APPETITE_SALT, id) * (most - least + 1));
  }

  /** Which of `count` ants it takes as its `n`th while nobody watches. */
  victim(id: number, n: number, count: number): number {
    return Math.floor(this.#draw(PREY_SALT, id * 8 + n) * count);
  }

  #draw(salt: number, n: number): number {
    const seed = fnvWord(fnvWord(FNV_START ^ salt, this.#seed), n >>> 0);
    return new SeededRng(mix32(seed)).float();
  }
}
