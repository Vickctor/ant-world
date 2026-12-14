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
  readonly entrance: { readonly x: number; readonly z: number };
}

/**
 * Handlers of the garden's marks (M1-08, ADR-0026). An avoid mark keeps clear of the
 * entrance, so the colony is never shut in; a gather mark may go anywhere in the patch.
 */
export function markCommandHandlers(
  rules: MarkRules,
  garden: MarkGarden,
): Pick<CommandHandlers, 'MarkSurface' | 'ClearMark'> {
  const [smallest, largest] = rules.radiusMm;
  return {
    MarkSurface: {
      // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
      validate(state, command) {
        const { kind, x, z, radiusMm } = command;
        if (!isMarkKind(kind) || !Number.isFinite(x) || !Number.isFinite(z)) {
          return 'invalid-value';
        }
        if (!(radiusMm >= smallest && radiusMm <= largest)) return 'invalid-value';
        const marks = state.marks;
        if (!marks) return 'no-change';
        if (Math.abs(x) > garden.halfMm || Math.abs(z) > garden.halfMm) return 'outside-garden';
        const { x: ex, z: ez } = garden.entrance;
        if (kind === 'avoid' && Math.hypot(x - ex, z - ez) - radiusMm < rules.entranceClearMm) {
          return 'near-entrance';
        }
        return marks.marks.length >= rules.maxMarks ? 'too-many' : null;
      },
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

/** Where there is no garden (the measurement scene): nothing to mark. */
export const NO_GARDEN_MARK_HANDLERS: Pick<CommandHandlers, 'MarkSurface' | 'ClearMark'> = {
  MarkSurface: { validate: () => 'no-change', apply: () => {} },
  ClearMark: { validate: () => 'not-found', apply: () => {} },
};
