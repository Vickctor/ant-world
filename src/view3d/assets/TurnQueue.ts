/** Between two pieces of work (ms): long enough for a frame to be drawn. */
const BREATH_MS = 20;

/** Runs heavy pieces of work one after the other, with room for a frame between them. */
export class TurnQueue {
  #last: Promise<void> = Promise.resolve();
  #waiting = 0;

  /** Runs `work` when its turn comes; at once when nothing else is waiting. */
  run<T>(work: () => T): Promise<T> {
    const result = this.#last.then(work);
    this.#waiting++;
    this.#last = result.then(this.#breathe, this.#breathe);
    return result;
  }

  readonly #breathe = (): Promise<void> | void => {
    this.#waiting--;
    if (this.#waiting > 0) return new Promise((resolve) => setTimeout(resolve, BREATH_MS));
  };
}
