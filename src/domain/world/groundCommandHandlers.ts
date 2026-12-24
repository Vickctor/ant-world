import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import type { ForageGrounds } from './ForageGrounds';
import type { ForestRegions } from './ForestRegions';

/**
 * Whether the colony knows `area` (MJ-01): an ant has been to some part of it. The 2 m forest
 * round the nest is always known.
 */
export function knownArea(
  grounds: ForageGrounds,
  regions: ForestRegions | null,
  area: number,
): boolean {
  if (area === grounds.home) return true;
  if (!regions) return false;
  const quarter = grounds.balance.areaMm / 4;
  const x = grounds.middleX(area);
  const z = grounds.middleZ(area);
  for (const dx of [-quarter, quarter]) {
    for (const dz of [-quarter, quarter]) {
      if (regions.explored(regions.regionAt(x + dx, z + dz))) return true;
    }
  }
  return false;
}

function known(state: SimState, area: number): boolean {
  const { grounds, sight } = state;
  return grounds !== null && knownArea(grounds, sight?.far ?? null, area);
}

/** The player sends the gatherers to an area the colony knows (MJ-01). */
export const GROUND_COMMAND_HANDLERS: Pick<CommandHandlers, 'ChooseGrounds'> = {
  ChooseGrounds: {
    validate(state, { area }) {
      const { grounds } = state;
      if (!grounds) return 'no-change';
      if (area === null) return grounds.chosen === null ? 'no-change' : null;
      if (!Number.isInteger(area) || area < 0 || area >= grounds.count) return 'invalid-value';
      if (area === (grounds.chosen ?? grounds.home)) return 'no-change';
      return known(state, area) ? null : 'not-found';
    },
    apply(state, { area }) {
      state.grounds?.choose(area);
    },
  },
};
