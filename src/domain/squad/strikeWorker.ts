import type { Ant } from '../colony/Ant';
import type { DeathCause } from '../colony/Corpses';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { SystemContext } from '../sim/SimSystem';

/**
 * What becomes of a worker a beast reaches (MS-11, M7-07): it is eaten, body and all; where
 * nobody dies, or the colony is down to its last workers, it gets away with a fright and stays
 * in the nest for `scaredMs`. Returns whether it was killed.
 */
export function strikeWorker(
  { state, events, bioMs }: SystemContext,
  ant: Ant,
  cause: DeathCause,
  scaredMs: number,
  difficulty: DifficultyPolicy,
): boolean {
  const { colony, squads, clock } = state;
  if (!colony) return false;
  const killed = difficulty.huntKills && !difficulty.spares(colony.workers, colony.heldWorkers);
  if (killed) {
    squads?.lose(ant.id);
    colony.lose(ant, cause, bioMs, 0, events);
    // Nothing is left of it to carry to the midden.
    colony.corpses.remove(ant.id);
  } else squads?.hurt(ant.id, clock.worldMs + scaredMs);
  return killed;
}
