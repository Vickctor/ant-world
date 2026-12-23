/** Seconds her antennae take to reach out, and to come back. */
const REACH_S = 0.12;

/** How long a bite and a tap take (s); `meetsS`: when in the bite the jaws meet. */
export interface GestureTimes {
  readonly bite: { readonly lastsS: number; readonly meetsS: number };
  readonly tapS: number;
}

/**
 * What the player does with her antennae and jaws, in time (M9-08): the picture from her eye and
 * the one from behind show the same.
 */
export class EyeGesture {
  /** Her antennae are out to feel. */
  feeling = false;
  #out = 0;
  #tapS = 0;
  /** Seconds since the jaws set out; over their time when still. */
  #biteS = Number.POSITIVE_INFINITY;
  readonly #times: GestureTimes;

  constructor(times: GestureTimes) {
    this.#times = times;
  }

  bite(): void {
    this.#biteS = 0;
  }

  get biting(): boolean {
    return this.#biteS < this.#times.bite.lastsS;
  }

  /** Returns true in the moment her jaws meet. */
  advance(dt: number): boolean {
    const goal = this.feeling ? 1 : 0;
    this.#out += (goal - this.#out) * (1 - Math.exp(-dt / REACH_S));
    this.#tapS = this.feeling || this.#out > 0.02 ? this.#tapS + dt : 0;
    const { meetsS } = this.#times.bite;
    const before = this.#biteS;
    this.#biteS += dt;
    return before < meetsS && this.#biteS >= meetsS;
  }

  /** How far her antennae reach out, 0 … 1. */
  get reach(): number {
    return this.#out;
  }

  /** How far down the antenna of `side` taps now, 0 … 1; they take turns. */
  tap(side: 1 | -1): number {
    const turn = (this.#tapS / this.#times.tapS) * Math.PI + (side > 0 ? 0 : Math.PI / 2);
    return this.#out * Math.sin(turn) ** 2;
  }

  /** How far her jaws are open, 0 … 1: wide, then shut at once, then a little apart again. */
  get jaws(): number {
    if (!this.biting) return 0;
    const { lastsS, meetsS } = this.#times.bite;
    if (this.#biteS < meetsS) return Math.sin((this.#biteS / meetsS) ** 0.7 * Math.PI) ** 0.6;
    return 0.18 * Math.sin(((this.#biteS - meetsS) / (lastsS - meetsS)) * Math.PI);
  }

  /** How far her head lunges, 0 … 1. */
  get lunge(): number {
    return this.biting ? Math.sin((this.#biteS / this.#times.bite.lastsS) * Math.PI) : 0;
  }
}
