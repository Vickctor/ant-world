import type { CommandOf, RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import { isMarkKind } from './MarkRegistry';

/** What a mark may be (content/balance/directives.ts). */
export interface MarkRules {
  readonly radiusMm: readonly [number, number];
  readonly maxMarks: number;
  readonly entranceClearMm: number;
}

/** Where marks may go: inside the patch, an avoid mark not near the entrance (mm). */
export interface MarkGarden {
  readonly halfMm: number;
  /** A gather mark may lie this far out: the 20 m forest's too, known or not (M8-28). */
  readonly gatherHalfMm?: number;
  readonly entrance: { readonly x: number; readonly z: number };
}

/**
 * Handlers of the garden's marks (M1-08, ADR-0026). An avoid mark keeps clear of the
 * entrance, so the colony is never shut in; a gather mark may go anywhere, in the 20 m forest too.
 */
export function markCommandHandlers(
  rules: MarkRules,
  garden: MarkGarden,
): Pick<CommandHandlers, 'MarkSurface' | 'ClearMark'> {
  return {
    MarkSurface: {
      validate: (state, command) =>
        badMark(command, rules) ??
        (state.marks ? null : 'no-change') ??
        badPlace(command, rules, garden) ??
        ((state.marks?.marks.length ?? 0) >= rules.maxMarks ? 'too-many' : null),
      apply(state, command) {
        state.marks?.add(command.kind, command.x, command.z, command.radiusMm);
      },
    },
    ClearMark: {
      validate(state, command) {
        if (!Number.isInteger(command.markId)) return 'invalid-value';
        return state.marks?.byId(command.markId) ? null : 'not-found';
      },
      apply(state, command) {
        state.marks?.remove(command.markId);
      },
    },
  };
}

type Mark = CommandOf<'MarkSurface'>;

function badMark({ kind, x, z, radiusMm }: Mark, rules: MarkRules): RejectionCode | null {
  const [smallest, largest] = rules.radiusMm;
  if (!isMarkKind(kind) || !Number.isFinite(x) || !Number.isFinite(z)) return 'invalid-value';
  return radiusMm >= smallest && radiusMm <= largest ? null : 'invalid-value';
}

function badPlace(
  { kind, x, z, radiusMm }: Mark,
  { entranceClearMm }: MarkRules,
  { halfMm, gatherHalfMm = halfMm, entrance }: MarkGarden,
): RejectionCode | null {
  const half = kind === 'gather' ? gatherHalfMm : halfMm;
  if (Math.abs(x) > half || Math.abs(z) > half) return 'outside-garden';
  const clear = Math.hypot(x - entrance.x, z - entrance.z) - radiusMm;
  return kind === 'avoid' && clear < entranceClearMm ? 'near-entrance' : null;
}

/** Where there is no garden (the measurement scene): nothing to mark. */
export const NO_GARDEN_MARK_HANDLERS: Pick<CommandHandlers, 'MarkSurface' | 'ClearMark'> = {
  MarkSurface: { validate: () => 'no-change', apply: () => {} },
  ClearMark: { validate: () => 'not-found', apply: () => {} },
};
