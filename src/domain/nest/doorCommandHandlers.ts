import type { RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import type { NestArchitect } from './NestArchitect';
import { isDoorMark, type NestDoors } from './NestDoors';

type DoorCommands = Pick<CommandHandlers, 'MarkEntrance'>;

/**
 * The player marks a second way out of the nest (M8-04, ADR-0148) at a column of the slice; it
 * is dug like any mark, in turn. `free`: whether an ant can stand at (x, z) in the garden.
 */
export function doorCommandHandlers(
  architect: NestArchitect,
  free: (x: number, z: number) => boolean,
): DoorCommands {
  return {
    MarkEntrance: {
      validate: (state, { x }) => badDoor(state, architect, free, x),
      apply({ works, digging }, { x }) {
        const box = works?.doors.box(x);
        if (box) digging?.add(box.x0, box.y0, box.x1, box.y1);
      },
    },
  };
}

function badDoor(
  { works, digging }: SimState,
  architect: NestArchitect,
  free: (x: number, z: number) => boolean,
  x: number,
): RejectionCode | null {
  if (!Number.isInteger(x)) return 'invalid-value';
  if (!works || !digging) return 'no-change';
  const { doors } = works;
  const { rules, first } = doors;
  if (doors.second || digging.marks.some((mark) => isDoorMark(mark, rules.heightVoxels))) {
    return 'no-change';
  }
  if (x < rules.marginVoxels || x >= rules.widthVoxels - rules.marginVoxels) return 'outside-nest';
  if (Math.abs(x - rules.firstXVoxel) < rules.apartVoxels) return 'near-entrance';
  const gardenX = doors.gardenX(x);
  if (!free(gardenX, first.z)) return 'outside-garden';
  const { clearMm } = works.rules.depots;
  if (works.depots.some(({ ring }) => Math.hypot(ring.x - gardenX, ring.z - first.z) < clearMm)) {
    return 'too-close';
  }
  return architect.checkShaft(digging, doors.box(x), wayIn(doors, x));
}

/** The shaft's foot, which the way from the nearest hollow comes to. */
function wayIn(doors: NestDoors, x: number): { readonly x: number; readonly y: number } {
  return { x, y: doors.box(x).y0 };
}

/** Where there is no nest to dig (the measurement scene, tests). */
export const NO_DOOR_HANDLERS: DoorCommands = {
  MarkEntrance: { validate: () => 'no-change', apply: () => {} },
};
