import type { Hashable, StateHasher } from '../core/StateHasher';
import { type Ant, type AntId, antId, type Caste } from './Ant';

/** Whether a name is already carried (the name generator avoids those). */
export interface NameRegistry {
  hasName(name: string): boolean;
}

/**
 * The colony's ants that live in the world as individuals (docs/ARCHITECTURE.md "Kolónia"):
 * the game keeps up to 1,000 (M8-05). Ids grow and are never reused, so a dead ant's id never
 * points at another one.
 */
export class Population implements Hashable, NameRegistry {
  readonly #agents: Ant[] = [];
  /** How many there are of each caste: asked many times a step, changed only by add and remove. */
  readonly #byCaste: Record<Caste, number> = { worker: 0, queen: 0 };
  #soldiers = 0;
  #nextId: number;
  #version = 0;

  /** `nextId`: the id the next new ant gets (a restored colony continues its count). */
  constructor(nextId = 1) {
    if (!Number.isInteger(nextId) || nextId < 1) throw new RangeError(`Bad next id ${nextId}`);
    this.#nextId = nextId;
  }

  get agents(): readonly Ant[] {
    return this.#agents;
  }

  get size(): number {
    return this.#agents.length;
  }

  /** Grows whenever an ant joins or leaves: the work looks again then (M2-03). */
  get version(): number {
    return this.#version;
  }

  /** The id the next new ant gets. */
  get nextId(): number {
    return this.#nextId;
  }

  /** Reserves the next id, for an ant about to be created. */
  takeId(): AntId {
    const id = antId(this.#nextId);
    this.#nextId++;
    return id;
  }

  /** Adds an ant created with an id of this population. */
  add(ant: Ant): void {
    if (ant.id >= this.#nextId) {
      throw new RangeError(`Ant ${ant.id} was not given out by this population`);
    }
    if (this.byId(ant.id)) throw new RangeError(`Ant ${ant.id} is already here`);
    this.#agents.push(ant);
    this.#byCaste[ant.caste]++;
    if (ant.soldier) this.#soldiers++;
    this.#version++;
  }

  /**
   * Takes ant `id` out (it died or left, M2-03); the others keep their order, which the work's
   * slots follow. Returns it, or null when it is not here.
   */
  remove(id: number): Ant | null {
    const at = this.#agents.findIndex((ant) => ant.id === id);
    if (at < 0) return null;
    const [ant] = this.#agents.splice(at, 1);
    if (ant) this.#byCaste[ant.caste]--;
    if (ant?.soldier) this.#soldiers--;
    this.#version++;
    return ant ?? null;
  }

  /** The oldest ant of `caste`, or null: the earliest born, the lowest id among equals. */
  oldest(caste: Caste): Ant | null {
    let found: Ant | null = null;
    for (const ant of this.#agents) {
      if (ant.caste !== caste) continue;
      if (!found || ant.bornAt < found.bornAt || (ant.bornAt === found.bornAt && ant.id < found.id))
        found = ant;
    }
    return found;
  }

  byId(id: number): Ant | null {
    for (const ant of this.#agents) {
      if (ant.id === id) return ant;
    }
    return null;
  }

  /** The workers, in the population's order. */
  workers(): readonly Ant[] {
    return this.#agents.filter(({ caste }) => caste === 'worker');
  }

  countBy(caste: Caste): number {
    return this.#byCaste[caste];
  }

  /** How many of its workers are soldiers (M8-01b). */
  get soldiers(): number {
    return this.#soldiers;
  }

  hasName(name: string): boolean {
    for (const ant of this.#agents) {
      if (ant.name === name) return true;
    }
    return false;
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#nextId).uint32(this.#agents.length);
    for (const ant of this.#agents) {
      hasher.add(ant);
    }
  }
}
