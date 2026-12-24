import type { RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import type { SquadRecruits } from '../squad/SquadRecruits';
import { type TrailShape, trailPath } from './trailPath';

export interface TrailRules extends TrailShape {
  /** The most trails at a time. */
  readonly most: number;
  /** The most points a drawn line may have. */
  readonly mostDrawn: number;
}

/** Where trails go: from the entrance, inside the patch (mm). */
export interface TrailGarden {
  readonly halfMm: number;
  readonly entrance: { readonly x: number; readonly z: number };
  /** The place itself, or the nearest on the shore when it is in the water (M9-01e). */
  dry?(x: number, z: number): { readonly x: number; readonly z: number };
}

type TrailCommands = Pick<CommandHandlers, 'DrawTrail' | 'ClearTrail' | 'CoverTrail'>;

/**
 * Handlers of the player's pheromone trails (MS-06, ADR-0070): drawing one from the nest
 * entrance, for free ants to lay, and clearing one.
 */
export function trailCommandHandlers(
  rules: TrailRules,
  garden: TrailGarden,
  recruits: SquadRecruits,
): TrailCommands {
  return {
    DrawTrail: {
      validate: (state, { points }) =>
        badLine(points, rules, garden) ?? noTrail(state, points, rules, recruits),
      apply(state, { points }) {
        const { trails } = state;
        const slot = trails?.freeSlot(rules.most) ?? null;
        const path = trailPath(garden.entrance, points, rules);
        if (trails && slot !== null && path) trails.draw(slot, dryLine(path, garden));
      },
    },
    CoverTrail: {
      validate(state, { slot }) {
        const trail = state.trails?.bySlot(slot);
        if (!trail) return 'not-found';
        return trail.laid && !trail.roof ? null : 'no-change';
      },
      apply(state, { slot }) {
        state.trails?.bySlot(slot)?.cover();
      },
    },
    ClearTrail: {
      validate: (state, { slot }) => (state.trails?.bySlot(slot) ? null : 'not-found'),
      apply(state, { slot }, events) {
        const trail = state.trails?.bySlot(slot);
        if (!trail) return;
        state.trails?.end(trail);
        events.emit({ type: 'TrailEnded', slot, reason: 'cleared' });
      },
    },
  };
}

/** The line with its points in the water moved to the shore. */
function dryLine(path: readonly number[], garden: TrailGarden): readonly number[] {
  if (!garden.dry) return path;
  const line: number[] = [];
  for (let k = 0; k + 1 < path.length; k += 2) {
    const { x, z } = garden.dry(path[k] ?? 0, path[k + 1] ?? 0);
    line.push(x, z);
  }
  return line;
}

function badLine(
  points: readonly number[],
  rules: TrailRules,
  { halfMm, entrance }: TrailGarden,
): RejectionCode | null {
  if (!Array.isArray(points) || points.length % 2 !== 0) return 'invalid-value';
  if (points.length > 2 * rules.mostDrawn || !points.every(Number.isFinite)) return 'invalid-value';
  if (points.some((at) => Math.abs(at) > halfMm)) return 'outside-garden';
  return trailPath(entrance, points, rules) ? null : 'invalid-value';
}

function noTrail(
  state: SimState,
  points: readonly number[],
  { most }: TrailRules,
  recruits: SquadRecruits,
): RejectionCode | null {
  if (!state.trails) return 'no-change';
  if (state.trails.freeSlot(most) === null) return 'too-many';
  const [x = 0, z = 0] = points.slice(-2);
  if (state.marks?.covers('avoid', x, z)) return 'avoided';
  return recruits.free(state) === 0 ? 'no-free-ants' : null;
}

/** Where there is no colony (the measurement scene): nobody to lay one. */
export const NO_TRAIL_HANDLERS: TrailCommands = {
  DrawTrail: { validate: () => 'no-change', apply: () => {} },
  ClearTrail: { validate: () => 'not-found', apply: () => {} },
  CoverTrail: { validate: () => 'not-found', apply: () => {} },
};
