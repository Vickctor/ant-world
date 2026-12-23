import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import type { Hashable, StateHasher } from '../core/StateHasher';
import type { BioMs, Brand } from '../core/units';
import { AntLife, type SavedLife } from './AntLife';

export const CASTES = ['worker', 'queen'] as const;
/** What an ant is in the colony (docs/ARCHITECTURE.md "Kolónia"); majors and alates later. */
export type Caste = (typeof CASTES)[number];

/** An ant's identity: unique in its colony, never reused. */
export type AntId = Brand<number, 'AntId'>;
export const antId = (value: number): AntId => value as AntId;

/** Longest name an ant can carry; generated names stay well under it. */
export const ANT_NAME_MAX_LENGTH = 32;

/** Whether `name` can be an ant's name: some visible text, not longer than the limit. */
export function isAntName(name: string): boolean {
  return name.trim().length > 0 && name.length <= ANT_NAME_MAX_LENGTH && name === name.trim();
}

/** What an ant has lived through, as the save holds it (schema 14); a new ant has none. */
export interface AntStory {
  readonly life?: SavedLife;
  readonly familiar?: boolean;
  readonly leaving?: boolean;
  /** One of the player's five favourites (M2-07d, schema 20). */
  readonly favourite?: boolean;
  /** How much it carries, 1 for the usual size (M2-08, schema 23): well-fed larvae grow bigger. */
  readonly size?: number;
  /** Raised as a soldier: a big worker (M8-01b, schema 56). */
  readonly soldier?: boolean;
}

/**
 * One ant of the colony: who it is (id, caste, birth, name) and what it has lived through
 * (M2-03). Where it is and what it does belongs to the systems that move it
 * (docs/adr/0020-kolonia-es-nevek.md).
 */
export class Ant implements Hashable {
  readonly id: AntId;
  readonly caste: Caste;
  /** Biological time of hatching; before the game began for the starting ants (< 0). */
  readonly bornAt: BioMs;
  /** What it has done so far (M2-03): its card shows it. */
  readonly life: AntLife;
  /** How much it carries, 1 for a worker of the usual size (M2-08). */
  readonly size: number;
  /** A big worker raised as a soldier (M8-01b): it works as the others and fights for two. */
  readonly soldier: boolean;
  #name: string;
  #familiar: boolean;
  #leaving: boolean;
  #favourite: boolean;

  constructor(id: AntId, caste: Caste, bornAt: BioMs, name: string, story: AntStory = {}) {
    if (!Number.isInteger(id) || id < 1) throw new RangeError(`Bad ant id ${id}`);
    if (!isAntName(name)) throw new RangeError(`Bad ant name "${name}"`);
    this.id = id;
    this.caste = caste;
    this.bornAt = bornAt;
    this.#name = name;
    this.life = new AntLife(story.life);
    const size = story.size ?? 1;
    if (!(size > 0 && size < 4)) throw new RangeError(`Bad ant size ${size}`);
    this.size = size;
    this.soldier = story.soldier ?? false;
    if (this.soldier && caste !== 'worker') throw new RangeError(`A ${caste} is no soldier`);
    this.#familiar = story.familiar ?? false;
    this.#leaving = story.leaving ?? false;
    this.#favourite = story.favourite ?? false;
  }

  /** How many workers of the usual size it is worth in a fight (M2-08, M8-01b). */
  get strength(): number {
    const { carryGain, fight } = SOLDIER_BALANCE;
    return this.soldier ? (this.size / carryGain) * fight : this.size;
  }

  /** Given at birth; the player can change it (M1-03). */
  get name(): string {
    return this.#name;
  }

  /** The player knows it: renamed, picked or followed (M2-03). Its end is told. */
  get familiar(): boolean {
    return this.#familiar;
  }

  /** The player starred it (M2-07d): it changes nothing but how it is remembered and told. */
  get favourite(): boolean {
    return this.#favourite;
  }

  /** The player stars it, or takes the star away; a starred ant is a known one. */
  star(on: boolean): void {
    this.#favourite = on;
    if (on) this.#familiar = true;
  }

  /** Its time has come where nobody dies (kid mode): it walks away from the garden (M2-03). */
  get leaving(): boolean {
    return this.#leaving;
  }

  rename(name: string): void {
    if (!isAntName(name)) throw new RangeError(`Bad ant name "${name}"`);
    this.#name = name;
    this.#familiar = true;
  }

  /** The player looked at it. */
  meet(): void {
    this.#familiar = true;
  }

  /** It sets out to leave the garden for good. */
  takeLeave(): void {
    this.#leaving = true;
  }

  /** Age in biological milliseconds at biological time `nowBio`. */
  ageAt(nowBio: BioMs): number {
    return nowBio - this.bornAt;
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .uint32(this.id)
      .uint32(CASTES.indexOf(this.caste))
      .float64(this.bornAt)
      .string(this.#name)
      .bool(this.#familiar)
      .bool(this.#leaving)
      .bool(this.#favourite)
      .float64(this.size)
      .add(this.life);
    if (this.soldier) hasher.uint32(1);
  }
}
