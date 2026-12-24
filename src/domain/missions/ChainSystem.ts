import type { StoreAmounts, StoreRoom } from '../colony/StoreRoom';
import { mg } from '../core/units';
import type { StampId } from '../progress/Stamp';
import { UPGRADE_IDS, type UpgradeId } from '../projects/Upgrade';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { ChainDefinition } from './Chain';

export interface ChainParts {
  readonly book: readonly ChainDefinition[];
  /** How many are open at once. */
  readonly open: number;
  /** What the store chambers can still take (M3-02c). */
  readonly room: Pick<StoreRoom, 'roomFor'>;
}

/**
 * Looks after the great missions every second (M10-07, ADR-0137): an open goal whose condition
 * holds is done and rewarded; a food reward waits for room in the stores. The conditions are facts the colony keeps (stamps, upgrades), so
 * the same goals are done in a catch-up, and by a colony that met them before there were any.
 */
export class ChainSystem implements SimSystem {
  readonly id = 'chain';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: ChainParts;

  constructor(parts: ChainParts) {
    this.#parts = parts;
  }

  update({ state }: SystemContext): void {
    const log = state.missions;
    if (!log || !state.colony || state.colony.population.size === 0) return;
    const { book, open } = this.#parts;
    const { stores } = state.colony;
    let looked = 0;
    for (let k = 0; k < book.length && looked < open; k++) {
      const entry = book[k];
      if (!entry || log.chain.includes(entry.id)) continue;
      looked++;
      if (!met(state, entry) || !this.#fits(stores, entry)) continue;
      reward(state, entry);
      log.finishChain(entry.id);
    }
  }

  #fits(stores: StoreAmounts, { reward }: ChainDefinition): boolean {
    if ('unlock' in reward) return true;
    const { room } = this.#parts;
    return (
      (reward.sugar ?? 0) <= room.roomFor(stores, 'sugar') &&
      (reward.protein ?? 0) <= room.roomFor(stores, 'protein')
    );
  }
}

function met(state: SimState, { when }: ChainDefinition): boolean {
  if ('stamp' in when) return has(state, when.stamp);
  const projects = state.colony?.projects;
  if (!projects) return false;
  let made = 0;
  for (let k = 0; k < UPGRADE_IDS.length; k++) {
    if (projects.level(UPGRADE_IDS[k] as UpgradeId) > 0) made++;
  }
  return made >= when.upgrades;
}

function has(state: SimState, stamp: StampId): boolean {
  return state.progress?.has(stamp) ?? false;
}

function reward(state: SimState, { reward }: ChainDefinition): void {
  const stores = state.colony?.stores;
  if (!stores || 'unlock' in reward) return;
  if (reward.sugar) stores.deposit('sugar', mg(reward.sugar));
  if (reward.protein) stores.deposit('protein', mg(reward.protein));
}
