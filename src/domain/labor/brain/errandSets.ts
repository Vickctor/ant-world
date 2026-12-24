import type { NpcBrainParts } from '../NpcBrain';
import { AphidCarrying } from './AphidCarrying';
import { BarnBuilding } from './BarnBuilding';
import type { BrainKit } from './BrainKit';
import { Building } from './Building';
import { Digging } from './Digging';
import { EggCarrying } from './EggCarrying';
import { Tending } from './Tending';

type ErrandParts = Pick<
  NpcBrainParts,
  'allocator' | 'planner' | 'ops' | 'trips' | 'surface' | 'dig' | 'aphidMove' | 'eggMove'
>;

/** The diggers' errands: the player's marks in the nest, the earthworks in the garden (M8-02). */
export function soilErrands(kit: BrainKit, { allocator, ops, trips, surface, dig }: ErrandParts) {
  if (!dig) return { digging: null, building: null, errands: [] };
  const { pelletMm3, works: sites } = dig;
  const shared = { kit, allocator, ops, trips };
  const digging = new Digging({ ...shared, ...dig });
  const building = sites ? new Building({ ...shared, sites, surface, pelletMm3 }) : null;
  return { digging, building, errands: building ? [digging, building] : [digging] };
}

/** The tending of the aphids, and the errands that hang on it: carrying aphids, eggs, soil. */
export function aphidErrands(kit: BrainKit, parts: ErrandParts) {
  const { allocator, planner, ops } = parts;
  const carrying = new AphidCarrying(kit, parts.aphidMove, planner);
  const barn = new BarnBuilding(kit);
  const eggs = new EggCarrying(kit, parts.eggMove);
  const tending = new Tending({ kit, allocator, planner, ops, carrying, barn, eggs });
  return { tending, others: [carrying, barn, eggs] };
}
