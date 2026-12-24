import type { SimulationPort } from '../SimulationPort';

/** A piece of news on screen: told for a while (real ms), then forgotten by itself. */
export class Told<T> {
  readonly #port: SimulationPort;
  readonly #forMs: number;
  #news: T | null = null;
  #at = 0;

  constructor(port: SimulationPort, forMs: number) {
    this.#port = port;
    this.#forMs = forMs;
  }

  /** What is told now, or null. */
  get current(): T | null {
    if (this.#news !== null && this.#now() - this.#at >= this.#forMs) this.#news = null;
    return this.#news;
  }

  tell(news: T): void {
    this.#news = news;
    this.#at = this.#now();
  }

  clear(): void {
    this.#news = null;
  }

  #now(): number {
    return this.#port.query({ type: 'Time' }).wallMs;
  }
}
