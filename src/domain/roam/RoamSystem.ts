import { drawRng } from '../core/drawRng';
import { fnvWord, hashString } from '../core/hash';
import { MS_PER_DAY } from '../core/units';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import { AntsAt } from '../squad/AntsAt';
import type { FoodLeaver } from '../world/FoodLeaver';
import type { RoamAct, RoamBalance, RoamKind, RoamVisit } from './RoamVisit';
import { type RoamVisits, roamerAt } from './RoamVisits';

const LEAVES_SALT = hashString('roamer-leaves');
/** So many ants at most take fright in one step. */
const MOST_SCARED = 6;

export interface RoamSystemParts {
  readonly seed: number;
  readonly visits: Pick<RoamVisits, 'during' | 'at'>;
  readonly leaver: Pick<FoodLeaver, 'leave'>;
  readonly balance: Readonly<Record<RoamKind, RoamBalance>>;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * What the big harmless animals do to the forest (MV-05, ADR-0176): the ants before their feet
 * run home for a while, and where they searched the ground something edible is left. Reckons with
 * each visit's moments as the garden's time passes them. Runs right before the birds, whose watch
 * tells how far the visits have been lived through.
 */
export class RoamSystem implements SimSystem {
  readonly id = 'roamers';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: RoamSystemParts;
  readonly #ants = new AntsAt();
  readonly #at = { x: 0, z: 0 };
  #context: SystemContext | null = null;
  #from = 0;
  #to = 0;
  readonly #each = (visit: RoamVisit): void => this.#live(visit);

  constructor(parts: RoamSystemParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { birds, clock, colony, time } = context.state;
    if (!birds || !colony || time.phase !== 'established') return;
    this.#to = clock.worldMs;
    this.#from = Math.max(birds.seenTo ?? this.#to, this.#to - MS_PER_DAY);
    if (this.#from >= this.#to) return;
    this.#context = context;
    this.#parts.visits.during(this.#from, this.#to, this.#each);
    this.#context = null;
  }

  #live(visit: RoamVisit): void {
    const context = this.#context;
    if (!context) return;
    const { id, kind, arrivesAt, acts } = visit;
    const away = context.dtSim > this.#parts.awayStepMs;
    if (this.#passed(arrivesAt) && !away) context.events.emit({ type: 'RoamerCame', id, kind });
    for (let k = 0; k < acts.length; k++) {
      const act = acts[k] as RoamAct;
      if (act.deed === 'search' && this.#passed(arrivesAt + act.endMs)) {
        this.#leave(context, visit, k);
      }
    }
    if (!away && roamerAt(visit, this.#to - arrivesAt, this.#at)) this.#scare(context, kind);
  }

  #leave(context: SystemContext, { id, kind, arrivesAt, acts }: RoamVisit, k: number): void {
    const { seed, balance, leaver } = this.#parts;
    const { leaves } = balance[kind];
    const rng = drawRng(LEAVES_SALT, fnvWord(seed, id >>> 0), k);
    const act = acts[k];
    if (!act || !rng.chance(leaves.chance)) return;
    const place = { x: act.x, z: act.z, yaw: rng.float() * 2 * Math.PI };
    leaver.leave(context, leaves.kind, place, arrivesAt + act.endMs, leaves.share);
  }

  /** Those at its feet run home. */
  #scare({ state }: SystemContext, kind: RoamKind): void {
    const { nearMm, forMs } = this.#parts.balance[kind].scares;
    for (let k = 0; k < MOST_SCARED; k++) {
      const ant = this.#ants.gatherer(state, this.#at, nearMm);
      if (!ant || !state.squads) return;
      state.squads.hurt(ant.id, state.clock.worldMs + forMs);
    }
  }

  #passed(at: number): boolean {
    return at > this.#from && at <= this.#to;
  }
}
