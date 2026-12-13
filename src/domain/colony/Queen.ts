import type { StateHasher } from '../core/StateHasher';
import type { BioMs } from '../core/units';
import { Ant, type AntId } from './Ant';

/**
 * The colony's queen: an ant that stays in her chamber, where the brood is kept. Laying and
 * her condition come with the brood (M2-01).
 */
export class Queen extends Ant {
  /** The nest zone she lives in (Zone.id): the brood chamber. */
  readonly chamber: number;

  constructor(id: AntId, bornAt: BioMs, name: string, chamber: number) {
    super(id, 'queen', bornAt, name);
    if (!Number.isInteger(chamber) || chamber < 0) throw new RangeError(`Bad chamber ${chamber}`);
    this.chamber = chamber;
  }

  override hashInto(hasher: StateHasher): void {
    super.hashInto(hasher);
    hasher.uint32(this.chamber);
  }
}
