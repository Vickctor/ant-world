import type { EventSink } from '../core/DomainEvent';
import type { BuildSite, SpotOut } from '../works/BuildSite';

/** The line a roof goes over: its points (x, z …) and how far along it each is (mm). */
export interface RoofLine {
  readonly slot: number;
  readonly points: readonly number[];
  readonly reached: readonly number[];
}

/**
 * The roof of soil over one of the player's trails (M8-02, ADR-0146): built from the entrance on,
 * pellet by pellet. Lasius niger builds such galleries of soil over its busy ways.
 */
export class Roof implements BuildSite {
  readonly #line: RoofLine;
  /** The pellets it takes in all. */
  readonly needed: number;
  #pellets: number;

  constructor(line: RoofLine, pelletsPerMm: number, pellets: number) {
    this.#line = line;
    this.needed = Math.max(1, Math.ceil((line.reached.at(-1) ?? 0) * pelletsPerMm));
    this.#pellets = Math.min(this.needed, pellets);
  }

  get key(): number {
    return this.#line.slot;
  }

  get pellets(): number {
    return this.#pellets;
  }

  get missing(): number {
    return this.needed - this.#pellets;
  }

  get done(): boolean {
    return this.#pellets >= this.needed;
  }

  /** How much of the trail it covers, 0 … 1. */
  get share(): number {
    return this.#pellets / this.needed;
  }

  spot(ahead: number, out: SpotOut): void {
    const { points, reached } = this.#line;
    const share = Math.min(1, (this.#pellets + ahead) / this.needed);
    const at = share * (reached.at(-1) ?? 0);
    let k = 1;
    while (k < reached.length - 1 && (reached[k] ?? 0) < at) k++;
    const from = reached[k - 1] ?? 0;
    const part = Math.min(1, (at - from) / Math.max(1e-6, (reached[k] ?? 0) - from));
    const p = 2 * k;
    const ax = points[p - 2] ?? 0;
    const az = points[p - 1] ?? 0;
    out.x = ax + ((points[p] ?? 0) - ax) * part;
    out.z = az + ((points[p + 1] ?? 0) - az) * part;
  }

  add(pellets: number, events: EventSink): void {
    if (this.done || !(pellets > 0)) return;
    this.#pellets = Math.min(this.needed, this.#pellets + pellets);
    if (this.done) events.emit({ type: 'TrailCovered', slot: this.key });
  }
}
