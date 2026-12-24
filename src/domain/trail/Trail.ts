import type { Hashable, StateHasher } from '../core/StateHasher';
import { Roof } from './Roof';

/** A trail's numbers (content/balance/directives.ts). */
export interface TrailBalance {
  /** What one ant that walks the plan to its end lays down, as a share of what is missing. */
  readonly laidShare: number;
  /** What one loaded ant adds over its whole length, as a share of what is missing. */
  readonly passShare: number;
  /** How much faster the ants walk on the strongest trail (0.25: a quarter). */
  readonly speedGain: number;
  /** How many times more the jobs at the end of the strongest trail are wanted, less one. */
  readonly pull: number;
  /** A job this near its end is the trail's (mm). */
  readonly endReachMm: number;
  /** The trail reaches this far from its line (mm). */
  readonly halfWidthMm: number;
  /** A trail at most this much longer than the straight way is taken (times). */
  readonly detour: number;
  /** The roof of soil over it (M8-02): pellets per mm, and how strong a covered trail stays. */
  readonly roof: { readonly pelletsPerMm: number; readonly keptAt: number };
}

/** A trail as saved and sent to the views. */
export interface TrailData {
  readonly slot: number;
  /** Its line from the nest entrance to its end: x, z, x, z … (mm). */
  readonly points: readonly number[];
  /** How strong it smells, 0 … 1; 0 while it is only drawn. */
  readonly strength: number;
  /** How far the ants have laid it (mm). */
  readonly laidMm: number;
  /** The ants laying it. */
  readonly layers: readonly number[];
  /** The pellets of its roof (M8-02); null while the player asked for none. */
  readonly roof: number | null;
}

/**
 * One of the player's pheromone trails (MS-06, ADR-0070). Drawn, it is a plan; the free ants
 * that walk it to its end lay it. From then on every ant that carries food home along it adds
 * to it, and it fades by itself. Strength adds up and fades by exponentials, so one long step
 * leaves what many short ones do.
 */
export class Trail implements Hashable {
  readonly slot: number;
  readonly points: readonly number[];
  /** How far along the line each point is (mm). */
  readonly reached: readonly number[];
  readonly #balance: TrailBalance;
  #strength: number;
  #laidMm: number;
  readonly #layers: number[];
  #roof: Roof | null;

  constructor(data: TrailData, balance: TrailBalance) {
    if (data.points.length < 4) throw new RangeError(`Trail ${data.slot} has no length`);
    this.slot = data.slot;
    this.points = data.points;
    this.reached = reachedOf(data.points);
    this.#balance = balance;
    this.#strength = data.strength;
    this.#laidMm = data.laidMm;
    this.#layers = [...data.layers];
    this.#roof = data.roof === null ? null : this.#roofOf(data.roof);
  }

  get strength(): number {
    return this.#strength;
  }

  /** Whether it smells: an ant has laid it to its end. Before that it is a plan. */
  get laid(): boolean {
    return this.#strength > 0;
  }

  get laidMm(): number {
    return this.#laidMm;
  }

  get layers(): readonly number[] {
    return this.#layers;
  }

  /** The roof built over it (M8-02); null while the player asked for none. */
  get roof(): Roof | null {
    return this.#roof;
  }

  /** Whether its roof stands from end to end: dry in rain, and no spider gets in. */
  get covered(): boolean {
    return this.#roof?.done ?? false;
  }

  /** The player wants a roof over it. */
  cover(): void {
    this.#roof ??= this.#roofOf(0);
  }

  #roofOf(pellets: number): Roof {
    return new Roof(this, this.#balance.roof.pelletsPerMm, pellets);
  }

  get pointCount(): number {
    return this.points.length / 2;
  }

  get lengthMm(): number {
    return this.reached.at(-1) ?? 0;
  }

  get endX(): number {
    return this.points[this.points.length - 2] ?? 0;
  }

  get endZ(): number {
    return this.points[this.points.length - 1] ?? 0;
  }

  /**
   * How many times faster the ants walk on it; `knowledge`: what knowing the way adds to the
   * speed gain (M5-04, route knowledge).
   */
  boost(knowledge: number): number {
    return 1 + (this.#balance.speedGain + knowledge) * this.#strength;
  }

  /** How many times more the jobs at its end are wanted; `calling`: the scent's own skill (M5-04b). */
  pull(calling = 1): number {
    return 1 + this.#balance.pull * calling * this.#strength;
  }

  send(ants: readonly number[]): void {
    this.#layers.push(...ants);
  }

  drop(ant: number): void {
    const at = this.#layers.indexOf(ant);
    if (at >= 0) this.#layers.splice(at, 1);
  }

  /** The ants laying it have come `mm` along it. */
  layTo(mm: number): void {
    this.#laidMm = Math.min(this.lengthMm, Math.max(this.#laidMm, mm));
  }

  /** Ant `ant` has walked it to its end. */
  finish(ant: number): void {
    this.drop(ant);
    this.lay();
  }

  /** One ant's scent over its whole length. */
  lay(): void {
    this.#laidMm = this.lengthMm;
    this.#strength += (1 - this.#strength) * this.#balance.laidShare;
  }

  /** Ants carried food home along `mm` of it in all. */
  tread(mm: number): void {
    if (!this.laid || !(mm > 0)) return;
    this.#strength = 1 - (1 - this.#strength) * this.#kept(mm / this.lengthMm);
  }

  /**
   * It fades for `ms`, its mean lifetime being `lifeMs`, under its roof `dryLifeMs`. One with a
   * roof, or getting one, never fades away: its smell keeps under it (M8-02).
   */
  fade(ms: number, lifeMs: number, dryLifeMs = lifeMs): void {
    const roofed = this.#roof?.share ?? 0;
    this.#strength *= Math.exp(-ms * ((1 - roofed) / lifeMs + roofed / dryLifeMs));
  }

  /** Its strength is `least` at the least, and under a whole roof what the roof keeps. */
  keepUnderRoof(least: number): void {
    if (!this.#roof) return;
    const kept = least + (this.#balance.roof.keptAt - least) * this.#roof.share;
    this.#strength = Math.max(this.#strength, kept);
  }

  /** Whether (x, z) lies within `reachMm` of its line. */
  passes(x: number, z: number, reachMm: number): boolean {
    const { points } = this;
    for (let k = 2; k < points.length; k += 2) {
      const ax = points[k - 2] ?? 0;
      const az = points[k - 1] ?? 0;
      const dx = (points[k] ?? 0) - ax;
      const dz = (points[k + 1] ?? 0) - az;
      const along = ((x - ax) * dx + (z - az) * dz) / Math.max(1e-6, dx * dx + dz * dz);
      const t = Math.max(0, Math.min(1, along));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) <= reachMm) return true;
    }
    return false;
  }

  /** The share of what is missing that `passes` loaded passings leave missing. */
  #kept(passes: number): number {
    return (1 - this.#balance.passShare) ** passes;
  }

  data(): TrailData {
    return {
      slot: this.slot,
      points: [...this.points],
      strength: this.#strength,
      laidMm: this.#laidMm,
      layers: [...this.#layers],
      roof: this.#roof?.pellets ?? null,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.slot).uint32(this.points.length);
    for (const at of this.points) hasher.float64(at);
    hasher.float64(this.#strength).float64(this.#laidMm).uint32(this.#layers.length);
    for (const ant of this.#layers) hasher.uint32(ant);
    // Only where there is one: a game without roofs hashes as ever.
    if (this.#roof) hasher.uint32(0x700f).float64(this.#roof.pellets);
  }
}

function reachedOf(points: readonly number[]): number[] {
  const reached = [0];
  for (let k = 2; k < points.length; k += 2) {
    const dx = (points[k] ?? 0) - (points[k - 2] ?? 0);
    const dz = (points[k + 1] ?? 0) - (points[k - 1] ?? 0);
    reached.push((reached.at(-1) ?? 0) + Math.hypot(dx, dz));
  }
  return reached;
}
