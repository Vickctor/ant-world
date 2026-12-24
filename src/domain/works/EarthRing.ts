import type { EventSink } from '../core/DomainEvent';
import type { BuildSite, SpotOut } from './BuildSite';

/** The golden angle: pellets put on one after another go all round evenly. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** A round wall of soil in the garden, built pellet by pellet (M8-03): the rampart, a depot. */
export class EarthRing implements BuildSite {
  readonly key: number;
  readonly x: number;
  readonly z: number;
  readonly #needed: number;
  readonly #ringMm: number;
  readonly #whole: (events: EventSink) => void;
  #pellets: number;

  constructor(
    at: { readonly key: number; readonly x: number; readonly z: number },
    rules: { readonly pellets: number; readonly ringMm: number },
    pellets: number,
    whole: (events: EventSink) => void,
  ) {
    this.key = at.key;
    this.x = at.x;
    this.z = at.z;
    this.#needed = rules.pellets;
    this.#ringMm = rules.ringMm;
    this.#pellets = Math.min(rules.pellets, pellets);
    this.#whole = whole;
  }

  get pellets(): number {
    return this.#pellets;
  }

  get missing(): number {
    return this.#needed - this.#pellets;
  }

  get done(): boolean {
    return this.#pellets >= this.#needed;
  }

  /** How much of it stands, 0 … 1. */
  get share(): number {
    return this.#pellets / this.#needed;
  }

  spot(ahead: number, out: SpotOut): void {
    const angle = (this.#pellets + ahead) * GOLDEN;
    out.x = this.x + Math.cos(angle) * this.#ringMm;
    out.z = this.z + Math.sin(angle) * this.#ringMm;
  }

  add(pellets: number, events: EventSink): void {
    if (this.done || !(pellets > 0)) return;
    this.#pellets = Math.min(this.#needed, this.#pellets + pellets);
    if (this.done) this.#whole(events);
  }
}
