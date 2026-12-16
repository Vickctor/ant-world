import type { Hashable, StateHasher } from '../core/StateHasher';

/** The sight's numbers (content/balance/sight.ts). */
export interface SightBalance {
  readonly cellMm: number;
  readonly viewMm: number;
  readonly clearMs: number;
  readonly fadeMs: number;
  readonly startMm: number;
  readonly prey: { readonly seeMm: number; readonly keepMs: number };
}

export interface SeenPrey {
  readonly id: number;
  /** When an ant saw it last (garden ms). */
  readonly at: number;
}

/** What the colony has seen, as the save holds it (schema 36). */
export interface SavedSight {
  /** Whether the new colony has looked round its entrance yet. */
  readonly begun: boolean;
  /** By square, row by row: when an ant walked there last (garden ms; 0: never). */
  readonly walked: readonly number[];
  /** The food seen, in rising order of id. */
  readonly food: readonly number[];
  readonly prey: readonly SeenPrey[];
}

/** Whether the player sees insect `prey` (MS-04); the spider always, its warning names it. */
export function isShown(
  sight: GardenSight | null,
  prey: { readonly id: number; readonly kind: string },
  now: number,
): boolean {
  return sight === null || prey.kind === 'spider' || sight.seesPrey(prey.id, now);
}

/**
 * What the colony's ants have seen of the garden (MS-04, ADR-0069): the ground they walked
 * lately, the food a scout came upon and the insects an ant met. The player sees only these.
 * The colony's own knowledge is its job board: it sets out once the news is home.
 */
export class GardenSight implements Hashable {
  readonly balance: SightBalance;
  readonly side: number;
  readonly #halfMm: number;
  readonly #walked: Float64Array;
  readonly #food = new Set<number>();
  readonly #prey = new Map<number, number>();
  #begun: boolean;
  #foodVersion = 0;

  constructor(halfMm: number, balance: SightBalance, saved: SavedSight | null = null) {
    this.balance = balance;
    this.#halfMm = halfMm;
    this.side = Math.ceil((2 * halfMm) / balance.cellMm);
    this.#walked = new Float64Array(this.side * this.side);
    this.#begun = saved?.begun ?? false;
    // A garden of another size (a later step's) is looked over anew.
    if (saved?.walked.length === this.#walked.length) this.#walked.set(saved.walked);
    for (const id of saved?.food ?? []) this.#food.add(id);
    for (const { id, at } of saved?.prey ?? []) this.#prey.set(id, at);
  }

  get begun(): boolean {
    return this.#begun;
  }

  /** Grows when the food seen changes; not game state. */
  get foodVersion(): number {
    return this.#foodVersion;
  }

  /** A new colony knows the ground round its entrance at (x, z). */
  begin(x: number, z: number, now: number): void {
    this.#begun = true;
    this.#walk(x, z, this.balance.startMm, now);
  }

  /** The whole ground is as if just walked: an older game's garden, or the debug panel. */
  walkAll(now: number): void {
    this.#begun = true;
    this.#walked.fill(now);
  }

  /** An ant is at (x, z). */
  walk(x: number, z: number, now: number): void {
    this.#walk(x, z, this.balance.viewMm, now);
  }

  #walk(x: number, z: number, radiusMm: number, now: number): void {
    const { cellMm } = this.balance;
    const first = (at: number) => Math.max(0, Math.floor((at - radiusMm + this.#halfMm) / cellMm));
    const last = (at: number) =>
      Math.min(this.side - 1, Math.floor((at + radiusMm + this.#halfMm) / cellMm));
    for (let row = first(z); row <= last(z); row++) {
      for (let col = first(x); col <= last(x); col++) {
        const away = Math.hypot(this.middle(col) - x, this.middle(row) - z);
        if (away <= radiusMm) this.#walked[row * this.side + col] = now;
      }
    }
  }

  /** The middle of column or row `k` (mm). */
  middle(k: number): number {
    return (k + 0.5) * this.balance.cellMm - this.#halfMm;
  }

  /**
   * While the colony is away its ants pass square `k` every `meanMs` or so: in `dtMs` its age
   * nears that mean, `age = mean + (age − mean) × e^(−dt ÷ mean)`, the same in one long step
   * as in many short ones.
   */
  passAway(k: number, meanMs: number, dtMs: number, now: number): void {
    const before = Math.min(now - dtMs - (this.#walked[k] ?? 0), this.balance.fadeMs);
    const age = meanMs + (Math.max(0, before) - meanMs) * Math.exp(-dtMs / meanMs);
    this.#walked[k] = Math.max(this.#walked[k] ?? 0, now - age);
  }

  /** How clear square `k` is: 1 walked lately … 0 not for long. */
  clearness(k: number, now: number): number {
    const { clearMs, fadeMs } = this.balance;
    const age = now - (this.#walked[k] ?? 0);
    return Math.min(1, Math.max(0, (fadeMs - age) / (fadeMs - clearMs)));
  }

  seesFood(id: number): boolean {
    return this.#food.has(id);
  }

  /** A scout came upon piece `id`. */
  seeFood(id: number): void {
    if (this.#food.has(id)) return;
    this.#food.add(id);
    this.#foodVersion++;
  }

  seesPrey(id: number, now: number): boolean {
    const at = this.#prey.get(id);
    return at !== undefined && now - at <= this.balance.prey.keepMs;
  }

  /** An ant met insect `id`. */
  seePrey(id: number, now: number): void {
    this.#prey.set(id, now);
  }

  /** Lets go of what is no longer in the garden. */
  forget(foodHere: (id: number) => boolean, preyHere: (id: number) => boolean): void {
    for (const id of this.#food) if (!foodHere(id)) this.#food.delete(id);
    for (const id of this.#prey.keys()) if (!preyHere(id)) this.#prey.delete(id);
  }

  data(): SavedSight {
    return {
      begun: this.#begun,
      walked: Array.from(this.#walked),
      food: this.#foodIds(),
      prey: this.#preySeen(),
    };
  }

  /**
   * When the ants walked and saw things is left out, as the clock's wall time is: no rule reads
   * it, only the view, and a frame's length more or less after a load would show in it.
   */
  hashInto(hasher: StateHasher): void {
    hasher.bool(this.#begun).uint32(this.#food.size);
    for (const id of this.#foodIds()) hasher.float64(id);
    hasher.uint32(this.#prey.size);
    for (const { id } of this.#preySeen()) hasher.float64(id);
  }

  /** In order of id: a loaded game met them in another order. */
  #foodIds(): number[] {
    return [...this.#food].sort((a, b) => a - b);
  }

  #preySeen(): SeenPrey[] {
    return [...this.#prey].map(([id, at]) => ({ id, at })).sort((a, b) => a.id - b.id);
  }
}
