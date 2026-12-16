import type { Hashable, StateHasher } from '../core/StateHasher';
import { JOB_KINDS, type JobKind } from './WorkKind';

/** A job as plain data: what the save holds. Who works on it is the ants' state. */
export interface JobData {
  readonly id: number;
  readonly kind: JobKind;
  /** What it is about: the food item to haul home. */
  readonly target: number;
  readonly slots: number;
}

/**
 * Work the colony knows of (docs/ARCHITECTURE.md "NPC-hangyák"): hauling one piece of food
 * home, with places (`slots`) for as many ants as fit around it and as it still has trips
 * for. `taken` counts the ants going to it or working there, so no more go than there are
 * places; an ant carrying its load home has freed its place, and asks again when it is back.
 */
export class Job {
  readonly id: number;
  readonly kind: JobKind;
  readonly target: number;
  #slots: number;
  #taken = 0;

  constructor(data: JobData) {
    if (!Number.isInteger(data.id) || data.id < 1) throw new RangeError(`Bad job id ${data.id}`);
    this.id = data.id;
    this.kind = data.kind;
    this.target = data.target;
    this.#slots = checkSlots(data.slots);
  }

  get slots(): number {
    return this.#slots;
  }

  get taken(): number {
    return this.#taken;
  }

  get free(): number {
    return Math.max(0, this.#slots - this.#taken);
  }

  /**
   * Fewer places never send an ant away: it finishes its trip, and the next one stays home.
   * None: the job waits (the store chamber is full, M3-02c).
   */
  resize(slots: number): void {
    this.#slots = checkSlots(slots);
  }

  /** @internal The board counts its ants. */
  setTaken(taken: number): void {
    this.#taken = taken;
  }

  data(): JobData {
    return { id: this.id, kind: this.kind, target: this.target, slots: this.#slots };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .uint32(this.id)
      .uint32(JOB_KINDS.indexOf(this.kind))
      .float64(this.target)
      .uint32(this.#slots)
      .uint32(this.#taken);
  }
}

/**
 * The colony's job board (docs/ARCHITECTURE.md "NPC-hangyák"): jobs are posted when a scout
 * brings news of food, resized and cancelled by the demand planner, and claimed and released
 * by the ants, one place each. Jobs are few (one per known piece of food), so lookups scan.
 */
export class JobBoard implements Hashable {
  readonly #jobs: Job[] = [];
  #nextId: number;

  constructor(jobs: readonly JobData[] = [], nextId = 1) {
    if (!Number.isInteger(nextId) || nextId < 1) throw new RangeError(`Bad next job id ${nextId}`);
    this.#nextId = nextId;
    for (const data of jobs) {
      if (data.id >= nextId) throw new RangeError(`Job ${data.id} was not given out yet`);
      if (this.byId(data.id)) throw new RangeError(`Job ${data.id} twice`);
      this.#jobs.push(new Job(data));
    }
  }

  get jobs(): readonly Job[] {
    return this.#jobs;
  }

  /** The id the next job gets. */
  get nextId(): number {
    return this.#nextId;
  }

  post(kind: JobKind, target: number, slots: number): Job {
    const job = new Job({ id: this.#nextId, kind, target, slots });
    this.#nextId++;
    this.#jobs.push(job);
    return job;
  }

  /** Takes the job off the board; its ants find it gone and stop (or bring home what they carry). */
  cancel(id: number): void {
    const jobs = this.#jobs;
    for (let i = 0; i < jobs.length; i++) {
      if (jobs[i]?.id === id) {
        jobs.splice(i, 1);
        return;
      }
    }
  }

  byId(id: number): Job | null {
    for (const job of this.#jobs) {
      if (job.id === id) return job;
    }
    return null;
  }

  /** The job of `kind` about `target`, or null. */
  find(kind: JobKind, target: number): Job | null {
    for (const job of this.#jobs) {
      if (job.kind === kind && job.target === target) return job;
    }
    return null;
  }

  /** Takes a place on the job; false when it has none free. */
  claim(job: Job): boolean {
    if (job.free <= 0) return false;
    job.setTaken(job.taken + 1);
    return true;
  }

  release(job: Job): void {
    if (job.taken <= 0) throw new RangeError(`Job ${job.id} has no ant to release`);
    job.setTaken(job.taken - 1);
  }

  /** After a load: how many ants hold a place on each job, counted from the ants. */
  recount(jobOf: Int32Array, count: number): void {
    for (const job of this.#jobs) job.setTaken(0);
    for (let i = 0; i < count; i++) {
      const id = jobOf[i] ?? -1;
      if (id < 0) continue;
      const job = this.byId(id);
      if (job) job.setTaken(job.taken + 1);
    }
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#nextId).uint32(this.#jobs.length);
    for (const job of this.#jobs) hasher.add(job);
  }
}

function checkSlots(slots: number): number {
  if (!Number.isInteger(slots) || slots < 0) throw new RangeError(`Bad job slots ${slots}`);
  return slots;
}
