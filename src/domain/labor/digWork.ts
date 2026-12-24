import type { SimState } from '../sim/SimState';

/**
 * Whether the colony has a marked place to dig now (M3-01), or earthworks to build (M8-02): the
 * diggers' job is posted. Without one the diggers rest with the reserve, live and away alike,
 * and eat as it does.
 */
export function hasDigWork(state: SimState): boolean {
  const jobs = state.labor?.jobs;
  return jobs != null && (jobs.find('dig', 0) !== null || jobs.find('build', 0) !== null);
}
