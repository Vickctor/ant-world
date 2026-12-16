import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { Prey } from '../prey/Prey';
import type { SystemContext } from '../sim/SimSystem';
import type { Squad } from '../squad/Squad';
import type { FoodSpawner } from '../world/FoodSpawner';
import { spareFoodId } from '../world/foodCommandHandlers';
import type { HuntBalance, HuntOutcome } from './HuntBalance';
import { PREY_MEAT } from './preyMeat';

export interface HuntEndingParts {
  readonly balance: HuntBalance;
  readonly difficulty: DifficultyPolicy;
  readonly spawner: FoodSpawner;
  readonly foodSlotMs: number;
  /** What a worker's body weighs (mg). */
  readonly corpseMg: number;
  readonly entrance: { readonly x: number; readonly z: number };
  /** How long an insect that got away takes to leave the garden at most (garden ms). */
  readonly leaveMs: number;
}

const MINUTE_MS = 60_000;

/**
 * What comes of a hunt (MS-09, ADR-0066). A killed insect lies there as food, and the squads that
 * hunted it carry it home, then are no more. One that tears itself free makes for the garden's
 * edge, perhaps leaving a piece; its hunters stay together and wait for the next order, as they
 * do when they gave up, drawn back towards the nest.
 */
export class HuntEnding {
  readonly #parts: HuntEndingParts;
  readonly #at = new Float32Array(3);

  constructor(parts: HuntEndingParts) {
    this.#parts = parts;
  }

  killed(context: SystemContext, prey: Prey): void {
    const { state } = context;
    const item = this.#meat(context, prey, 1);
    state.prey?.remove(prey);
    for (const squad of state.squads?.list ?? []) {
      if (squad.order.prey !== prey.id) continue;
      const lost = squad.sent - squad.size;
      tell(context, squad, prey, 'killed', lost);
      const { x, z } = squad.order;
      state.squads?.send(squad.slot, { ...squad.order, x, z, prey: null, item });
    }
  }

  /** It tore itself free. A ladybird larva is driven off the aphids with it. */
  free(context: SystemContext, prey: Prey): void {
    const { balance, leaveMs } = this.#parts;
    const { state } = context;
    const torn = prey.vigour < balance.tornBelow;
    if (torn) this.#meat(context, prey, balance.tornShare);
    const escaped: HuntOutcome = prey.kind === 'larva' ? 'drivenOff' : 'escaped';
    const now = state.clock.worldMs;
    prey.bolt(Math.ceil((now + leaveMs) / MINUTE_MS) * MINUTE_MS);
    for (const squad of state.squads?.list ?? []) {
      if (squad.order.prey === prey.id) this.end(context, squad, prey, torn ? 'torn' : escaped);
    }
  }

  /** `squad` hunts no more: it stays together, at the place, or drawn back when it gave up. */
  end(context: SystemContext, squad: Squad, prey: Prey | null, outcome: HuntOutcome): void {
    tell(context, squad, prey, outcome, squad.sent - squad.size);
    let { x, z } = squad.order;
    if (outcome === 'gaveUp') {
      const { entrance, balance } = this.#parts;
      const away = Math.hypot(entrance.x - x, entrance.z - z);
      const share = away > 0 ? Math.min(1, balance.retreatMm / away) : 0;
      x += (entrance.x - x) * share;
      z += (entrance.z - z) * share;
    }
    context.state.squads?.send(squad.slot, { ...squad.order, x, z, prey: null, item: null });
  }

  /** Ant `id` is lost in the fight; where nobody dies it goes home to rest. */
  hurt(context: SystemContext, id: number): void {
    const { state, events, bioMs } = context;
    const { difficulty, balance, corpseMg } = this.#parts;
    const { colony, squads } = state;
    const ant = colony?.population.byId(id);
    if (!colony || !ant) return;
    if (!difficulty.huntKills || difficulty.spares(colony.workers)) {
      squads?.hurt(id, state.clock.worldMs + balance.healMs);
      return;
    }
    squads?.drop(id);
    colony.lose(ant, 'fight', bioMs, corpseMg, events);
  }

  /** `share` of the insect's meat lies where it was; the piece's id, or null with no room. */
  #meat({ state }: SystemContext, prey: Prey, share: number): number | null {
    const { food, prey: herd, clock } = state;
    if (!food || !herd) return null;
    const { foodSlotMs, spawner } = this.#parts;
    const id = spareFoodId(food, clock.worldMs, foodSlotMs);
    if (id < 0) return null;
    const at = this.#at;
    herd.spot(prey, at);
    const place = { x: at[0] ?? 0, z: at[1] ?? 0, yaw: prey.id % Math.PI };
    food.add(spawner.leave(PREY_MEAT[prey.kind], id, place, clock.worldMs, share));
    return id;
  }
}

function tell(
  { events }: SystemContext,
  squad: Squad,
  prey: Prey | null,
  outcome: HuntOutcome,
  lost: number,
): void {
  const kind = prey?.kind ?? null;
  events.emit({ type: 'HuntEnded', slot: squad.slot, prey: kind, outcome, lost });
}
