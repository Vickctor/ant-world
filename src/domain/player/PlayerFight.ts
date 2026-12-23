import { STEP_FIGHT } from '../labor/AntAgents';
import type { ColonyLabor } from '../labor/ColonyLabor';
import { dropWork } from '../labor/dropWork';
import type { Prey } from '../prey/Prey';
import type { PreyKind } from '../prey/PreyBalance';
import type { PreyHerd } from '../prey/PreyHerd';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import type { Squad } from '../squad/Squad';
import { sendAfter } from '../squad/squadCommandHandlers';
import { onGround } from '../world/Region';
import type { PlayerAnt } from './PlayerAnt';

export interface PlayerFightBalance {
  /** She gets hold of an insect from this far to its body (mm). */
  readonly seizeMm: number;
  /** A squad with an ant this near the insect comes to her help (mm). */
  readonly callMm: number;
}

export interface PlayerFightParts {
  readonly balance: PlayerFightBalance;
  /** Each insect's body, as a circle (mm). */
  readonly radii: Readonly<Record<PreyKind, number>>;
  /** The circle a squad keeps round its place (mm). */
  readonly squadRadiusMm: number;
  /** What a soldier counts for in a fight (M8-01b). */
  readonly soldier: number;
}

/** A held insect may slip this much farther (mm) before she has lost it. */
const SLACK_MM = 3;

/**
 * The player's ant in a fight (M9-06, ADR-0124): at the player's key she gets hold of the insect or
 * the spider before her, and counts among those holding it, so `HuntSystem` decides by the same
 * rules what comes of it, for her too. The player's squads that wait near by set on it with her.
 * Walking off or the key again lets go. Allocates nothing while she only walks.
 */
export class PlayerFight implements SimSystem {
  readonly id = 'playerFight';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: PlayerFightParts;
  readonly #spot = new Float32Array(3);
  readonly #ant = new Float32Array(3);
  readonly #ahead = new Float32Array(3);
  /** The ant that holds an insect for the player; −1: none does. */
  #holder = -1;

  constructor(parts: PlayerFightParts) {
    this.#parts = parts;
  }

  update({ state }: SystemContext): void {
    const { labor, prey: herd } = state;
    if (!labor || !herd) return;
    const { player } = labor;
    if (this.#holder >= 0 && this.#holder !== player.id) this.#letGo(labor);
    if (player.id === null || !player.held) return;
    const i = labor.agents.indexOf(player.id);
    if (i < 0) return;
    if (player.gripping) this.#hold(labor, herd, i);
    else this.#offer(state, labor, herd, i);
    const foe = herd.byId(player.foe);
    if (foe) player.allied = this.#allies(state, labor, herd, foe, player.id);
  }

  #letGo({ agents, player }: ColonyLabor): void {
    const i = agents.indexOf(this.#holder);
    if (i >= 0 && agents.step[i] === STEP_FIGHT) dropWork(agents, i);
    this.#holder = -1;
    player.gripping = false;
  }

  /** She holds on till it is over, or the player has her let go. */
  #hold(labor: ColonyLabor, herd: PreyHerd, i: number): void {
    const { player } = labor;
    const prey = herd.byId(player.foe);
    const off = player.asked || player.ahead !== 0 || player.side !== 0;
    player.asked = false;
    if (prey && !prey.bolting && !off && this.#gap(labor, herd, prey, i) <= this.#reach + SLACK_MM)
      return;
    if (!prey) player.fought = 'killed';
    else if (prey.bolting) player.fought = drivenOff(prey) ? 'drivenOff' : 'escaped';
    player.foe = -1;
    this.#letGo(labor);
  }

  get #reach(): number {
    return this.#parts.balance.seizeMm;
  }

  /** The nearest insect before her, and on the key she seizes it. */
  #offer(state: SimState, labor: ColonyLabor, herd: PreyHerd, i: number): void {
    const { player, agents } = labor;
    player.foe = agents.carriedMg(i) > 0 ? -1 : this.#before(labor, herd, i);
    const prey = herd.byId(player.foe);
    if (!prey || !player.asked) return;
    player.asked = false;
    player.fought = 'none';
    player.gripping = true;
    player.stop();
    this.#holder = player.id ?? -1;
    agents.step[i] = STEP_FIGHT;
    agents.item[i] = prey.id;
    for (const squad of state.squads?.list ?? []) {
      if (!waiting(squad) || !this.#near(squad, labor, herd, prey)) continue;
      sendAfter(state, squad, prey.id, this.#parts.squadRadiusMm);
    }
  }

  #before(labor: ColonyLabor, herd: PreyHerd, i: number): number {
    const { player } = labor;
    player.direction(player.yaw, this.#ahead);
    let best = this.#reach;
    let found = -1;
    for (const prey of herd.items) {
      if (prey.bolting) continue;
      const gap = this.#gap(labor, herd, prey, i);
      if (gap >= best) continue;
      const dx = (this.#spot[0] ?? 0) - (player.now[0] ?? 0);
      const dz = (this.#spot[1] ?? 0) - (player.now[2] ?? 0);
      if (dx * (this.#ahead[0] ?? 0) + dz * (this.#ahead[2] ?? 0) < 0) continue;
      best = gap;
      found = prey.id;
    }
    return found;
  }

  /** From her to the insect's body (mm); far when it is on other ground, or up on a plant. */
  #gap({ moves, player }: ColonyLabor, herd: PreyHerd, prey: Prey, i: number): number {
    const region = herd.moves.region[prey.slot] ?? 0;
    if (region !== herd.groundOf(prey) || !onGround(moves.region[i] ?? 0, region)) {
      return Number.POSITIVE_INFINITY;
    }
    herd.spot(prey, this.#spot);
    const dx = (this.#spot[0] ?? 0) - (player.now[0] ?? 0);
    const dz = (this.#spot[1] ?? 0) - (player.now[2] ?? 0);
    return Math.hypot(dx, dz) - this.#parts.radii[prey.kind];
  }

  /** What the ants with her against `foe` count for, or would: the squads on it or near it. */
  #allies(
    { squads, colony }: SimState,
    labor: ColonyLabor,
    herd: PreyHerd,
    foe: Prey,
    self: number,
  ): number {
    const { agents } = labor;
    let strength = 0;
    const might = colony?.projects.skills.might ?? 1;
    for (const squad of squads?.list ?? []) {
      const on = squad.order.prey === foe.id;
      if (!on && (!waiting(squad) || !this.#near(squad, labor, herd, foe))) continue;
      strength += this.#strengthOf(squad, agents, self, might);
    }
    return strength;
  }

  #strengthOf(squad: Squad, agents: ColonyLabor['agents'], self: number, might: number): number {
    let strength = 0;
    for (const id of squad.ants) {
      if (id === self) continue;
      strength += agents.ants[agents.indexOf(id)]?.soldier ? this.#parts.soldier * might : 1;
    }
    return strength;
  }

  #near(squad: Squad, { agents, moves }: ColonyLabor, herd: PreyHerd, prey: Prey): boolean {
    const ground = herd.groundOf(prey);
    herd.spot(prey, this.#spot);
    for (const id of squad.ants) {
      const i = agents.indexOf(id);
      if (i < 0 || !onGround(moves.region[i] ?? 0, ground)) continue;
      moves.position(i, this.#ant, 0);
      const dx = (this.#ant[0] ?? 0) - (this.#spot[0] ?? 0);
      const dz = (this.#ant[2] ?? 0) - (this.#spot[1] ?? 0);
      if (Math.hypot(dx, dz) <= this.#parts.balance.callMm) return true;
    }
    return false;
  }
}

/** A squad with nothing to carry and nothing to hunt. */
function waiting({ order }: Squad): boolean {
  return order.prey === null && order.item === null;
}

/** Those the colony is glad to see the back of (`HuntEnding.free`). */
function drivenOff({ kind }: Prey): boolean {
  return kind === 'spider' || kind === 'larva';
}

/** Whether she fights, or could: her key is for that then, not for food. */
export function facesFoe(player: PlayerAnt): boolean {
  return player.gripping || player.foe >= 0;
}
