import type { Hashable, StateHasher } from '../core/StateHasher';
import { type Ant, type AntId, antId, type Caste } from './Ant';

/** Whether a name is already carried (the name generator avoids those). */
export interface NameRegistry {
  hasName(name: string): boolean;
}

/**
 * The colony's ants that live in the world as individuals (docs/ARCHITECTURE.md "Kolónia"):
 * the MVP keeps up to about 300. Ids grow and are never reused, so a dead ant's id never
 * points at another one.
 */
export class Population implements Hashable, NameRegistry {
  readonly #agents: Ant[] = [];
  #nextId: number;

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
  }

  byId(id: number): Ant | null {
    for (const ant of this.#agents) {
      if (ant.id === id) return ant;
    }
    return null;
  }

  countBy(caste: Caste): number {
    let n = 0;
    for (const ant of this.#agents) {
      if (ant.caste === caste) n++;
    }
    return n;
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
