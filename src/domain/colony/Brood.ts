import type { Hashable, StateHasher } from '../core/StateHasher';

export const BROOD_STAGES = ['egg', 'larva', 'pupa'] as const;
/** A young ant's stage on its way to a worker (docs/PLAN.md "Életciklus"). */
export type BroodStage = (typeof BROOD_STAGES)[number];

export const STAGE_EGG = 0;
export const STAGE_LARVA = 1;
export const STAGE_PUPA = 2;

/** One cohort as plain data: what the save holds (schema 11; `zone` from schema 12). */
export interface BroodCohortData {
  readonly stage: BroodStage;
  /** Young ants in it; a whole number. */
  readonly count: number;
  /** How far through its stage, 0 … 1. */
  readonly progress: number;
  /** Biological time its first egg was laid (ms). */
  readonly laidAt: number;
  /** The chamber it lies in (Zone.id, M2-02). */
  readonly zone: number;
}

/** The chamber each stage belongs in (Zone.id), or −1 while the colony has not chosen. */
export type BroodSites = Readonly<Record<BroodStage, number>>;

/** The brood as plain data (schema 11; `sites` from schema 12). */
export interface SavedBrood {
  readonly cohorts: readonly BroodCohortData[];
  /** Eggs owed: the fraction of an egg the queen is part way through (0 … 1). */
  readonly layCredit: number;
  readonly sites: BroodSites;
}

/** No chamber chosen for a stage yet. */
export const NO_SITE = -1;

/** The most chambers the young can lie in (zone ids below it). */
export const MAX_BROOD_ZONES = 256;

/**
 * The colony's young (M2-01, ADR-0031) in cohorts, not one by one (docs/ARCHITECTURE.md
 * "Kolónia"): the eggs the queen lays within one batch window share a cohort, and the cohort
 * goes through the stages together. Structure of arrays with a fixed capacity, oldest first,
 * so the tick allocates nothing.
 *
 * From M2-02 (ADR-0032) every cohort lies in a chamber, and each stage has the chamber it
 * belongs in (its site: eggs and larvae the wetter, pupae the drier). The nurses carry the
 * young there a few at a time, so a cohort on its way lies in two chambers, as two cohorts
 * with the same laying time; they join again where they meet. The ledger also keeps how well
 * the nurses keep up (`care`): the labour model says it, and it is not saved.
 */
export class Brood implements Hashable {
  readonly capacity: number;
  readonly #stage: Uint8Array;
  readonly #count: Float64Array;
  readonly #progress: Float64Array;
  readonly #laidAt: Float64Array;
  readonly #zone: Uint8Array;
  readonly #site = new Int16Array(BROOD_STAGES.length).fill(NO_SITE);
  #size = 0;
  #layCredit = 0;
  #version = 0;
  #layings = 0;
  #nurses = 0;
  #nursesWanted = 0;
  #care = 1;

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  constructor(saved: SavedBrood | null = null, capacity = DEFAULT_COHORTS) {
    const cohorts = saved?.cohorts ?? [];
    this.capacity = Math.max(capacity, cohorts.length);
    this.#stage = new Uint8Array(this.capacity);
    this.#count = new Float64Array(this.capacity);
    this.#progress = new Float64Array(this.capacity);
    this.#laidAt = new Float64Array(this.capacity);
    this.#zone = new Uint8Array(this.capacity);
    if (saved) {
      for (let s = 0; s < BROOD_STAGES.length; s++) {
        const stage = BROOD_STAGES[s];
        if (stage) this.setSite(s, saved.sites[stage]);
      }
    }
    for (const cohort of cohorts) {
      const stage = BROOD_STAGES.indexOf(cohort.stage);
      if (stage < 0) throw new RangeError(`Bad brood stage ${cohort.stage}`);
      if (!Number.isInteger(cohort.count) || cohort.count < 1) {
        throw new RangeError(`Bad brood count ${cohort.count}`);
      }
      if (!(cohort.progress >= 0 && cohort.progress <= 1)) {
        throw new RangeError(`Bad brood progress ${cohort.progress}`);
      }
      if (!Number.isFinite(cohort.laidAt)) throw new RangeError(`Bad laying time ${cohort.laidAt}`);
      checkZone(cohort.zone);
      this.#push(stage, cohort.count, cohort.progress, cohort.laidAt, cohort.zone);
    }
    const credit = saved?.layCredit ?? 0;
    if (!(credit >= 0 && credit < 1)) throw new RangeError(`Bad laying credit ${credit}`);
    this.#layCredit = credit;
  }

  /** Cohorts now, oldest first. */
  get size(): number {
    return this.#size;
  }

  /** Grows whenever a cohort is added, changes stage, grows or goes (the view rebuilds). */
  get version(): number {
    return this.#version;
  }

  get layCredit(): number {
    return this.#layCredit;
  }

  /**
   * How often eggs were laid since the brood was made (not saved): the view shows the queen
   * laying when it grows.
   */
  get layings(): number {
    return this.#layings;
  }

  set layCredit(credit: number) {
    if (!(credit >= 0 && credit < 1)) throw new RangeError(`Bad laying credit ${credit}`);
    this.#layCredit = credit;
  }

  /** STAGE_EGG, STAGE_LARVA or STAGE_PUPA of cohort `k`. */
  stageAt(k: number): number {
    return this.#stage[k] ?? STAGE_EGG;
  }

  countAt(k: number): number {
    return this.#count[k] ?? 0;
  }

  progressAt(k: number): number {
    return this.#progress[k] ?? 0;
  }

  laidAtOf(k: number): number {
    return this.#laidAt[k] ?? 0;
  }

  /** The chamber cohort `k` lies in (Zone.id). */
  zoneAt(k: number): number {
    return this.#zone[k] ?? 0;
  }

  /** Young ants at a stage (STAGE_*). */
  count(stage: number): number {
    let n = 0;
    for (let k = 0; k < this.#size; k++) {
      if (this.#stage[k] === stage) n += this.#count[k] ?? 0;
    }
    return n;
  }

  /** Young ants at a stage (STAGE_*) in chamber `zone`. */
  countIn(stage: number, zone: number): number {
    let n = 0;
    for (let k = 0; k < this.#size; k++) {
      if (this.#stage[k] === stage && this.#zone[k] === zone) n += this.#count[k] ?? 0;
    }
    return n;
  }

  /** The chamber a stage (STAGE_*) belongs in (Zone.id), or NO_SITE. */
  siteOf(stage: number): number {
    return this.#site[stage] ?? NO_SITE;
  }

  /** Chooses the chamber a stage belongs in (the siting rule, M2-02). */
  setSite(stage: number, zone: number): void {
    if (!(stage >= STAGE_EGG && stage <= STAGE_PUPA) || !Number.isInteger(stage)) {
      throw new RangeError(`Bad brood stage ${stage}`);
    }
    if (zone !== NO_SITE) checkZone(zone);
    this.#site[stage] = zone;
  }

  /**
   * The oldest cohort that lies outside the chamber its stage belongs in, or −1: the young
   * the nurses should carry next.
   */
  misplaced(): number {
    for (let k = 0; k < this.#size; k++) {
      const site = this.#site[this.#stage[k] ?? 0] ?? NO_SITE;
      if (site !== NO_SITE && this.#zone[k] !== site) return k;
    }
    return -1;
  }

  /**
   * Carries `n` young of `stage` from chamber `from` to `to` (a nurse put them down there):
   * the oldest first, each part joining the cohort there laid at the same time, or starting
   * its own in laying order. Returns how many went: fewer when fewer lie there, or when there
   * is no room for another cohort.
   */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  move(stage: number, from: number, to: number, n: number): number {
    if (!Number.isInteger(n) || n < 0) throw new RangeError(`Bad brood move ${n}`);
    checkZone(to);
    if (from === to) return 0;
    let moved = 0;
    for (let k = 0; k < this.#size && moved < n; ) {
      if (this.#stage[k] !== stage || this.#zone[k] !== from) {
        k++;
        continue;
      }
      const count = this.#count[k] ?? 0;
      const part = Math.min(count, n - moved);
      const laidAt = this.#laidAt[k] ?? 0;
      const progress = this.#progress[k] ?? 0;
      let into = this.#find(stage, laidAt, to);
      if (into < 0 && part < count && this.#size >= this.capacity) break;
      if (part === count && into < 0) {
        // The whole cohort goes: it moves, and keeps its place in the order.
        this.#zone[k] = to;
        this.#version++;
        moved += part;
        k++;
        continue;
      }
      if (into < 0) {
        into = this.#insert(stage, 0, progress, laidAt, to);
        if (into <= k) k++;
      }
      const there = this.#count[into] ?? 0;
      this.#progress[into] =
        ((this.#progress[into] ?? 0) * there + progress * part) / (there + part);
      this.#count[into] = there + part;
      moved += part;
      this.take(k, part);
      // `take` dropped the cohort when it emptied: the next one is now at k.
      if (part < count) k++;
    }
    return moved;
  }

  /** Nurses at work, and how many the young and the queen want (the labour says; M2-02). */
  get nurses(): number {
    return this.#nurses;
  }

  get nursesWanted(): number {
    return this.#nursesWanted;
  }

  /**
   * How well the nurses keep up, 0 … 1: their share of the nurses the young and the queen
   * want. 1 where nothing counts them (no labour model: the rules' tests, the measurement
   * scene).
   */
  get care(): number {
    return this.#care;
  }

  /** The labour's count of the nurses at work, and of those wanted (M2-02). */
  setNursing(nurses: number, wanted: number): void {
    this.#nurses = nurses;
    this.#nursesWanted = wanted;
    this.#care = wanted > 0 ? Math.min(1, nurses / wanted) : 1;
  }

  /** Every young ant, eggs to pupae. */
  get total(): number {
    let n = 0;
    for (let k = 0; k < this.#size; k++) n += this.#count[k] ?? 0;
    return n;
  }

  /**
   * Lays `eggs` at biological time `now` in chamber `zone` (the queen's): into the newest egg
   * cohort there if it was begun less than `batchMs` ago, else into a new one. False when
   * there is no room for another cohort.
   */
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  lay(eggs: number, now: number, batchMs: number, zone: number): boolean {
    if (!Number.isInteger(eggs) || eggs < 0) throw new RangeError(`Bad egg count ${eggs}`);
    checkZone(zone);
    if (eggs === 0) return true;
    this.#layings++;
    let newest = -1;
    for (let k = 0; k < this.#size; k++) {
      if (this.#stage[k] !== STAGE_EGG || this.#zone[k] !== zone) continue;
      if (newest < 0 || (this.#laidAt[k] ?? 0) >= (this.#laidAt[newest] ?? 0)) newest = k;
    }
    if (newest >= 0 && now - (this.#laidAt[newest] ?? 0) < batchMs) {
      this.#count[newest] = (this.#count[newest] ?? 0) + eggs;
      this.#version++;
      return true;
    }
    if (this.#size >= this.capacity) return false;
    this.#insert(STAGE_EGG, eggs, 0, now, zone);
    return true;
  }

  /**
   * Adds a cohort of `count` young at the start of `stage` in chamber `zone` (the debug
   * panel's brood, M2-01). False when there is no room for another cohort.
   */
  add(stage: number, count: number, now: number, zone: number): boolean {
    if (!(stage >= STAGE_EGG && stage <= STAGE_PUPA) || !Number.isInteger(stage)) {
      throw new RangeError(`Bad brood stage ${stage}`);
    }
    if (!Number.isInteger(count) || count < 1) throw new RangeError(`Bad brood count ${count}`);
    checkZone(zone);
    if (this.#size >= this.capacity) return false;
    this.#insert(stage, count, 0, now, zone);
    return true;
  }

  /** Sets cohort `k`'s progress through its stage (0 … 1). */
  setProgress(k: number, progress: number): void {
    this.#progress[k] = Math.max(0, Math.min(1, progress));
  }

  /** Moves cohort `k` into the next stage, `progress` of the way through it. */
  promote(k: number, progress: number): void {
    const stage = this.#stage[k] ?? STAGE_EGG;
    if (stage >= STAGE_PUPA) throw new RangeError('A pupa ecloses; it has no next stage');
    this.#stage[k] = stage + 1;
    this.setProgress(k, progress);
    this.#version++;
  }

  /** Takes `n` young ants out of cohort `k` (they hatched); the cohort goes when empty. */
  take(k: number, n: number): void {
    const left = (this.#count[k] ?? 0) - n;
    if (!Number.isInteger(n) || n < 0 || left < 0) throw new RangeError(`Bad take ${n}`);
    this.#version++;
    if (left > 0) {
      this.#count[k] = left;
      return;
    }
    this.#stage.copyWithin(k, k + 1, this.#size);
    this.#count.copyWithin(k, k + 1, this.#size);
    this.#progress.copyWithin(k, k + 1, this.#size);
    this.#laidAt.copyWithin(k, k + 1, this.#size);
    this.#zone.copyWithin(k, k + 1, this.#size);
    this.#size--;
  }

  /** Plain data for the save. */
  data(): SavedBrood {
    const cohorts: BroodCohortData[] = [];
    for (let k = 0; k < this.#size; k++) {
      cohorts.push({
        stage: BROOD_STAGES[this.#stage[k] ?? 0] ?? 'egg',
        count: this.#count[k] ?? 0,
        progress: this.#progress[k] ?? 0,
        laidAt: this.#laidAt[k] ?? 0,
        zone: this.#zone[k] ?? 0,
      });
    }
    return {
      cohorts,
      layCredit: this.#layCredit,
      sites: {
        egg: this.siteOf(STAGE_EGG),
        larva: this.siteOf(STAGE_LARVA),
        pupa: this.siteOf(STAGE_PUPA),
      },
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#size).float64(this.#layCredit);
    // Sites shifted by one, so NO_SITE hashes as 0.
    for (let s = 0; s < this.#site.length; s++) hasher.uint32((this.#site[s] ?? NO_SITE) + 1);
    for (let k = 0; k < this.#size; k++) {
      hasher
        .uint32(this.#stage[k] ?? 0)
        .float64(this.#count[k] ?? 0)
        .float64(this.#progress[k] ?? 0)
        .float64(this.#laidAt[k] ?? 0)
        .uint32(this.#zone[k] ?? 0);
    }
  }

  /** The cohort of `stage` laid at `laidAt` in chamber `zone`, or −1. */
  #find(stage: number, laidAt: number, zone: number): number {
    for (let k = 0; k < this.#size; k++) {
      if (this.#stage[k] === stage && this.#zone[k] === zone && this.#laidAt[k] === laidAt) {
        return k;
      }
    }
    return -1;
  }

  /** Puts a cohort in laying order (after those laid at the same time); returns its index. */
  #insert(stage: number, count: number, progress: number, laidAt: number, zone: number): number {
    let k = this.#size;
    while (k > 0 && (this.#laidAt[k - 1] ?? 0) > laidAt) k--;
    const end = this.#size;
    this.#stage.copyWithin(k + 1, k, end);
    this.#count.copyWithin(k + 1, k, end);
    this.#progress.copyWithin(k + 1, k, end);
    this.#laidAt.copyWithin(k + 1, k, end);
    this.#zone.copyWithin(k + 1, k, end);
    this.#size = end;
    this.#write(k, stage, count, progress, laidAt, zone);
    return k;
  }

  #push(stage: number, count: number, progress: number, laidAt: number, zone: number): void {
    this.#write(this.#size, stage, count, progress, laidAt, zone);
  }

  #write(k: number, stage: number, count: number, progress: number, laidAt: number, zone: number) {
    this.#stage[k] = stage;
    this.#count[k] = count;
    this.#progress[k] = progress;
    this.#laidAt[k] = laidAt;
    this.#zone[k] = zone;
    this.#size++;
    this.#version++;
  }
}

function checkZone(zone: number): void {
  if (!Number.isInteger(zone) || zone < 0 || zone >= MAX_BROOD_ZONES) {
    throw new RangeError(`Bad brood chamber ${zone}`);
  }
}

/**
 * Cohorts the brood has room for: with one egg cohort a biological day and about 50 days from
 * egg to worker, about 50 live at once; twice that is room enough.
 */
const DEFAULT_COHORTS = 128;
