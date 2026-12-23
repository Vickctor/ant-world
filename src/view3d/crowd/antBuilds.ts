import type { AntBuild } from './antMesh';

/** The queen's length over a worker's proportions (assets-src/recipes/ant_queen.py). */
const QUEEN = 1.784;

/** The realistic ants' proportions (MR-03), by the asset whose skeleton and clips they use. */
export const ANT_BUILDS: Readonly<Record<'ant_worker' | 'ant_queen', AntBuild>> = {
  ant_worker: {
    mesosoma: [0.8, 0.8, 0.8],
    mesosomaAt: [0, 0, 0.03],
    head: 0.92,
    headAt: [0, 0.09, 0.02],
    headTip: 0.24,
    gaster: [0.76, 0.76, 0.71],
    gasterTip: -0.04,
    limbs: 0.8,
    wingStubs: false,
  },
  // Her thorax held the flight muscles, her gaster is full of eggs; head and legs are a worker's.
  ant_queen: {
    mesosoma: [1.02 * QUEEN, 1.12 * QUEEN, 1.02 * QUEEN],
    mesosomaAt: [0, 0.02 * QUEEN, -0.03 * QUEEN],
    head: 0.92 * QUEEN,
    headAt: [0, 0.09 * QUEEN, 0.02 * QUEEN],
    headTip: 0.24,
    gaster: [1.2 * QUEEN, 1.16 * QUEEN, 1.04 * QUEEN],
    gasterTip: -0.06,
    limbs: 0.82 * QUEEN,
    wingStubs: true,
  },
};

/** The build of creature `id`, or null: another animal, drawn with its own model. */
export function antBuildOf(id: string): AntBuild | null {
  return id === 'ant_worker' || id === 'ant_queen' ? ANT_BUILDS[id] : null;
}
