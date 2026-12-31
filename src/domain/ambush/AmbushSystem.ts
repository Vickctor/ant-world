import type { Ant } from '../colony/Ant';
import type { EventSink } from '../core/DomainEvent';
import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { Shelter } from '../labor/Shelter';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import { AntsAt } from '../squad/AntsAt';
import { clearOrders } from '../squad/clearOrders';
import { strikeWorker } from '../squad/strikeWorker';
import type { AmbushKind, AmbushWatch, SavedAmbush } from './Ambush';
import type { AmbushHabit } from './AmbushHabit';

const CATCH_SALT = hashString('ambush-catch');
const PREY_SALT = hashString('ambush-prey');

export interface AmbushParts {
  readonly seed: number;
  readonly habits: readonly AmbushHabit[];
  readonly shelter: Pick<Shelter, 'keepsIn'>;
  readonly difficulty: DifficultyPolicy;
  /** How long an ant that got away with a fright stays in the nest (garden ms). */
  readonly scaredMs: number;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * Those that lie in wait for the ants (MV-04, ADR-0175): each waits in its place and takes the
 * gatherers that come within its reach, some of whom get away. Nobody can drive them off: the
 * ants go round them (an avoid mark, a trail another way) or stay at home. While the player is
 * away they take an ant or so. Runs with the hunts, before the work.
 */
export class AmbushSystem implements SimSystem {
  readonly id = 'ambushes';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: AmbushParts;
  readonly #ants = new AntsAt();

  constructor(parts: AmbushParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { state, events } = context;
    const { ambushes: watch, colony, clock } = state;
    if (!watch || !colony) return;
    const from = watch.seenTo ?? clock.worldMs;
    watch.seenTo = clock.worldMs;
    for (const habit of this.#parts.habits) {
      if (habit.isDue(state, watch)) this.#place(habit, state, watch, events);
    }
    for (const ambush of watch.list) this.#wait(context, watch, ambush, from);
  }

  /**
   * One of `kind` comes now, whatever the hour, known and ready to strike; false where it finds
   * no place.
   */
  call(kind: AmbushKind, state: SimState, events: EventSink): boolean {
    const habit = this.#habitOf(kind);
    const { ambushes: watch, clock } = state;
    if (!habit || !watch || !this.#place(habit, state, watch, events)) return false;
    const come = watch.list.at(-1);
    if (!come) return false;
    watch.change(come.id, { brokenUntil: clock.worldMs });
    this.#find(watch, come, events);
    return true;
  }

  #place(habit: AmbushHabit, state: SimState, watch: AmbushWatch, events: EventSink): boolean {
    const come = habit.come(state, watch);
    if (!come) return false;
    const id = watch.nextId++;
    watch.add({ id, ...come });
    if (come.known) events.emit({ type: 'AmbushFound', id, kind: come.kind, x: come.x, z: come.z });
    return true;
  }

  #habitOf(kind: AmbushKind): AmbushHabit | null {
    return this.#parts.habits.find((habit) => habit.kind === kind) ?? null;
  }

  #wait(context: SystemContext, watch: AmbushWatch, ambush: SavedAmbush, from: number): void {
    const { state, events, dtSim } = context;
    const habit = this.#habitOf(ambush.kind);
    const now = state.clock.worldMs;
    if (!habit || now >= ambush.until || habit.hasToGo(state, ambush)) {
      this.#end(state, watch, ambush, events);
      return;
    }
    const brokenUntil = habit.brokenUntil(state, ambush, from);
    if (brokenUntil !== ambush.brokenUntil) watch.change(ambush.id, { brokenUntil });
    if (!ambush.known && this.#ants.anyNear(state, ambush, habit.strike.seenMm)) {
      this.#find(watch, ambush, events);
    }
    const waits = now >= ambush.readyAt && now >= brokenUntil;
    if (waits) this.#strike(context, watch, ambush, habit, dtSim > this.#parts.awayStepMs);
  }

  #strike(
    context: SystemContext,
    watch: AmbushWatch,
    ambush: SavedAmbush,
    { strike }: AmbushHabit,
    away: boolean,
  ): void {
    const { state, events } = context;
    const { seed, difficulty, scaredMs } = this.#parts;
    const share = Math.floor(
      (state.colony?.workers ?? 0) * strike.atMostShare * difficulty.huntToll,
    );
    const most = Math.min(away ? strike.awayMost : strike.atMost, Math.max(1, share));
    if (ambush.caught >= most) return;
    // The ants go round an avoid mark on it: it takes only those that walk into the mark.
    const marked = state.marks?.avoidedWithin(ambush.x, ambush.z) ?? strike.reachMm;
    const ant = away
      ? this.#unseen(state, ambush)
      : this.#ants.gatherer(state, ambush, Math.min(strike.reachMm, marked), true);
    if (!ant) return;
    const { id, kind, x, z } = ambush;
    watch.aim = away ? null : { id, x: this.#ants.at.x, z: this.#ants.at.z };
    const tries = ambush.tries + 1;
    const caught = drawRng(CATCH_SALT, seed, id * 256 + tries).chance(strike.catchShare);
    const killed = caught && strikeWorker(context, ant, strike.cause, scaredMs, difficulty);
    const rest = away ? strike.awayTryMs : caught ? strike.mealMs : strike.missMs;
    const readyAt = state.clock.worldMs + rest;
    watch.change(id, { tries, readyAt, caught: ambush.caught + (caught ? 1 : 0) });
    if (!ambush.known) this.#find(watch, ambush, events);
    events.emit({ type: 'AmbushStruck', id, kind, x, z, antId: ant.id, caught, killed });
  }

  #find(watch: AmbushWatch, { id, kind, x, z }: SavedAmbush, events: EventSink): void {
    if (watch.list.find((ambush) => ambush.id === id)?.known) return;
    watch.change(id, { known: true });
    events.emit({ type: 'AmbushFound', id, kind, x, z });
  }

  #end(state: SimState, watch: AmbushWatch, ambush: SavedAmbush, events: EventSink): void {
    const { id, kind, caught, known } = ambush;
    watch.remove(id);
    clearOrders(state, ambush, events);
    const killed = this.#parts.difficulty.huntKills;
    events.emit({ type: 'AmbushGone', id, kind, caught, known, killed });
  }

  /** In time nobody watched: one of the workers, if they were out and nothing leads them round. */
  #unseen(state: SimState, { id, tries, x, z }: SavedAmbush): Ant | null {
    const { shelter, seed } = this.#parts;
    if (shelter.keepsIn(state) || state.day?.nightRest) return null;
    if (state.temporary?.seal.keepsIn || state.marks?.covers('avoid', x, z)) return null;
    const workers = state.colony?.population.workers() ?? [];
    const roll = drawRng(PREY_SALT, seed, id * 256 + tries).float();
    return workers[Math.floor(roll * workers.length)] ?? null;
  }
}
