import { STEPS } from '../AntAgents';
import type { Errand } from './Errand';

/** Each step's errand, `fallback` for the steps none carries out; a step may have only one. */
export function byStep(fallback: Errand, errands: readonly Errand[]): Errand[] {
  const table: Errand[] = new Array<Errand>(STEPS.length).fill(fallback);
  const taken = new Set<number>();
  for (const errand of errands) {
    for (const step of errand.steps) {
      if (taken.has(step)) throw new RangeError(`Step ${STEPS[step]} has two errands`);
      taken.add(step);
      table[step] = errand;
    }
  }
  return table;
}
