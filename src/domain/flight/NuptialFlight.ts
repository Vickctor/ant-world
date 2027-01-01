import type { Hashable, StateHasher } from '../core/StateHasher';

/** The winged ants being raised (M6-01). */
export interface SavedAlates {
  readonly queens: number;
  readonly males: number;
  /** 0 … 1: from egg to wings; at 1 they wait in the nest for the day. */
  readonly grown: number;
}

/** A flight under way (M6-02): they come out onto the mound and leave in turn. */
export interface SavedSwarm {
  /** Garden time (ms) it began, and how many of its minutes have been reckoned. */
  readonly since: number;
  readonly minutes: number;
  /** How many good signs the day had (0 … 3). */
  readonly signs: number;
  /** Shares of those raised: still on the ground, in the air, lost on the ground. */
  readonly ground: number;
  readonly away: number;
  readonly lost: number;
}

/** A flight that is over. */
export interface FlightResult {
  /** The colony's year (M10-10), and the garden time it ended (ms). */
  readonly year: number;
  readonly worldMs: number;
  readonly queens: number;
  readonly males: number;
  /** The young queens that got away, and those lost on the mound and in the air. */
  readonly queensAway: number;
  readonly lostGround: number;
  readonly lostAir: number;
  readonly signs: number;
  readonly stars: 1 | 2 | 3;
}

/** The colony's winged ants and its flights as plain data (schema 84). */
export interface SavedFlight {
  /** The player wants winged ants raised. */
  readonly wanted: boolean;
  /** The colony's year this began to be followed: earlier ones had no flight to miss. */
  readonly fromYear: number;
  /** Garden time (ms) since both stores are plentiful; null: one is not. */
  readonly plentySince: number | null;
  readonly alates: SavedAlates | null;
  readonly swarm: SavedSwarm | null;
  /** Oldest first, one a year at most. */
  readonly results: readonly FlightResult[];
  /** How many of them the player has seen. */
  readonly seen: number;
}

export const NO_FLIGHT: SavedFlight = {
  wanted: true,
  // The first summer is the founding's.
  fromYear: 2,
  plentySince: null,
  alates: null,
  swarm: null,
  results: [],
  seen: 0,
};

/**
 * The goal of the game (M6, ADR-0188): the winged queens and males the colony raises in spring,
 * their flight in summer, and what came of each year's. Changed by `AlateSystem`, `SwarmSystem`
 * and the player's commands.
 */
export class NuptialFlight implements Hashable {
  wanted: boolean;
  fromYear: number;
  plentySince: number | null;
  alates: SavedAlates | null;
  swarm: SavedSwarm | null;
  #results: readonly FlightResult[];
  #seen: number;

  constructor(saved: SavedFlight = NO_FLIGHT) {
    this.wanted = saved.wanted;
    this.fromYear = saved.fromYear;
    this.plentySince = saved.plentySince;
    this.alates = saved.alates;
    this.swarm = saved.swarm;
    this.#results = saved.results;
    this.#seen = saved.seen;
  }

  get results(): readonly FlightResult[] {
    return this.#results;
  }

  /** The latest flight's page has not been read yet. */
  get unseen(): boolean {
    return this.#seen < this.#results.length;
  }

  /** They have wings, and wait for the day. */
  get ready(): boolean {
    return this.alates !== null && this.alates.grown >= 1 && this.swarm === null;
  }

  /** Whether anything differs from a colony that has not come near it: then it is hashed. */
  get stirred(): boolean {
    return !this.wanted || this.alates !== null || this.#results.length > 0;
  }

  flownIn(year: number): boolean {
    return this.#results.some((result) => result.year === year);
  }

  /** The flight is over: its result is kept. */
  finish(result: FlightResult): void {
    this.#results = [...this.#results, result];
    this.alates = null;
    this.swarm = null;
  }

  /** The player has read the latest page. Returns whether that changed anything. */
  see(): boolean {
    if (!this.unseen) return false;
    this.#seen = this.#results.length;
    return true;
  }

  data(): SavedFlight {
    const { wanted, fromYear, plentySince, alates, swarm } = this;
    return {
      wanted,
      fromYear,
      plentySince,
      alates,
      swarm,
      results: this.#results,
      seen: this.#seen,
    };
  }

  hashInto(hasher: StateHasher): void {
    // A colony that has not come near it hashes as before (M6).
    const { alates, swarm } = this;
    if (!this.wanted) hasher.string('no alates');
    if (alates) hasher.uint32(alates.queens).uint32(alates.males).float64(alates.grown);
    if (swarm) {
      hasher.float64(swarm.since).uint32(swarm.minutes).uint32(swarm.signs);
      hasher.float64(swarm.ground).float64(swarm.away).float64(swarm.lost);
    }
    for (const { year, queensAway, stars } of this.#results) {
      hasher.uint32(year).uint32(queensAway).uint32(stars);
    }
  }
}
