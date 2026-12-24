import type { Hashable, StateHasher } from '../core/StateHasher';
import { MS_PER_DAY, MS_PER_HOUR } from '../core/units';

/** How aphids live on a garden plant (content/balance/aphids.ts, ADR-0025). */
export interface AphidBalance {
  /** Intrinsic growth rate per day: r of the logistic growth. */
  readonly growthPerDay: number;
  /** The most aphids one plant holds: K. */
  readonly capacity: number;
  /** Aphids on a plant when a garden begins. */
  readonly start: number;
  /** Fresh honeydew one aphid gives an hour, untended (mg). */
  readonly honeydewMgPerHour: number;
  /** Tended aphids give this many times as much. */
  readonly tendedFactor: number;
  /** The most honeydew waiting for the ants on a plant (mg); the rest drips off. */
  readonly poolMaxMg: number;
  /** Tending ants per aphid that tend a colony fully. */
  readonly antsPerAphid: number;
  /** They are brought up to whole slots of garden time (ms). */
  readonly slotMs: number;
  /** How many times the honeydew each plant's species gives (M10-05); 1 where left out. */
  readonly honeydewBySpecies?: readonly number[];
  /** The share of the aphids an hour of rain washes off (M3-02b). */
  readonly rainWashPerHour: number;
  /** How the cold turns them into eggs, and the spring hatches them (M4-02b). */
  readonly winter?: AphidWinter;
}

/** The aphids' winter (content/balance/aphids.ts `winter`, M4-02b). */
export interface AphidWinter {
  readonly growthFromC: number;
  readonly growthFullC: number;
  readonly layBelowC: number;
  readonly layPerDay: number;
  readonly eggsPerAphid: number;
  readonly layFromDay: number;
  readonly layUntilDay: number;
  readonly lastBelow: number;
  readonly hatchAboveC: number;
  readonly hatchShare: number;
  readonly leastHatched: number;
  /** The share that lives through the winter of the eggs kept in the nest (M10-01). */
  readonly nestHatchShare: number;
}

/** What the weather and the ants' barn do to a colony meanwhile (M3-02b, ADR-0057). */
export interface AphidLot {
  /** The rate aphids are washed off at, per ms: rain, a ladybird larva, the cold. */
  lossPerMs: number;
  /** How many times as much honeydew they give. */
  honeydewFactor: number;
  /** The share of their growth rate the warmth lets them (M4-02b); 1 when left out. */
  growth?: number;
  /**
   * The part of `lossPerMs` that dies in the autumn cold after laying eggs (M4-02b), and how
   * many eggs each of those leaves; 0 when left out.
   */
  layPerMs?: number;
  eggsPerAphid?: number;
}

const FAIR: AphidLot = { lossPerMs: 0, honeydewFactor: 1 };

/** An aphid colony as the save holds it (schema 6). */
export interface SavedAphids {
  /** The garden plant they live on (its index in the blueprint). */
  readonly plant: number;
  readonly count: number;
  /** Fresh honeydew waiting for the ants (mg). */
  readonly honeydewMg: number;
  /** Whether the colony's scouts have found them. */
  readonly known: boolean;
  /** The garden time they were last brought up to; null before the first look. */
  readonly worldMs: number | null;
  /** Eggs waiting for the spring on the plant (M4-02b, schema 46). */
  readonly eggs: number;
  /** Their eggs the ants keep in the nest over the winter (M10-01, schema 61). */
  readonly stored: number;
}

/**
 * The aphids on one garden plant (M1-07, ADR-0025): their number grows logistically towards
 * the plant's capacity, in the garden's time, and they give honeydew, twice as much while
 * the ants tend them. Both have closed forms (the number, and the aphid-hours under it), so
 * one long step and many short ones give the same colony: live play and time away agree.
 * Honeydew waits on the plant up to a limit; the ants milk it from there.
 */
export class AphidColony implements Hashable {
  readonly plant: number;
  #count: number;
  #honeydewMg: number;
  #known: boolean;
  #worldMs: number | null;
  #eggs: number;
  #stored: number;

  constructor(data: SavedAphids) {
    if (!Number.isInteger(data.plant) || data.plant < 0) {
      throw new RangeError(`Bad aphid plant ${data.plant}`);
    }
    // None but their eggs in winter (M4-02b).
    if (!(data.count >= 0) || !Number.isFinite(data.count)) {
      throw new RangeError(`Bad aphid count ${data.count}`);
    }
    if (!(data.eggs >= 0) || !Number.isFinite(data.eggs)) {
      throw new RangeError(`Bad aphid eggs ${data.eggs}`);
    }
    if (!(data.stored >= 0) || !Number.isFinite(data.stored)) {
      throw new RangeError(`Bad stored eggs ${data.stored}`);
    }
    if (!(data.honeydewMg >= 0) || !Number.isFinite(data.honeydewMg)) {
      throw new RangeError(`Bad honeydew ${data.honeydewMg}`);
    }
    this.plant = data.plant;
    this.#count = data.count;
    this.#honeydewMg = data.honeydewMg;
    this.#known = data.known;
    this.#worldMs = data.worldMs;
    this.#eggs = data.eggs;
    this.#stored = data.stored;
  }

  /** Eggs waiting for the spring (M4-02b). */
  get eggs(): number {
    return this.#eggs;
  }

  /** Their eggs in the nest (M10-01). */
  get stored(): number {
    return this.#stored;
  }

  /** An ant took one of the plant's eggs into the nest (M10-01); returns how much went. */
  storeEgg(): number {
    const taken = oneEgg(this.#eggs);
    this.#eggs -= taken;
    this.#stored += taken;
    return taken;
  }

  /**
   * An ant put one of the nest's eggs back on the plant and its aphid hatched (M10-01):
   * `share` of it lives.
   */
  bringOut(share: number): number {
    const taken = oneEgg(this.#stored);
    this.#stored -= taken;
    this.#count += taken * share;
    return taken;
  }

  /**
   * The last aphids died in the cold, leaving their eggs (M4-02b): below `below` aphids the
   * colony is its eggs alone. False if it was not so.
   */
  dieOut(below: number): boolean {
    if (!(this.#count > 0 && this.#count < below && this.#eggs > 0)) return false;
    this.#count = 0;
    return true;
  }

  /**
   * The spring hatching (M4-02b): `share` of the eggs come out, at least `least` aphids;
   * returns how many.
   */
  hatch(share: number, least: number): number {
    if (!(this.#eggs > 0)) return 0;
    const hatched = Math.max(least, this.#eggs * share);
    this.#count += hatched;
    this.#eggs = 0;
    return hatched;
  }

  get count(): number {
    return this.#count;
  }

  /** How many are seen on the plant: whole aphids. */
  get shown(): number {
    return Math.round(this.#count);
  }

  get honeydewMg(): number {
    return this.#honeydewMg;
  }

  get known(): boolean {
    return this.#known;
  }

  get worldMs(): number | null {
    return this.#worldMs;
  }

  /**
   * Brings the colony up to garden time `now`: growth, and the honeydew of the aphid-hours
   * since, `tended` (0…1) of it tended; in rain, less what it washes off (`lot`): growth less
   * a steady loss is a logistic too, of another rate. A clock set back only moves the mark.
   */
  advance(now: number, tended: number, balance: AphidBalance, lot: AphidLot = FAIR): void {
    const last = this.#worldMs;
    this.#worldMs = now;
    if (last === null || now <= last) return;
    const n0 = this.#count;
    if (!(n0 > 0)) return;
    const dt = now - last;
    const r = balance.growthPerDay / MS_PER_DAY;
    const growth = lot.growth ?? 1;
    // dN/dt = net · N − (r / K) · N²: crowding is what the capacity K takes.
    const net = r * growth - lot.lossPerMs;
    const crowding = r / balance.capacity;
    const n1 = logistic(n0, net, crowding, dt);
    // ∫ N dt over the step, in aphid-milliseconds.
    const aphidMs = (net * dt + Math.log(n0 / n1)) / crowding;
    const share = Math.max(0, Math.min(1, tended));
    // Cold aphids feed less, as they grow less (M4-02b).
    const perMs =
      (balance.honeydewMgPerHour / MS_PER_HOUR) *
      (1 + (balance.tendedFactor - 1) * share) *
      lot.honeydewFactor *
      growth;
    this.#honeydewMg = Math.min(balance.poolMaxMg, this.#honeydewMg + perMs * aphidMs);
    this.#eggs += (lot.layPerMs ?? 0) * aphidMs * (lot.eggsPerAphid ?? 0);
    this.#count = n1;
  }

  /** An ant drinks up to `maxMg` of the waiting honeydew; returns what it got. */
  milk(maxMg: number): number {
    const taken = Math.max(0, Math.min(maxMg, this.#honeydewMg));
    this.#honeydewMg -= taken;
    return taken;
  }

  /** Ants carry `n` of them away (M2-08b): the colony keeps the rest. */
  give(n: number): void {
    if (!(n >= 0 && n < this.#count)) throw new RangeError(`Cannot give ${n} of ${this.#count}`);
    this.#count -= n;
  }

  /** Ants put `n` more down here (M2-08c). */
  add(n: number): void {
    if (!(n > 0) || !Number.isFinite(n)) throw new RangeError(`Cannot add ${n} aphids`);
    this.#count += n;
  }

  /** A scout found them; false when the colony knew of them already. */
  discover(): boolean {
    if (this.#known) return false;
    this.#known = true;
    return true;
  }

  /** How many ants tend them fully. */
  tendersWanted(balance: AphidBalance): number {
    return Math.max(1, Math.round(this.#count * balance.antsPerAphid));
  }

  data(): SavedAphids {
    return {
      plant: this.plant,
      count: this.#count,
      honeydewMg: this.#honeydewMg,
      known: this.#known,
      worldMs: this.#worldMs,
      eggs: this.#eggs,
      stored: this.#stored,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .uint32(this.plant)
      .float64(this.#count)
      .float64(this.#honeydewMg)
      .uint32(this.#known ? 1 : 0)
      .float64(this.#worldMs ?? -1);
    // Only with eggs (M4-02b): the hashes of games without them stay as they were.
    if (this.#eggs > 0) hasher.float64(this.#eggs);
    if (this.#stored > 0) hasher.uint32(1).float64(this.#stored);
  }
}

/** The least of an egg an ant still goes for: below it there is nothing to carry. */
export const LEAST_EGG = 0.5;

/** What one ant takes of `eggs`: one, or all of them when not a whole one more would be left. */
function oneEgg(eggs: number): number {
  return eggs < 1 + LEAST_EGG ? eggs : 1;
}

/** N after `dt` of dN/dt = net · N − crowding · N², from `n0`. */
function logistic(n0: number, net: number, crowding: number, dt: number): number {
  const x = net * dt;
  // (e^x − 1) / net, which is dt when growth and loss are even.
  const spread = Math.abs(x) < 1e-12 ? dt : Math.expm1(x) / net;
  return (n0 * Math.exp(x)) / (1 + crowding * n0 * spread);
}

/** The garden's aphid colonies, one per plant that has them. */
export class AphidColonies implements Hashable {
  readonly #colonies: AphidColony[];
  #version = 0;

  constructor(saved: readonly SavedAphids[]) {
    const colonies: AphidColony[] = [];
    for (const data of saved) {
      if (colonies.some((c) => c.plant === data.plant)) {
        throw new RangeError(`Two aphid colonies on plant ${data.plant}`);
      }
      colonies.push(new AphidColony(data));
    }
    this.#colonies = colonies;
  }

  /** The colonies, one per plant that has aphids. */
  get colonies(): readonly AphidColony[] {
    return this.#colonies;
  }

  /**
   * A new garden: `start` aphids on the first `withAphids` plants; the others wait empty until
   * the ants settle aphids on them (M2-08b).
   */
  static fresh(plants: number, balance: AphidBalance, withAphids = plants): AphidColonies {
    const saved: SavedAphids[] = [];
    for (let plant = 0; plant < Math.min(plants, withAphids); plant++) {
      saved.push({
        plant,
        count: balance.start,
        honeydewMg: 0,
        known: false,
        worldMs: null,
        eggs: 0,
        stored: 0,
      });
    }
    return new AphidColonies(saved);
  }

  /** Changes whenever what the view shows changes (a whole aphid more or less). */
  get version(): number {
    return this.#version;
  }

  byPlant(plant: number): AphidColony | null {
    for (const colony of this.colonies) {
      if (colony.plant === plant) return colony;
    }
    return null;
  }

  /**
   * Settles `count` aphids the ants carried to empty `plant` (M2-08b), known to the colony from
   * the start and brought up to garden time `worldMs` (the first colony's).
   */
  settle(plant: number, count: number, worldMs: number | null): AphidColony {
    if (this.byPlant(plant)) throw new RangeError(`Plant ${plant} has aphids already`);
    const colony = new AphidColony({
      plant,
      count,
      honeydewMg: 0,
      known: true,
      worldMs,
      eggs: 0,
      stored: 0,
    });
    this.#colonies.push(colony);
    this.#version++;
    return colony;
  }

  /** Marks a change the view shows. */
  touch(): void {
    this.#version++;
  }

  save(): SavedAphids[] {
    return this.colonies.map((colony) => colony.data());
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.colonies.length);
    for (const colony of this.colonies) hasher.add(colony);
  }
}
