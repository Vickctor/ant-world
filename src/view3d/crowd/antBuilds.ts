import { FILM } from '../gfx/filmLook';
import type { AntBuild } from './antMesh';

/** The queen's length over a worker's proportions (assets-src/recipes/ant_queen.py). */
const QUEEN = 1.784;

type Builds = Readonly<Record<'ant_worker' | 'ant_queen', AntBuild>>;

/** The realistic ants' proportions (MR-03), by the asset whose skeleton and clips they use. */
const REALISTIC: Builds = {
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

/** The film's plates (antSculpt.ts) in the film's proportions (assets-src/cinematic/ant.py). */
const FILMED: Builds = {
  ant_worker: { ...REALISTIC.ant_worker, head: 0.84, gaster: [0.73, 0.73, 0.79] },
  // Of a worker's plates: a thorax as wide as her head, and a long gaster.
  ant_queen: {
    ...REALISTIC.ant_queen,
    mesosoma: [1.36 * QUEEN, 1.3 * QUEEN, 1.08 * QUEEN],
    head: 0.84 * QUEEN,
    gaster: [1.06 * QUEEN, 1.02 * QUEEN, 1.42 * QUEEN],
  },
};

export const ANT_BUILDS: Builds = FILM ? FILMED : REALISTIC;

/** The build of creature `id`, or null: another animal, drawn with its own model. */
export function antBuildOf(id: string): AntBuild | null {
  return id === 'ant_worker' || id === 'ant_queen' ? ANT_BUILDS[id] : null;
}
