import { mix32 } from '../core/hash';
import { MS_PER_MINUTE } from '../core/units';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { Prey } from '../prey/Prey';
import { curls } from '../prey/PreyBalance';
import type { SystemContext } from '../sim/SimSystem';
import { creditLeader } from '../squad/leader';
import type { Squad } from '../squad/Squad';
import type { FoodKind } from '../world/FoodItem';
import type { FoodSpawner } from '../world/FoodSpawner';
import { spareFoodId } from '../world/foodCommandHandlers';
import type { HuntBalance, HuntOutcome } from './HuntBalance';
import { PREY_MEAT } from './preyMeat';
import type { RareDrop } from './RareDrop';

export interface HuntEndingParts {
  readonly balance: HuntBalance;
  readonly difficulty: DifficultyPolicy;
  readonly spawner: FoodSpawner;
  readonly foodSlotMs: number;
  /** Which killed insects leave a rare piece (M5-05b), and the treasuries' whole room (mg). */
  readonly rare: RareDrop;
  readonly treasuryMg: () => number;
  /** What a worker's body weighs (mg). */
  readonly corpseMg: number;
  readonly entrance: { readonly x: number; readonly z: number };
  /** How long an insect that got away takes to leave the garden at most (garden ms). */
  readonly leaveMs: number;
  /** Days without a spider after one was driven off, or killed (MS-11). */
  readonly peaceDays: { readonly drivenOff: number; readonly killed: number };
}

const WORDS = 2 ** 32;

/**
 * What comes of a hunt (MS-09, ADR-0066). A killed insect lies there as food, and the squads that
 * hunted it carry it home, then are no more; if it leaves a rare piece (M5-05b), the first of them
 * brings that to the treasury, and the foragers get the meat. One that tears itself free makes for
 * the garden's edge, perhaps leaving a piece; its hunters stay together and wait for the next
 * order, as they do when they gave up, drawn back towards the nest.
 */
export class HuntEnding {
  readonly #parts: HuntEndingParts;
  readonly #at = new Float32Array(3);

  constructor(parts: HuntEndingParts) {
    this.#parts = parts;
  }

  killed(context: SystemContext, prey: Prey): void {
    const { state } = context;
    const item = this.#leave(context, prey, PREY_MEAT[prey.kind], 1);
    let rare = this.#parts.rare.leaves(prey) ? this.#leave(context, prey, 'chitin', 1) : null;
    if (!this.#treasuryOpen(context)) rare = null;
    state.prey?.remove(prey);
    if (prey.kind === 'spider') this.#peace(context, this.#parts.peaceDays.killed);
    fought(context, prey, 'killed');
    for (const squad of state.squads?.hunting(prey.id) ?? []) {
      if (this.#watchBack(context, squad, prey, 'killed')) continue;
      const lost = squad.sent - squad.size;
      tell(context, squad, prey, 'killed', lost);
      // A squad with something to carry home is credited when that is done, once.
      if ((rare ?? item) === null) creditLeader(state.colony, squad, context.bioMs);
      const { x, z } = squad.order;
      state.squads?.send(squad.slot, { ...squad.order, x, z, prey: null, item: rare ?? item });
      rare = null;
    }
  }

  /**
   * It tore itself free. A ladybird larva is driven off the aphids with it, and the spider out
   * of the garden (MS-11).
   */
  free(context: SystemContext, prey: Prey): void {
    const { balance, leaveMs } = this.#parts;
    const { state } = context;
    const spider = prey.kind === 'spider';
    if (spider) this.#peace(context, this.#parts.peaceDays.drivenOff);
    const torn = !spider && prey.vigour < balance.tornBelow;
    if (torn) this.#leave(context, prey, PREY_MEAT[prey.kind], balance.tornShare);
    const escaped: HuntOutcome = spider || prey.kind === 'larva' ? 'drivenOff' : 'escaped';
    const now = state.clock.worldMs;
    prey.bolt(Math.ceil((now + leaveMs) / MS_PER_MINUTE) * MS_PER_MINUTE);
    const outcome = torn ? 'torn' : escaped;
    fought(context, prey, outcome);
    for (const squad of state.squads?.hunting(prey.id) ?? []) {
      this.end(context, squad, prey, outcome);
    }
  }

  /** `squad` hunts no more: it stays together, at the place, or drawn back when it gave up. */
  end(context: SystemContext, squad: Squad, prey: Prey | null, outcome: HuntOutcome): void {
    if (this.#watchBack(context, squad, prey, outcome)) return;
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

  /**
   * Ant `id` is lost in the fight; where nobody dies it goes home to rest, and so do some with
   * nestmates who carry their wounded (M5-04b): which, is up to the ant and the minute.
   */
  hurt(context: SystemContext, id: number): void {
    const { state, events, bioMs } = context;
    const { difficulty, balance, corpseMg } = this.#parts;
    const { colony, squads } = state;
    const ant = colony?.population.byId(id);
    if (!colony || !ant) return;
    const now = state.clock.worldMs;
    const luck = mix32(id ^ mix32(Math.floor(now / MS_PER_MINUTE))) / WORDS;
    const carried = squads !== null && luck < colony.projects.skills.saved;
    if (carried || !difficulty.huntKills || difficulty.spares(colony.workers, colony.heldWorkers)) {
      squads?.hurt(id, now + balance.healMs);
      return;
    }
    squads?.lose(id);
    colony.lose(ant, 'fight', bioMs, corpseMg, events);
  }

  /** A guard post's watch goes back to its post (MS-10); false for a player's squad. */
  #watchBack(
    { state, events }: SystemContext,
    squad: Squad,
    prey: Prey | null,
    outcome: HuntOutcome,
  ): boolean {
    const post = state.squads?.guards?.keptBy(squad);
    if (!post) return false;
    const lost = Math.max(0, squad.sent - squad.size);
    const fought = squad.attacking;
    if (outcome === 'gaveUp') post.gaveUp = prey?.id ?? null;
    post.standDown();
    if (fought) events.emit({ type: 'GuardsFought', slot: post.slot, outcome, lost });
    return true;
  }

  /** No spider comes for `days` days after today's. */
  #peace({ state }: SystemContext, days: number): void {
    const herd = state.prey;
    if (herd && herd.spiderDay !== null) herd.spiderDay += days;
  }

  /** Whether the treasury takes more: else a squad would only stand by the rare piece. */
  #treasuryOpen({ state }: SystemContext): boolean {
    return this.#parts.treasuryMg() > (state.colony?.treasury.totalMg ?? 0);
  }

  /** `share` of a `kind` lies where the insect was; the piece's id, or null with no room. */
  #leave({ state }: SystemContext, prey: Prey, kind: FoodKind, share: number): number | null {
    const { food, prey: herd, clock } = state;
    if (!food || !herd) return null;
    const { foodSlotMs, spawner } = this.#parts;
    const id = spareFoodId(food, clock.worldMs, foodSlotMs);
    if (id < 0) return null;
    const at = this.#at;
    herd.spot(prey, at);
    // It lies as it stood (M8-26): a rolled-up one's body bends the other way from its dead one's.
    const yaw = herd.moves.yaw(prey.slot) + (curls(prey.kind) ? Math.PI : 0);
    const place = { x: at[0] ?? 0, z: at[1] ?? 0, yaw };
    food.add(spawner.leave(kind, id, place, clock.worldMs, share));
    return id;
  }
}

/** Tells how the fight with `prey` ended, once, before its hunters get their next orders. */
function fought({ state, events }: SystemContext, prey: Prey, outcome: HuntOutcome): void {
  let lost = 0;
  for (const squad of state.squads?.hunting(prey.id) ?? []) {
    lost += Math.max(0, squad.sent - squad.size);
  }
  events.emit({ type: 'InsectFought', prey: prey.kind, outcome, lost });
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
