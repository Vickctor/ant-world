import { MS_PER_MINUTE } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS, NPC_PERIOD_MS } from '../sim/timing';
import { unguardedShare } from '../world/aphidUpgrades';
import { REGION_SURFACE, type RegionId } from '../world/Region';
import type { AphidHunt } from './AphidHunt';
import type { Prey, PreyVisit } from './Prey';
import type { PreyBalance } from './PreyBalance';
import type { PreyMotion } from './PreyMotion';
import type { PreyVisits } from './PreyVisits';

/**
 * Lets in the insects whose time has come (MS-08). Runs before the aphids, which a ladybird
 * larva eats: in a catch-up step it knows everyone who came meanwhile, even one that is gone
 * again by the step's end. A new garden begins with those that would be about by now.
 */
export class PreyArrivals implements SimSystem {
  readonly id = 'preyArrivals';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #visits: PreyVisits;
  readonly #motion: PreyMotion;
  readonly #balance: PreyBalance;
  /** The 20 m forest's region (M7-02c2c1); null without it. */
  readonly #farRegion: RegionId | null;

  constructor(
    visits: PreyVisits,
    motion: PreyMotion,
    balance: PreyBalance,
    farRegion: RegionId | null = null,
  ) {
    this.#visits = visits;
    this.#motion = motion;
    this.#balance = balance;
    this.#farRegion = farRegion;
  }

  update({ state }: SystemContext): void {
    const herd = state.prey;
    if (!herd) return;
    const now = state.clock.worldMs;
    const first = herd.lastSlot === null;
    let slot = first
      ? Math.max(0, this.#visits.slotOf(now - this.#balance.stayMs[1]))
      : (herd.lastSlot ?? 0) + 1;
    const plants = plantsWithAphids(state);
    for (; slot <= this.#visits.slotOf(now); slot++) {
      const visit = this.#visits.draw(slot, plants);
      if (visit.arrivesAt > now) break;
      herd.drawnUpTo(slot);
      this.#letIn(state, visit, REGION_SURFACE, first);
      for (const near of this.#visits.drawNear(slot, visit.arrivesAt)) {
        this.#letIn(state, near, REGION_SURFACE, first);
      }
      const far = this.#farRegion;
      const wild =
        far === null ? null : this.#visits.drawFar(slot, state.sight?.far ?? null, visit.arrivesAt);
      if (wild && far !== null) this.#letIn(state, wild, far, first);
    }
  }

  /** In comes `visit` on region `region`'s ground; put where it may be by now when late. */
  #letIn(state: SimState, visit: PreyVisit, region: RegionId, first: boolean): void {
    const herd = state.prey;
    const now = state.clock.worldMs;
    // Come and gone before the garden was looked at, or no room (the debug panel's crowd).
    if (!herd || (first && visit.leavesAt <= now) || herd.full) return;
    const prey = herd.add(visit, region);
    if (now - visit.arrivesAt > MS_PER_MINUTE * 2) this.#motion.reseat(prey, now);
  }
}

/** The insects' walks and their leaving (MS-08); after the aphids, so a larva's last bites count. */
export class PreySystem implements SimSystem {
  readonly id = 'prey';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #motion: PreyMotion;
  readonly #balance: PreyBalance;
  readonly #publish: (state: SimState) => void;

  readonly #hunt: AphidHunt | null;

  /** `publish`: shows where they are now (the render snapshot); `hunt`: what the larvae ate. */
  constructor(
    motion: PreyMotion,
    balance: PreyBalance,
    publish: (state: SimState) => void,
    hunt: AphidHunt | null = null,
  ) {
    this.#hunt = hunt;
    this.#motion = motion;
    this.#balance = balance;
    this.#publish = publish;
  }

  update(context: SystemContext): void {
    const { state, simMs, dtSim } = context;
    const herd = state.prey;
    if (!herd) return;
    const now = state.clock.worldMs;
    const away = dtSim > this.#balance.awayStepMs;
    for (let k = herd.items.length - 1; k >= 0; k--) {
      const prey = herd.items[k];
      if (!prey) continue;
      if (this.#motion.gone(prey, now)) {
        this.#tellEaten(context, prey);
        herd.removeAt(k);
        continue;
      }
      if (away) this.#motion.reseat(prey, now);
      else this.#motion.step(prey, simMs, dtSim, now);
    }
    this.#publish(state);
  }

  /** A larva nobody drove off leaves the aphids the colony tends (M5-03b). */
  #tellEaten({ state, events }: SystemContext, prey: Prey): void {
    if (!this.#hunt || prey.plant < 0 || prey.bolting) return;
    const aphids = state.aphids?.byPlant(prey.plant);
    if (!aphids?.known) return;
    const unguarded = unguardedShare(state.colony?.projects ?? null);
    const count = Math.round(this.#hunt.eatenBy(prey, aphids.shown, unguarded));
    if (count > 0) events.emit({ type: 'AphidsEaten', plant: prey.plant, count });
  }
}

/** The plants a ladybird larva may go to. */
export function plantsWithAphids(state: SimState): number[] {
  return state.aphids?.colonies.map((colony) => colony.plant) ?? [];
}
