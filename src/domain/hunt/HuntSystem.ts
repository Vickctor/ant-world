import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import { isWatch } from '../guard/Post';
import { STEP_FIGHT } from '../labor/AntAgents';
import type { ColonyLabor } from '../labor/ColonyLabor';
import { dropWork } from '../labor/dropWork';
import type { Prey } from '../prey/Prey';
import type { PreyHerd } from '../prey/PreyHerd';
import { fightLossFactor, killFactor } from '../projects/upgradeEffects';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import { leadershipIn } from '../squad/leader';
import type { Squad } from '../squad/Squad';
import { onGround } from '../world/Region';
import type { HuntBalance } from './HuntBalance';
import type { HuntEnding } from './HuntEnding';
import {
  type FightOdds,
  STRUGGLE_FREE,
  STRUGGLE_HURT,
  STRUGGLE_KILLED,
  type Struggle,
} from './Struggle';

/** Makes an insect up on a plant come down (`PreyMotion`). */
export interface PreyDrop {
  fall(prey: Prey): void;
}

/** The place of a hunt follows the insect once it is this far from it (mm). */
const FOLLOW_MM = 6;

/**
 * The player's squads hunting a living insect (MS-09, ADR-0066): they gather round it, set on it
 * together, and the fight between the insect and the ants holding it (`Struggle`) decides. Runs
 * before the work, so an ant lost here frees its slot in the same tick. While the player is away
 * nobody hunts: the first away step calls the hunts off.
 */
export class HuntSystem implements SimSystem {
  readonly id = 'hunt';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #struggle: Struggle;
  /** The colony's upgrades in the fight (M5-04), read at each step. */
  readonly #odds: FightOdds = { kill: 1, loss: 1, slip: 1 };
  readonly #ending: HuntEnding;
  readonly #balance: HuntBalance;
  readonly #drop: PreyDrop;
  /** A time step longer than this is an absence's (ms). */
  readonly #awayStepMs: number;
  readonly #at = new Float32Array(3);
  readonly #ant = new Float32Array(3);
  /** What the ants the last `#near` counted are worth: a soldier two (M8-01b). */
  #nearStrength = 0;
  /** How many times as much a soldier counts for by its skill (M5-04b), read at each step. */
  #might = 1;

  constructor(parts: {
    readonly struggle: Struggle;
    readonly ending: HuntEnding;
    readonly balance: HuntBalance;
    readonly drop: PreyDrop;
    readonly awayStepMs: number;
  }) {
    this.#struggle = parts.struggle;
    this.#ending = parts.ending;
    this.#balance = parts.balance;
    this.#drop = parts.drop;
    this.#awayStepMs = parts.awayStepMs;
  }

  update(context: SystemContext): void {
    const { squads, prey: herd, labor } = context.state;
    if (!squads || !herd || !labor) return;
    this.#might = context.state.colony?.projects.skills.might ?? 1;
    for (const prey of herd.items) {
      prey.held = false;
      prey.harried = false;
      prey.ringed = 0;
      prey.lead = 1;
    }
    for (const squad of squads.list) {
      if (squad.order.prey !== null && squad.size > 0) this.#hunt(context, squad, herd, labor);
    }
    for (const { watch } of squads.guards?.posts ?? []) {
      if (watch.order.prey !== null) this.#hunt(context, watch, herd, labor);
    }
    this.#fightAll(context, herd, labor);
  }

  #fightAll(context: SystemContext, herd: PreyHerd, labor: ColonyLabor): void {
    // Most of the time nobody fights: then there is no need to look for each insect's holders.
    const fought = anyFighting(labor.agents);
    // Backwards: a killed insect leaves the herd.
    for (let k = herd.items.length - 1; k >= 0; k--) {
      const prey = herd.items[k];
      if (!prey) continue;
      if (fought) this.#fight(context, prey, labor);
      else this.#struggle.recover(prey, context.dtSim);
    }
  }

  #hunt(context: SystemContext, squad: Squad, herd: PreyHerd, labor: ColonyLabor): void {
    const away = context.dtSim > this.#awayStepMs;
    const prey = herd.byId(squad.order.prey ?? -1);
    if (away || !prey) this.#ending.end(context, squad, prey, away ? 'calledOff' : 'gone');
    else this.#pursue(context, squad, prey, herd, labor);
  }

  /** One squad's hunt: its place follows the insect; it gathers, sets on it, or gives up. */
  #pursue(
    context: SystemContext,
    squad: Squad,
    prey: Prey,
    herd: PreyHerd,
    labor: ColonyLabor,
  ): void {
    const lost = squad.sent - squad.size;
    if (lost > 0 && lost >= squad.sent * this.#balance.giveUpShare - 1e-9) {
      this.#ending.end(context, squad, prey, 'gaveUp');
      return;
    }
    const at = this.#at;
    herd.spot(prey, at);
    const [x = 0, z = 0] = at;
    if (Math.hypot(squad.order.x - x, squad.order.z - z) > FOLLOW_MM) squad.follow(x, z);
    const near = this.#near(squad, labor, herd.groundOf(prey), x, z);
    if (near === 0) {
      squad.attacking = false;
      squad.waitedMs = 0;
      return;
    }
    if (!squad.attacking) {
      squad.waitedMs += context.dtSim;
      const { nearShare, mostWaitMs } = this.#balance;
      // The player's ant has hold of it already (M9-06): nobody waits then.
      const begun = labor.player.gripping && labor.player.foe === prey.id;
      if (!begun && near < squad.size * nearShare && squad.waitedMs < mostWaitMs) return;
      squad.attacking = true;
      // A guard post's fight is told when it is over (MS-10).
      if (!isWatch(squad)) {
        context.events.emit({ type: 'HuntBegan', slot: squad.slot, prey: prey.kind });
      }
    }
    prey.harried = true;
    prey.ringed += this.#nearStrength;
    prey.lead = Math.max(prey.lead, leadershipIn(context.state.colony, squad));
    // Up on a plant it lets itself fall to the foot.
    if (herd.moves.region[prey.slot] !== herd.groundOf(prey)) this.#drop.fall(prey);
  }

  /** How many of `squad` are near (x, z) on ground `region` (the 20 m forest's too, M7-02c2c1). */
  #near(
    squad: Squad,
    { agents, moves }: ColonyLabor,
    region: number,
    x: number,
    z: number,
  ): number {
    let near = 0;
    this.#nearStrength = 0;
    for (const id of squad.ants) {
      const i = agents.indexOf(id);
      if (i < 0 || !onGround(moves.region[i] ?? 0, region)) continue;
      moves.position(i, this.#ant, 0);
      const away = Math.hypot((this.#ant[0] ?? 0) - x, (this.#ant[2] ?? 0) - z);
      if (away > this.#balance.nearMm) continue;
      near++;
      this.#nearStrength += agents.ants[i]?.soldier ? SOLDIER_BALANCE.fight * this.#might : 1;
    }
    return near;
  }

  /** The ants holding `prey` wear it down for this step, whatever comes of it. */
  #fight(context: SystemContext, prey: Prey, labor: ColonyLabor): void {
    const struggle = this.#struggle;
    let left: number = context.dtSim;
    let grip = gripOn(prey, labor, this.#might);
    if (grip === 0) {
      struggle.recover(prey, left);
      return;
    }
    prey.held = true;
    const projects = context.state.colony?.projects;
    this.#odds.kill = killFactor(projects);
    this.#odds.loss = fightLossFactor(projects);
    this.#odds.slip = projects?.skills.slip ?? 1;
    while (left > 0 && grip > 0) {
      const event = struggle.advance(prey, grip, left, this.#odds);
      left -= struggle.usedMs;
      if (event === STRUGGLE_HURT) {
        this.#hurt(context, prey, labor);
        grip = gripOn(prey, labor, this.#might);
      } else if (event === STRUGGLE_KILLED || event === STRUGGLE_FREE) {
        prey.held = false;
        if (event === STRUGGLE_KILLED) this.#ending.killed(context, prey);
        else this.#ending.free(context, prey);
        return;
      } else return;
    }
    prey.held = grip > 0;
  }

  /** One of the ants holding `prey` is lost, or goes home hurt where nobody dies. */
  #hurt(context: SystemContext, prey: Prey, { agents }: ColonyLabor): void {
    // A soldier is hurt more seldom (M8-01b).
    let nth = this.#struggle.victim(prey, holdersWeight(prey, agents));
    for (let i = 0; i < agents.count; i++) {
      if (!holds(prey, agents, i)) continue;
      nth -= hurtWeight(agents, i);
      if (nth >= 0) continue;
      dropWork(agents, i);
      this.#ending.hurt(context, agents.ids[i] ?? 0);
      return;
    }
  }
}

type Agents = NonNullable<SimState['labor']>['agents'];

function anyFighting(agents: Agents): boolean {
  for (let i = 0; i < agents.count; i++) if (agents.step[i] === STEP_FIGHT) return true;
  return false;
}

function holds(prey: Prey, agents: Agents, i: number): boolean {
  return agents.step[i] === STEP_FIGHT && agents.item[i] === prey.id;
}

function hurtWeight(agents: Agents, i: number): number {
  const { soldier, worker } = SOLDIER_BALANCE.hurtWeight;
  return agents.ants[i]?.soldier ? soldier : worker;
}

/** The ants holding `prey`, each by how likely it is to be the one hurt. */
function holdersWeight(prey: Prey, agents: Agents): number {
  let weight = 0;
  for (let i = 0; i < agents.count; i++) {
    if (holds(prey, agents, i)) weight += hurtWeight(agents, i);
  }
  return weight;
}

/** The ants holding `prey`, in ants of the usual size: the big ones count for more (M2-08, M8-01b). */
function gripOn(prey: Prey, { agents }: ColonyLabor, might: number): number {
  let grip = 0;
  for (let i = 0; i < agents.count; i++) {
    if (!holds(prey, agents, i)) continue;
    const ant = agents.ants[i];
    grip += (ant?.strength ?? 1) * (ant?.soldier ? might : 1);
  }
  return grip * prey.lead;
}
