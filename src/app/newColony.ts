import { STARTING_BROOD, STARTING_COLONY } from '@content/balance/colony';
import { STORE_ROOM } from '@content/balance/needs';
import { START_BALANCE } from '@content/balance/start';
import { ANT_NAMES_HU } from '@content/names/antNames';
import type { Colony } from '@domain/colony/Colony';
import { NameGenerator } from '@domain/colony/NameGenerator';
import type { StoreRoom } from '@domain/colony/StoreRoom';
import { startingColony } from '@domain/colony/startingColony';
import { epochMs, mg } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { SpeciesProfile } from '@domain/species/SpeciesProfile';
import type { SeasonClock } from '@domain/time/SeasonClock';
import { type StartKind, startKind } from '@domain/time/startKind';
import { broodZone, type Zone } from '@domain/world/Zone';
import type { GameOptions } from './gameOptions';

/** How a new game starts (M10-09): by the date in the real calendar, else as summer. */
export function startOf(
  state: SimState,
  options: GameOptions,
  season: SeasonClock,
  nowMs: number,
): StartKind | null {
  if (options.resume || !options.byDate || options.workers !== undefined) return null;
  if (state.config.calendar.mode !== 'real') return null;
  return startKind(season.dayOfYear(epochMs(nowMs)));
}

/** A new colony's workers and young, by how it starts. */
function startingPeople(state: SimState, options: ColonyOptions) {
  if (options.kind === 'founding') return { workers: 0, brood: START_BALANCE.foundingBrood };
  if (options.kind === 'small') return START_BALANCE.small;
  const fresh = state.config.nest === 'fresh';
  return {
    workers: options.workers ?? (fresh ? STARTING_COLONY.freshWorkers : STARTING_COLONY.workers),
    // A summer nest's young (M2-09); a debug crowd (`&ants=`, M1-11) starts without them,
    // as the measurements and the tests of the young expect.
    brood: options.workers === undefined ? STARTING_BROOD : [],
  };
}

type ColonyOptions = GameOptions & { readonly kind?: StartKind | null };

/** The starting colony (M1-02): its queen in the brood chamber, named from the game's streams. */
export function newColony(
  state: SimState,
  zones: readonly Zone[],
  species: SpeciesProfile,
  options: ColonyOptions,
  store: StoreRoom,
): Colony {
  const brood = broodZone(zones);
  if (!brood) throw new Error('The starting nest has no brood chamber');
  const colony = startingColony(
    { ...STARTING_COLONY, ...startingPeople(state, options) },
    brood.id,
    state.clock.bioMs,
    new NameGenerator(ANT_NAMES_HU, state.rng.stream('names')),
    state.rng.stream('colony'),
    species,
  );
  // A debug crowd's reserve would not fit in the starting store chamber (M3-02c).
  for (const food of ['sugar', 'protein'] as const) {
    const over = colony.stores.amount(food) - store.capacity(food) * STORE_ROOM.startShare;
    if (over > 0) colony.stores.withdraw(food, mg(over));
  }
  // The queen's name from the new-game dialog (M2-03).
  const queenName = options.queenName?.trim();
  if (queenName) colony.queen?.rename(queenName);
  return colony;
}
