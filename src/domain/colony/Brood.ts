import type { Hashable, StateHasher } from '../core/StateHasher';
import type { BroodCohortData, SavedBrood } from './broodData';
import { BROOD_STAGES, checkZone, NO_SITE, STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from './broodData';
import { CohortArrays, type NewCohort } from './CohortArrays';

export * from './broodData';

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
  readonly #all: CohortArrays;
  readonly #site = new Int16Array(BROOD_STAGES.length).fill(NO_SITE);
  #layCredit = 0;
  #version = 0;
  #layings = 0;
  #nurses = 0;
  #nursesWanted = 0;
  #care = 1;

  constructor(saved: SavedBrood | null = null, capacity = DEFAULT_COHORTS) {
    const cohorts = saved?.cohorts ?? [];
    this.#all = new CohortArrays(Math.max(capacity, cohorts.length));
    if (saved) {
      for (let s = 0; s < BROOD_STAGES.length; s++) {
        const stage = BROOD_STAGES[s];
        if (stage) this.setSite(s, saved.sites[stage]);
      }
    }
    for (const cohort of cohorts) this.#restore(cohort);
    const credit = saved?.layCredit ?? 0;
    if (!(credit >= 0 && credit < 1)) throw new RangeError(`Bad laying credit ${credit}`);
    this.#layCredit = credit;
  }

  /** Puts a saved cohort back, at the end. */
  #restore(cohort: BroodCohortData): void {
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
    if (cohort.soldier && stage === STAGE_EGG) throw new RangeError('No egg is a soldier yet');
    this.#all.insertAt(this.size, stage, cohort);
    this.#version++;
  }

  /** The most cohorts it has room for. */
  get capacity(): number {
    return this.#all.capacity;
  }

  /** Cohorts now, oldest first. */
  get size(): number {
    return this.#all.size;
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
    return this.#all.stage[k] ?? STAGE_EGG;
  }

  countAt(k: number): number {
    return this.#all.count[k] ?? 0;
  }

  progressAt(k: number): number {
    return this.#all.progress[k] ?? 0;
  }

  laidAtOf(k: number): number {
    return this.#all.laidAt[k] ?? 0;
  }

  /** The chamber cohort `k` lies in (Zone.id). */
  zoneAt(k: number): number {
    return this.#all.zone[k] ?? 0;
  }

  /** Whether cohort `k` grows into soldiers (M8-01b). */
  soldierAt(k: number): boolean {
    return this.#all.soldier[k] === 1;
  }

  /** The larvae growing into soldiers: they eat more. */
  get soldierLarvae(): number {
    let n = 0;
    for (let k = 0; k < this.#all.size; k++) {
      if (this.#all.soldier[k] === 1 && this.#all.stage[k] === STAGE_LARVA) n += this.countAt(k);
    }
    return n;
  }

  /** Young ants at a stage (STAGE_*). */
  count(stage: number): number {
    let n = 0;
    for (let k = 0; k < this.#all.size; k++) {
      if (this.#all.stage[k] === stage) n += this.#all.count[k] ?? 0;
    }
    return n;
  }

  /** Young ants at a stage (STAGE_*) in chamber `zone`. */
  countIn(stage: number, zone: number): number {
    let n = 0;
    for (let k = 0; k < this.#all.size; k++) {
      if (this.#all.stage[k] === stage && this.#all.zone[k] === zone) n += this.#all.count[k] ?? 0;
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
   * Carries `n` young of `stage` from chamber `from` to `to` (a nurse put them down there):
   * the oldest first, each part joining the cohort there laid at the same time, or starting
   * its own in laying order. Returns how many went: fewer when fewer lie there, or when there
   * is no room for another cohort.
   */
  move(stage: number, from: number, to: number, n: number): number {
    if (!Number.isInteger(n) || n < 0) throw new RangeError(`Bad brood move ${n}`);
    checkZone(to);
    if (from === to) return 0;
    let moved = 0;
    for (let k = 0; k < this.#all.size && moved < n; ) {
      if (this.#all.stage[k] !== stage || this.#all.zone[k] !== from) {
        k++;
        continue;
      }
      const part = Math.min(this.#all.count[k] ?? 0, n - moved);
      if (!this.#carry(k, part, to)) break;
      // What went lies elsewhere now, or left its place to the next cohort: look at `k` again.
      moved += part;
    }
    return moved;
  }

  /**
   * Carries `part` of cohort `k` to chamber `to`: joins the cohort there laid at the same time,
   * or starts its own; false when there is no room for another cohort.
   */
  #carry(k: number, part: number, to: number): boolean {
    const stage = this.#all.stage[k] ?? STAGE_EGG;
    const laidAt = this.#all.laidAt[k] ?? 0;
    const progress = this.#all.progress[k] ?? 0;
    const soldier = this.soldierAt(k);
    const whole = part === this.#all.count[k];
    let into = this.#all.find(stage, laidAt, to, soldier);
    if (into < 0 && whole) {
      // The whole cohort goes: it moves, and keeps its place in the order.
      this.#all.zone[k] = to;
      this.#version++;
      return true;
    }
    if (into < 0) {
      if (this.#all.size >= this.capacity) return false;
      // In laying order after its equals: behind `k`, which keeps its place.
      into = this.#insert(stage, { count: 0, progress, laidAt, zone: to, soldier });
    }
    const there = this.#all.count[into] ?? 0;
    this.#all.progress[into] =
      ((this.#all.progress[into] ?? 0) * there + progress * part) / (there + part);
    this.#all.count[into] = there + part;
    this.take(k, part);
    return true;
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
    for (let k = 0; k < this.#all.size; k++) n += this.#all.count[k] ?? 0;
    return n;
  }

  /**
   * Lays `eggs` at biological time `now` in chamber `zone` (the queen's): into the newest egg
   * cohort there if it was begun less than `batchMs` ago, else into a new one. False when
   * there is no room for another cohort.
   */
  lay(eggs: number, now: number, batchMs: number, zone: number): boolean {
    if (!Number.isInteger(eggs) || eggs < 0) throw new RangeError(`Bad egg count ${eggs}`);
    checkZone(zone);
    if (eggs === 0) return true;
    this.#layings++;
    const newest = this.#newestEggs(zone);
    if (newest >= 0 && now - (this.#all.laidAt[newest] ?? 0) < batchMs) {
      this.#all.count[newest] = (this.#all.count[newest] ?? 0) + eggs;
      this.#version++;
      return true;
    }
    if (this.#all.size >= this.capacity) return false;
    this.#insert(STAGE_EGG, fresh(eggs, now, zone));
    return true;
  }

  /** The egg cohort laid last in chamber `zone`, or −1. */
  #newestEggs(zone: number): number {
    let newest = -1;
    for (let k = 0; k < this.#all.size; k++) {
      if (this.#all.stage[k] !== STAGE_EGG || this.#all.zone[k] !== zone) continue;
      if (newest < 0 || (this.#all.laidAt[k] ?? 0) >= (this.#all.laidAt[newest] ?? 0)) newest = k;
    }
    return newest;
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
    if (this.#all.size >= this.capacity) return false;
    this.#insert(stage, fresh(count, now, zone));
    return true;
  }

  /** Sets cohort `k`'s progress through its stage (0 … 1). */
  setProgress(k: number, progress: number): void {
    this.#all.progress[k] = Math.max(0, Math.min(1, progress));
  }

  /**
   * `n` larvae of cohort `k` grow into soldiers from now on (M8-01b): a cohort of their own at
   * `k`, before the others, or the whole cohort. Returns how many cohorts `k` became: 2, or 1
   * when all or, for want of room, none of them changed.
   */
  raiseSoldiers(k: number, n: number): 1 | 2 {
    const count = this.countAt(k);
    if (!Number.isInteger(n) || n < 1 || n > count) throw new RangeError(`Bad soldier count ${n}`);
    if (n < count && this.size >= this.capacity) return 1;
    this.#version++;
    if (n === count) {
      this.#all.soldier[k] = 1;
      return 1;
    }
    const cohort = {
      ...{ count: n, progress: this.progressAt(k), laidAt: this.laidAtOf(k) },
      ...{ zone: this.zoneAt(k), soldier: true },
    };
    this.#all.count[k] = count - n;
    this.#all.insertAt(k, this.stageAt(k), cohort);
    return 2;
  }

  /** Moves cohort `k` into the next stage, `progress` of the way through it. */
  promote(k: number, progress: number): void {
    const stage = this.#all.stage[k] ?? STAGE_EGG;
    if (stage >= STAGE_PUPA) throw new RangeError('A pupa ecloses; it has no next stage');
    this.#all.stage[k] = stage + 1;
    this.setProgress(k, progress);
    this.#version++;
  }

  /** Takes `n` young ants out of cohort `k` (they hatched); the cohort goes when empty. */
  take(k: number, n: number): void {
    const left = (this.#all.count[k] ?? 0) - n;
    if (!Number.isInteger(n) || n < 0 || left < 0) throw new RangeError(`Bad take ${n}`);
    this.#version++;
    if (left > 0) {
      this.#all.count[k] = left;
      return;
    }
    this.#all.remove(k);
  }

  /** Plain data for the save. */
  data(): SavedBrood {
    const cohorts: BroodCohortData[] = [];
    for (let k = 0; k < this.#all.size; k++) {
      cohorts.push({
        stage: BROOD_STAGES[this.#all.stage[k] ?? 0] ?? 'egg',
        count: this.#all.count[k] ?? 0,
        progress: this.#all.progress[k] ?? 0,
        laidAt: this.#all.laidAt[k] ?? 0,
        zone: this.#all.zone[k] ?? 0,
        soldier: this.soldierAt(k),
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
    hasher.uint32(this.#all.size).float64(this.#layCredit);
    // Sites shifted by one, so NO_SITE hashes as 0.
    for (let s = 0; s < this.#site.length; s++) hasher.uint32((this.#site[s] ?? NO_SITE) + 1);
    for (let k = 0; k < this.#all.size; k++) {
      hasher
        .uint32(this.#all.stage[k] ?? 0)
        .float64(this.#all.count[k] ?? 0)
        .float64(this.#all.progress[k] ?? 0)
        .float64(this.#all.laidAt[k] ?? 0)
        .uint32(this.#all.zone[k] ?? 0);
      // Without soldiers it hashes as before there were any (M8-01b).
      if (this.soldierAt(k)) hasher.uint32(1);
    }
  }

  /** Adds a cohort in laying order; returns its index. */
  #insert(stage: number, cohort: NewCohort): number {
    this.#version++;
    return this.#all.insert(stage, cohort);
  }
}

/** Young just laid, or just put there: at the start of their stage. */
function fresh(count: number, laidAt: number, zone: number): NewCohort {
  return { count, progress: 0, laidAt, zone, soldier: false };
}

/**
 * Cohorts the brood has room for: with one egg cohort a biological day and about 50 days from
 * egg to worker, about 50 live at once; twice that is room enough.
 */
const DEFAULT_COHORTS = 128;
