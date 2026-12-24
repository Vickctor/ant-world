import type { Ant } from '../colony/Ant';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { SystemContext } from '../sim/SimSystem';
import { strikeWorker } from '../squad/strikeWorker';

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

  strike(context: SystemContext, ant: Ant): void {
    if (!context.state.colony) return;
    const killed = strikeWorker(context, ant, 'spider', this.#scaredMs, this.#difficulty);
    context.events.emit({ type: 'SpiderStruck', antId: ant.id, killed });
  }
}
