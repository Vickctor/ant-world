import type { BrainContext } from '@domain/labor/brain/BrainContext';
import type { ColonyLaborInput } from './colonyLabor';

/** The brain's view of the world, filled in place before every tick. */
export function brainContext(input: ColonyLaborInput): BrainContext {
  return {
    colony: input.colony,
    food: input.food,
    aphids: input.aphids,
    shares: input.shares,
    marks: input.marks,
    squads: null,
    trails: null,
    prey: null,
    sheltering: false,
    outsideShare: 1,
    rally: false,
    digging: false,
    rescuing: false,
    hurry: 1,
    alarmed: false,
    help: null,
    resting: false,
    pace: 1,
    outdoorPace: 1,
    events: { emit: () => {} },
    tick: 0,
    simMs: 0,
    dtMs: 0,
    bioMs: 0,
    dtBio: 0,
  };
}
