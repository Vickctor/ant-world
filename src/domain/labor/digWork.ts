import type { SimState } from '../sim/SimState';

/**
 * Whether the colony has a marked place to dig now (M3-01): its digging job is posted. Without
 * one the diggers rest with the reserve, live and away alike, and eat as it does.
 */
export function hasDigWork(state: SimState): boolean {
  return state.labor?.jobs.find('dig', 0) != null;
}
