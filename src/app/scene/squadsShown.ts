import type { SquadMembersShown } from '@view3d/picking/SquadRings';
import type { SquadsShown } from './GardenLayer';
import { isCalm } from './GardenSigns';

export const NO_SQUADS: SquadsShown = { plan: null, squads: [], selected: null };

/** Which ants have a ring, and whose (MS-05b); none in a fight, they would hide it (MS-09). */
export function membersShown({ squads, selected }: SquadsShown): SquadMembersShown {
  const slotOf = new Map<number, number>();
  for (const squad of squads) {
    if (isCalm(squad)) for (const id of squad.members) slotOf.set(id, squad.slot);
  }
  return { slotOf, selected };
}
