import type { Ant } from '../colony/Ant';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { SystemContext } from '../sim/SimSystem';

/**
 * What becomes of an ant the spider reaches (MS-11, ADR-0067): it is eaten, body and all; where
 * nobody dies, or the colony is down to its last workers, it gets away with a fright and stays in
 * the nest for a while.
 */
export class SpiderBite {
  readonly #difficulty: DifficultyPolicy;
  readonly #scaredMs: number;

  constructor(difficulty: DifficultyPolicy, scaredMs: number) {
    this.#difficulty = difficulty;
    this.#scaredMs = scaredMs;
  }

  strike({ state, events, bioMs }: SystemContext, ant: Ant): void {
    const { colony, squads, clock } = state;
    if (!colony) return;
    const spared = this.#difficulty.spares(colony.workers, colony.heldWorkers);
    const kills = this.#difficulty.huntKills && !spared;
    if (kills) {
      squads?.lose(ant.id);
      colony.lose(ant, 'spider', bioMs, 0, events);
      // Nothing is left of it to carry to the midden.
      colony.corpses.remove(ant.id);
    } else squads?.hurt(ant.id, clock.worldMs + this.#scaredMs);
    events.emit({ type: 'SpiderStruck', antId: ant.id, killed: kills });
  }
}
