import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { FoodLoad } from '../world/FoodItem';
import { depotFoodId } from './DepotStore';
import type { Depot, Earthworks } from './Earthworks';

const ROBBERY_SALT = hashString('depot-robbery');

/**
 * Other ants rob an unguarded depot (M8-03, ADR-0147): once a garden day each may be found, by a
 * seeded draw of that day, so live play and an absence lose the same. A strong guard post near
 * it keeps the robbers off.
 */
export class RobberySystem implements SimSystem {
  readonly id = 'robbery';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #seed: number;
  readonly #days: { dayOf(worldMs: number): number };
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };

  constructor(seed: number, days: { dayOf(worldMs: number): number }) {
    this.#seed = seed;
    this.#days = days;
  }

  update(context: SystemContext): void {
    const { works, clock } = context.state;
    if (!works || works.depots.length === 0) return;
    const today = this.#days.dayOf(clock.worldMs);
    const last = works.robbedDay;
    if (last !== null && last >= today) return;
    works.robbedDay = today;
    // The day the first depot is marked nobody has found it yet.
    if (last === null) return;
    // What the earlier days of a long step would have lost has been replaced or gone since.
    for (const depot of works.depots) this.#visit(context, works, depot, today);
  }

  #visit({ state, events }: SystemContext, works: Earthworks, depot: Depot, day: number): void {
    const { slot, ring } = depot;
    const stock = state.food?.byId(depotFoodId(slot));
    if (!stock || stock.eaten || state.squads?.guards?.covers(ring.x, ring.z)) return;
    const { chancePerDay, share } = works.rules.robbery;
    const rng = drawRng(ROBBERY_SALT, this.#seed, day * works.rules.depots.most + slot);
    if (rng.float() >= chancePerDay) return;
    const part = share[0] + (share[1] - share[0]) * rng.float();
    const mg = stock.take(stock.leftMg * part, this.#load);
    state.food?.touch();
    events.emit({ type: 'DepotRobbed', slot, mg });
  }
}
