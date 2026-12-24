import { NO_DOOR_HANDLERS } from '../nest/doorCommandHandlers';
import { isDoorMark } from '../nest/NestDoors';
import type { RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { depotFoodId } from './DepotStore';

type WorksCommands = Pick<CommandHandlers, 'BuildRampart' | 'PlaceDepot' | 'RemoveDepot'>;

/** Where depots go (mm). */
export interface WorksGarden {
  readonly halfMm: number;
  readonly entrance: { readonly x: number; readonly z: number };
  /** The place itself, or the nearest on the shore when it is in the water. */
  dry(x: number, z: number): { readonly x: number; readonly z: number };
}

/** The player has the rampart built, and marks and gives up the depots (M8-03, ADR-0147). */
export function worksCommandHandlers(garden: WorksGarden): WorksCommands {
  return {
    BuildRampart: {
      validate: ({ works }) => (works && !works.rampart ? null : 'no-change'),
      apply: ({ works }) => works?.buildRampart(),
    },
    PlaceDepot: {
      validate: (state, { x, z }) => badPlace(state, garden, x, z),
      apply({ works }, { x, z }) {
        const slot = works?.freeSlot() ?? null;
        const at = garden.dry(x, z);
        if (slot !== null) works?.place(slot, at.x, at.z);
      },
    },
    RemoveDepot: {
      validate: ({ works }, { slot }) => (works?.depot(slot) ? null : 'not-found'),
      apply({ works, food }, { slot }) {
        // What lies there is lost with it.
        works?.remove(slot);
        food?.removeById(depotFoodId(slot));
      },
    },
  };
}

function badPlace(
  state: SimState,
  { halfMm }: WorksGarden,
  x: number,
  z: number,
): RejectionCode | null {
  const { works, marks } = state;
  if (!works) return 'no-change';
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 'invalid-value';
  if (Math.abs(x) > halfMm || Math.abs(z) > halfMm) return 'outside-garden';
  if (marks?.covers('avoid', x, z)) return 'avoided';
  if (works.freeSlot() === null) return 'too-many';
  const { clearMm } = works.rules.depots;
  const near = (at: { x: number; z: number }) => Math.hypot(at.x - x, at.z - z) < clearMm;
  return waysOut(state).some(near) || works.depots.some(({ ring }) => near(ring))
    ? 'too-close'
    : null;
}

/** Where the nest's ways out are in the garden, the one marked to be dug among them (M8-04). */
function waysOut({ works, digging }: SimState): { readonly x: number; readonly z: number }[] {
  if (!works) return [];
  const { doors } = works;
  const marked = (digging?.marks ?? []).filter((mark) =>
    isDoorMark(mark, doors.rules.heightVoxels),
  );
  const { z } = doors.first;
  return [...doors.list, ...marked.map(({ x0, x1 }) => ({ x: doors.gardenX((x0 + x1) / 2), z }))];
}

/** Where there is no colony (the measurement scene, tests): nobody to build or dig a way out. */
export const NO_WORKS_HANDLERS: WorksCommands & typeof NO_DOOR_HANDLERS = {
  ...NO_DOOR_HANDLERS,
  BuildRampart: { validate: () => 'no-change', apply: () => {} },
  PlaceDepot: { validate: () => 'no-change', apply: () => {} },
  RemoveDepot: { validate: () => 'not-found', apply: () => {} },
};
