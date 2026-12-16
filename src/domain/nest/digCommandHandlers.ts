import type { CommandOf, RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';

/** What a dig mark may be (content/balance/labor.ts `dig.marks`), in voxels. */
export interface DigMarkRules {
  readonly maxMarks: number;
  /** The largest area one mark may cover. */
  readonly maxAreaVoxels: number;
  /** The rows under the ground's top a mark keeps clear of, so the roof holds. */
  readonly roofVoxels: number;
}

/**
 * Handlers of the player's dig marks (M3-01, ADR-0053): a rectangle of the slice in grid
 * voxels (x across, y up), inside the nest and under its roof, not too big; the marks are dug
 * in the order they were made, and any of them may be taken away.
 */
export function digCommandHandlers(
  rules: DigMarkRules,
): Pick<CommandHandlers, 'MarkDig' | 'ClearDigMark'> {
  return {
    MarkDig: {
      validate: (state, command) => validMark(state, command, rules),
      apply(state, command) {
        const { x0, y0, x1, y1 } = command;
        state.digging?.add(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
      },
    },
    ClearDigMark: {
      validate(state, command) {
        if (!Number.isInteger(command.markId)) return 'invalid-value';
        return state.digging?.byId(command.markId) ? null : 'not-found';
      },
      apply(state, command) {
        state.digging?.remove(command.markId);
      },
    },
  };
}

function validMark(
  state: SimState,
  command: CommandOf<'MarkDig'>,
  rules: DigMarkRules,
): RejectionCode | null {
  const { x0, y0, x1, y1 } = command;
  if (![x0, y0, x1, y1].every(Number.isInteger)) return 'invalid-value';
  const { digging, nest } = state;
  if (!digging || !nest) return 'no-change';
  const top = nest.sy - 1 - rules.roofVoxels;
  const inside = (x: number, y: number) => x >= 0 && x < nest.sx && y >= 0 && y <= top;
  if (!inside(x0, y0) || !inside(x1, y1)) return 'outside-nest';
  const area = (Math.abs(x1 - x0) + 1) * (Math.abs(y1 - y0) + 1);
  if (area > rules.maxAreaVoxels) return 'invalid-value';
  return digging.marks.length >= rules.maxMarks ? 'too-many' : null;
}

/** Where there is no nest to dig (the measurement scene). */
export const NO_DIG_HANDLERS: Pick<CommandHandlers, 'MarkDig' | 'ClearDigMark'> = {
  MarkDig: { validate: () => 'no-change', apply: () => {} },
  ClearDigMark: { validate: () => 'not-found', apply: () => {} },
};
