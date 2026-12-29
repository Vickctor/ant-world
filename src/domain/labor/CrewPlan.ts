import { apportion } from './apportion';
import { OUTSIDE_KINDS, SHARE_INDEX, SHARE_KINDS, type WorkKind } from './WorkKind';
import type { WorkShares } from './WorkShares';

/** The work the reserve helps with in an emergency: food, or the nest's waste. */
export type HelpKind = Extract<WorkKind, 'forage' | 'clean'>;

/** What the colony's day and the player's notes allow now. */
export interface CrewConditions {
  /** The share of the outside workers that go out: fewer at night (M1-12). */
  readonly outsideShare: number;
  /** Nobody goes out: rain, the midday rest, or a note's answer. */
  readonly sheltering: boolean;
  /** In that rain a covered trail leads out (M8-02): gatherers and tenders go. */
  readonly dryWays?: boolean;
  /** A meter is urgent (M2-07f): the reserve goes out for this work. */
  readonly help: HelpKind | null;
  /** A decision note's rally (M2-06b): the reserve goes out to forage. */
  readonly rally: boolean;
  /**
   * There is a marked place to dig (M3-01); without one the diggers rest in the nest, and
   * nobody goes out in their place. Optional: false when not given.
   */
  readonly digging?: boolean;
  /**
   * Workers in the player's squads (MS-05b): not the reserve's while they are, and beyond it not
   * the outside works' either (M8-15). 0 if not given.
   */
  readonly squads?: number;
}

/**
 * How many of the colony's workers do what (M2-07f, ADR-0046): the player's split of the
 * whole colony, as whole workers. The outside works and scouting go out, as many as the time
 * of day lets (fewer at night, none in rain); those held in rest in the nest. Nursing does not
 * stop. When a meter is urgent, or on a note's rally, the reserve goes out too, for that work;
 * the player's split is not changed. With nothing marked to dig, the diggers rest with the
 * reserve, and eat as little as it does (M3-01). What the squads have beyond the reserve they
 * borrow of the outside works, each giving its part (M8-15). Who does which is the ants' ages' business
 * (`WorkerOrder`): the oldest go out, the youngest nurse.
 *
 * The same plan serves the walking ants and the time-away labour. Worked out again only when
 * what it depends on changes; allocates nothing.
 */
export class CrewPlan {
  readonly #crew = new Int32Array(SHARE_KINDS.length);
  readonly #weights = new Int32Array(OUTSIDE_KINDS);
  readonly #out = new Int32Array(OUTSIDE_KINDS);
  readonly #scratch = new Int32Array(SHARE_KINDS.length);
  #outside = 0;
  #held = 0;
  #helpers = 0;
  #lastWorkers = -1;
  #lastShares: WorkShares | null = null;
  #lastVersion = -1;
  #lastOutsideShare = Number.NaN;
  #lastSheltering = false;
  #lastDryWays = false;
  #lastHelp: HelpKind | null = null;
  #lastRally = false;
  #lastDigging = false;
  #lastSquads = 0;

  /** Workers who go out now. */
  get outside(): number {
    return this.#outside;
  }

  /** Workers who scout now: the scouting share's. */
  get scouts(): number {
    return this.#out[SHARE_INDEX.scout] ?? 0;
  }

  /** Workers who nurse: the nursing share's, day and night. */
  get nurses(): number {
    return this.#crew[SHARE_INDEX.nurse] ?? 0;
  }

  /** Workers resting in the nest: the reserve left in, and the outside workers and guards held in. */
  get resting(): number {
    return (this.#crew[SHARE_INDEX.reserve] ?? 0) - this.#helpers + this.#held;
  }

  /** Workers of the reserve sent out in an emergency or on a rally. */
  get helpers(): number {
    return this.#helpers;
  }

  /** How many may do outside work `kind` now (its index in `WORK_KINDS`). */
  work(k: number): number {
    return this.#out[k] ?? 0;
  }

  /** The player's split for `workers` workers, as `conditions` allow. */
  update(workers: number, shares: WorkShares, conditions: CrewConditions): void {
    if (this.#same(workers, shares, conditions)) return;
    const { outsideShare, sheltering, help, rally } = conditions;
    const { digging = false, dryWays = false, squads = 0 } = conditions;
    this.#lastWorkers = workers;
    this.#lastShares = shares;
    this.#lastVersion = shares.version;
    this.#lastOutsideShare = outsideShare;
    this.#lastSheltering = sheltering;
    this.#lastDryWays = dryWays;
    this.#lastHelp = help;
    this.#lastRally = rally;
    this.#lastDigging = digging;
    this.#lastSquads = squads;
    // With nothing marked to dig, the diggers rest with the reserve (M3-01).
    if (digging) shares.quotas(workers, this.#crew);
    else shares.quotasIdleDig(workers, this.#crew);
    const left = (this.#crew[SHARE_INDEX.reserve] ?? 0) - this.#lastSquads;
    const reserve = Math.max(0, left);
    this.#crew[SHARE_INDEX.reserve] = reserve;
    if (left < 0) this.#lend(-left);
    this.#helpers = help !== null || rally ? reserve : 0;
    let total = 0;
    for (let k = 0; k < OUTSIDE_KINDS; k++) {
      this.#weights[k] = this.#crew[k] ?? 0;
      total += this.#weights[k] ?? 0;
    }
    const into = SHARE_INDEX[help ?? 'forage'];
    this.#weights[into] = (this.#weights[into] ?? 0) + this.#helpers;
    total += this.#helpers;
    const able = sheltering ? this.#underRoof(dryWays) : total;
    this.#outside = able === 0 ? 0 : Math.max(1, Math.round(able * outsideShare));
    this.#held = total - this.#outside + this.#guardsIn(sheltering);
    apportion(this.#outside, this.#weights, OUTSIDE_KINDS, this.#out, this.#scratch);
  }

  /** The outside works go on with `lent` fewer, shared out among them. */
  #lend(lent: number): void {
    let outside = 0;
    for (let k = 0; k < OUTSIDE_KINDS; k++) outside += this.#crew[k] ?? 0;
    apportion(outside - lent, this.#crew, OUTSIDE_KINDS, this.#out, this.#scratch);
    for (let k = 0; k < OUTSIDE_KINDS; k++) this.#crew[k] = this.#out[k] ?? 0;
  }

  /** In rain only the gatherers and the tenders go, and only under a roof (M8-02). */
  #underRoof(dryWays: boolean): number {
    const { forage, tend } = SHARE_INDEX;
    for (let k = 0; k < OUTSIDE_KINDS; k++) {
      if (!dryWays || (k !== forage && k !== tend)) this.#weights[k] = 0;
    }
    return (this.#weights[forage] ?? 0) + (this.#weights[tend] ?? 0);
  }

  /** The guards keep to their posts at night too, but not in rain (MS-10). */
  #guardsIn(sheltering: boolean): number {
    return sheltering ? (this.#crew[SHARE_INDEX.guard] ?? 0) : 0;
  }

  #same(workers: number, shares: WorkShares, c: CrewConditions): boolean {
    return (
      workers === this.#lastWorkers &&
      shares === this.#lastShares &&
      shares.version === this.#lastVersion &&
      c.outsideShare === this.#lastOutsideShare &&
      c.sheltering === this.#lastSheltering &&
      (c.dryWays ?? false) === this.#lastDryWays &&
      c.help === this.#lastHelp &&
      c.rally === this.#lastRally &&
      (c.digging ?? false) === this.#lastDigging &&
      (c.squads ?? 0) === this.#lastSquads
    );
  }
}
