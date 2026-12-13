import type { Hashable, StateHasher } from '../core/StateHasher';
import type { BioMs, Brand } from '../core/units';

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

/**
 * One ant of the colony: who it is (id, caste, birth, name). Where it is and what it does
 * belongs to the systems that move it; until the jobs arrive (M1-06) that is the wander
 * system (docs/adr/0020-kolonia-es-nevek.md).
 */
export class Ant implements Hashable {
  readonly id: AntId;
  readonly caste: Caste;
  /** Biological time of hatching; before the game began for the starting ants (< 0). */
  readonly bornAt: BioMs;
  #name: string;

  constructor(id: AntId, caste: Caste, bornAt: BioMs, name: string) {
    if (!Number.isInteger(id) || id < 1) throw new RangeError(`Bad ant id ${id}`);
    if (!isAntName(name)) throw new RangeError(`Bad ant name "${name}"`);
    this.id = id;
    this.caste = caste;
    this.bornAt = bornAt;
    this.#name = name;
  }

  /** Given at birth; the player can change it (M1-03). */
  get name(): string {
    return this.#name;
  }

  rename(name: string): void {
    if (!isAntName(name)) throw new RangeError(`Bad ant name "${name}"`);
    this.#name = name;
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
      .string(this.#name);
  }
}
