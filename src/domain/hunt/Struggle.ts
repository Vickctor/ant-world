import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import { SeededRng } from '../core/SeededRng';
import type { Prey } from '../prey/Prey';
import type { HuntBalance } from './HuntBalance';

export const STRUGGLE_ON = 0;
export const STRUGGLE_KILLED = 1;
export const STRUGGLE_FREE = 2;
export const STRUGGLE_HURT = 3;
/** What a stretch of the fight ended with: nothing yet, its death, its escape, an ant hurt. */
export type StruggleEvent = 0 | 1 | 2 | 3;

/**
 * How many times as fast the ants wear the insect down (`kill`), are hurt (`loss`), and lose
 * their hold of it (`slip`, M5-04b).
 */
export interface FightOdds {
  kill: number;
  loss: number;
  slip: number;
}

const EVEN: FightOdds = { kill: 1, loss: 1, slip: 1 };

const HURT_SALT = hashString('hunt-hurt');
const FREE_SALT = hashString('hunt-free');

/**
 * The fight between an insect and the ants holding it (MS-09, ADR-0066). With `grip` ants on it
 * three things run at constant rates: its strength goes, the next ant is hurt, and it tears
 * itself free. The last two are chance (Poisson processes): each waits for a threshold drawn from
 * a stream of its own, so the outcome does not depend on the step's size, and a saved fight goes
 * on as the unbroken one.
 */
export class Struggle {
  readonly #seed: number;
  readonly #balance: HuntBalance;
  readonly #toll: number;
  /** How much of the last `advance` was used up (ms). */
  usedMs = 0;

  /** `toll`: how dear the mode makes the fights, against the balance's `danger`. */
  constructor(seed: number, balance: HuntBalance, toll = 1) {
    this.#seed = seed >>> 0;
    this.#balance = balance;
    this.#toll = toll;
  }

  /**
   * Fights on for at most `dtMs` with `grip` ants (in usual-sized ones), up to the first event.
   * The ants around it (`prey.ringed`) are in its way: it does not slip off while they close in.
   * `odds`: the colony's upgrades (M5-04): the leg hold wears it down faster, the formic acid
   * hurts fewer ants.
   */
  advance(prey: Prey, grip: number, dtMs: number, odds: FightOdds = EVEN): StruggleEvent {
    const { need, killMs, danger, slip, nerve = 0, ...own } = this.#balance.kinds[prey.kind];
    const { mostDanger } = this.#balance;
    const holdAt = own.holdAt ?? this.#balance.holdAt;
    const strength = grip / need;
    const wearing = (strength * odds.kill) / killMs;
    const hurting =
      (odds.loss * this.#toll * danger * Math.min(mostDanger, 1 / (strength * strength))) / killMs;
    const ring = Math.max(strength, prey.ringed / need);
    const slack = ring < nerve ? 0 : Math.max(0, holdAt - ring);
    const freeing = (odds.slip * slip * slack * slack) / killMs;
    const toKill = prey.vigour / wearing;
    const toHurt = (this.#threshold(prey, HURT_SALT, prey.hurts) - prey.harm) / hurting;
    const toFree =
      freeing > 0
        ? (this.#threshold(prey, FREE_SALT, prey.escapes) - prey.strain) / freeing
        : Number.POSITIVE_INFINITY;
    const used = Math.max(0, Math.min(dtMs, toKill, toHurt, toFree));
    this.usedMs = used;
    prey.vigour = Math.max(0, prey.vigour - wearing * used);
    prey.harm += hurting * used;
    prey.strain += freeing * used;
    if (used === toKill) return STRUGGLE_KILLED;
    if (used === toFree) {
      prey.strain = 0;
      prey.escapes++;
      return STRUGGLE_FREE;
    }
    if (used !== toHurt) return STRUGGLE_ON;
    prey.harm = 0;
    prey.hurts++;
    return STRUGGLE_HURT;
  }

  /** Nobody holds it: it gets its strength back. */
  recover(prey: Prey, dtMs: number): void {
    prey.vigour = Math.min(1, prey.vigour + dtMs / this.#balance.recoverMs);
  }

  /** Which of `count` ants is hurt, the `n`th time. */
  victim(prey: Prey, count: number): number {
    return Math.min(count - 1, Math.floor(this.#draw(prey, HURT_SALT, -1 - prey.hurts) * count));
  }

  /** The wait, in mean waits, for the insect's `n`th event of a kind (exponential). */
  #threshold(prey: Prey, salt: number, n: number): number {
    return -Math.log(1 - this.#draw(prey, salt, n));
  }

  #draw(prey: Prey, salt: number, n: number): number {
    const seed = fnvWord(fnvWord(FNV_START ^ salt, this.#seed), prey.id);
    return new SeededRng(mix32(fnvWord(seed, n >>> 0))).float();
  }
}
