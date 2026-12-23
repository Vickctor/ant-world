import type { RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';

type GuardCommands = Pick<CommandHandlers, 'PlacePost' | 'RemovePost'>;

/** Where posts go (mm). */
export interface GuardGarden {
  readonly halfMm: number;
  /** The place itself, or the nearest on the shore when it is in the water (M9-01e). */
  dry?(x: number, z: number): { readonly x: number; readonly z: number };
}

/**
 * Handlers of the guard posts (MS-10, ADR-0071): marking one in the garden and taking it away.
 * How many guards there are is the split's business (`AssignWorkers`).
 */
export function guardCommandHandlers(garden: GuardGarden): GuardCommands {
  return {
    PlacePost: {
      validate: (state, { x, z }) => badPlace(state, x, z, garden.halfMm) ?? noPost(state),
      apply(state, { x, z }) {
        const guards = state.squads?.guards;
        const slot = guards?.freeSlot() ?? null;
        const at = garden.dry?.(x, z) ?? { x, z };
        if (guards && slot !== null) guards.mark(slot, at.x, at.z);
      },
    },
    RemovePost: {
      validate: (state, { slot }) =>
        slot > 0 && state.squads?.guards?.bySlot(slot) ? null : 'not-found',
      apply(state, { slot }) {
        // Its guards are free ants for now; the `GuardSystem` posts as many anew.
        state.squads?.guards?.remove(slot);
      },
    },
  };
}

function badPlace(state: SimState, x: number, z: number, halfMm: number): RejectionCode | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 'invalid-value';
  if (Math.abs(x) > halfMm || Math.abs(z) > halfMm) return 'outside-garden';
  return state.marks?.covers('avoid', x, z) ? 'avoided' : null;
}

function noPost(state: SimState): RejectionCode | null {
  const guards = state.squads?.guards;
  if (!guards) return 'no-change';
  return guards.freeSlot() === null ? 'too-many' : null;
}

/** Where there is no colony (the measurement scene): nobody to stand guard. */
export const NO_GUARD_HANDLERS: GuardCommands = {
  PlacePost: { validate: () => 'no-change', apply: () => {} },
  RemovePost: { validate: () => 'not-found', apply: () => {} },
};
