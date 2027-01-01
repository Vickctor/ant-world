import type { StoreRoom } from '../colony/StoreRoom';
import type { RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { STORE_KEEPS, type StoreKeeps } from '../world/Zone';

/**
 * What a store chamber keeps (M8-25b, ADR-0181): both foods or one of them. The last chamber
 * that keeps a food cannot give it up: the colony would have nowhere to put it.
 */
export function storeCommandHandlers(room: StoreRoom): Pick<CommandHandlers, 'SetStoreKeeps'> {
  return {
    SetStoreKeeps: {
      validate: (state, { zone, keeps }) => badKeeps(state, room, zone, keeps),
      apply({ colony, zones }, { zone: id, keeps }) {
        const zone = zones?.list[id];
        if (colony && zone) zones.setKeeps(id, keeps, room.leavingFor(colony.stores, zone, keeps));
      },
    },
  };
}

function badKeeps(
  { colony, zones }: SimState,
  room: StoreRoom,
  id: number,
  keeps: StoreKeeps,
): RejectionCode | null {
  if (!STORE_KEEPS.includes(keeps)) return 'invalid-value';
  const zone = zones?.list[id];
  if (!colony || zone?.purpose !== 'store') return 'not-found';
  // It is being made into something else (M8-23).
  if (zone.turning) return 'emptying';
  if ((zone.keeps ?? 'mixed') === keeps) return 'no-change';
  const dropped = keeps === 'mixed' ? null : keeps === 'sugar' ? 'protein' : 'sugar';
  return dropped && room.onlyOne(zone, dropped) ? 'last-room' : null;
}

/** Where there is no nest (the measurement scene). */
export const NO_STORE_HANDLERS: Pick<CommandHandlers, 'SetStoreKeeps' | 'TurnChamber'> = {
  TurnChamber: { validate: () => 'not-found', apply: () => {} },
  SetStoreKeeps: { validate: () => 'not-found', apply: () => {} },
};
