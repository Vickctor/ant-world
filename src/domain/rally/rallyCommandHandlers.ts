import type { CommandOf, RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import type { RallyCrew } from './RallyCrew';

/** A rally's numbers (content/balance/directives.ts). */
export interface RallyRules {
  /** The circle around the place its ants keep to (mm). */
  readonly radiusMm: number;
  /** It ends by itself after this long (garden ms). */
  readonly lastsMs: number;
}

/**
 * Handlers of the player's rally (MS-05, ADR-0063): so many free ants to a place of the garden
 * or a piece of food. A new call takes the place of the one that runs.
 */
export function rallyCommandHandlers(
  rules: RallyRules,
  garden: { readonly halfMm: number },
  crew: RallyCrew,
): Pick<CommandHandlers, 'CallRally' | 'EndRally'> {
  return {
    CallRally: {
      validate: (state, command) =>
        badCall(command) ?? badPlace(state, command, garden.halfMm) ?? noCrew(state, crew),
      apply(state, command) {
        const ants = crew.pick(state, command.count);
        const item = command.foodId === null ? null : state.food?.byId(command.foodId);
        if (ants.length === 0 || item === undefined) return;
        state.rally?.start({
          x: item?.x ?? command.x,
          z: item?.z ?? command.z,
          radiusMm: rules.radiusMm,
          item: item?.id ?? null,
          untilMs: state.clock.worldMs + rules.lastsMs,
          ants,
          loads: 0,
        });
      },
    },
    EndRally: {
      validate: (state) => (state.rally?.active ? null : 'no-change'),
      apply(state, _command, events) {
        const rally = state.rally;
        if (!rally) return;
        events.emit({ type: 'RallyEnded', reason: 'recalled', loads: rally.loads });
        rally.end();
      },
    },
  };
}

function badCall({ x, z, foodId, count }: CommandOf<'CallRally'>): RejectionCode | null {
  const whole = Number.isInteger(count) && count >= 1;
  const food = foodId === null || Number.isInteger(foodId);
  return whole && food && Number.isFinite(x) && Number.isFinite(z) ? null : 'invalid-value';
}

function badPlace(
  state: SimState,
  { x, z, foodId }: CommandOf<'CallRally'>,
  halfMm: number,
): RejectionCode | null {
  if (Math.abs(x) > halfMm || Math.abs(z) > halfMm) return 'outside-garden';
  const item = foodId === null ? null : (state.food?.byId(foodId) ?? null);
  if (foodId !== null && (!item || item.spoiled || item.eaten)) return 'not-found';
  return state.marks?.covers('avoid', item?.x ?? x, item?.z ?? z) ? 'avoided' : null;
}

function noCrew(state: SimState, crew: RallyCrew): RejectionCode | null {
  if (!state.rally) return 'no-change';
  if (state.rally.sheltering) return 'sheltering';
  return crew.free(state) === 0 ? 'no-free-ants' : null;
}

/** Where there is no colony (the measurement scene): nobody to call. */
export const NO_RALLY_HANDLERS: Pick<CommandHandlers, 'CallRally' | 'EndRally'> = {
  CallRally: { validate: () => 'no-change', apply: () => {} },
  EndRally: { validate: () => 'no-change', apply: () => {} },
};
