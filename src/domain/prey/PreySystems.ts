import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS, NPC_PERIOD_MS } from '../sim/timing';
import type { PreyBalance } from './PreyBalance';
import type { PreyMotion } from './PreyMotion';
import type { PreyVisits } from './PreyVisits';

const MINUTE_MS = 60_000;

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

  constructor(visits: PreyVisits, motion: PreyMotion, balance: PreyBalance) {
    this.#visits = visits;
    this.#motion = motion;
    this.#balance = balance;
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
      // Come and gone before the garden was looked at, or no room (the debug panel's crowd).
      if ((first && visit.leavesAt <= now) || herd.full) continue;
      const prey = herd.add(visit);
      if (now - visit.arrivesAt > MINUTE_MS * 2) this.#motion.reseat(prey, now);
    }
  }
}

/** The insects' walks and their leaving (MS-08); after the aphids, so a larva's last bites count. */
export class PreySystem implements SimSystem {
  readonly id = 'prey';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #motion: PreyMotion;
  readonly #balance: PreyBalance;
  readonly #publish: (state: SimState) => void;

  /** `publish`: shows where they are now (the render snapshot). */
  constructor(motion: PreyMotion, balance: PreyBalance, publish: (state: SimState) => void) {
    this.#motion = motion;
    this.#balance = balance;
    this.#publish = publish;
  }

  update({ state, simMs, dtSim }: SystemContext): void {
    const herd = state.prey;
    if (!herd) return;
    const now = state.clock.worldMs;
    const away = dtSim > this.#balance.awayStepMs;
    for (let k = herd.items.length - 1; k >= 0; k--) {
      const prey = herd.items[k];
      if (!prey) continue;
      if (this.#motion.gone(prey, now)) {
        herd.removeAt(k);
        continue;
      }
      if (away) this.#motion.reseat(prey, now);
      else this.#motion.step(prey, simMs, dtSim, now);
    }
    this.#publish(state);
  }
}

/** The plants a ladybird larva may go to. */
export function plantsWithAphids(state: SimState): number[] {
  return state.aphids?.colonies.map((colony) => colony.plant) ?? [];
}
