import type { SimState } from '../sim/SimState';
import type { GrowthLevel, GrowthNeed } from './GrowthLevels';

type NestFacts = Pick<SimState, 'zones' | 'squads' | 'grounds'>;

/** How much of `need` the colony has now. */
export function haveOf(state: NestFacts, need: GrowthNeed): number {
  switch (need.kind) {
    case 'chamber': {
      let n = 0;
      for (const zone of state.zones?.list ?? []) if (zone.purpose === need.purpose) n++;
      return n;
    }
    case 'guards':
      return state.squads?.guards?.size ?? 0;
    case 'grounds':
      return state.grounds?.chosen == null ? 0 : 1;
  }
}

/** Whether the colony has everything `level` needs. */
export function needsMet(state: NestFacts, level: GrowthLevel): boolean {
  return level.needs.every((need) => haveOf(state, need) >= need.count);
}
