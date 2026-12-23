import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { EventSink } from '../core/DomainEvent';
import type { ColonyProjects } from '../projects/ColonyProjects';
import { atLevel } from '../projects/Upgrade';
import { APHID_SOURCE } from './AphidMove';

/** The plant whose aphids get the barn: the garden's first colony. */
export const BARN_PLANT = APHID_SOURCE;

const BARN = UPGRADE_BALANCE.upgrades.aphidBarn;

/**
 * The aphid barn (M3-02b, ADR-0057): a shell of soil pellets the tenders build round the aphids
 * on the stalk, one pellet a trip. Live a tender takes it along on its way out
 * (`BarnBuilding`), away the tenders' trips are counted (`AwayWork`); both put it on through
 * `addBarnSoil`. Its progress is how much of the shell stands, and it shelters that much.
 */
export function barnWantsSoil(projects: ColonyProjects): boolean {
  return projects.building === 'aphidBarn' && !projects.done('aphidBarn');
}

/** The tenders put `pellets` on the shell; tells when that finished it. */
export function addBarnSoil(projects: ColonyProjects, pellets: number, events: EventSink): void {
  if (!barnWantsSoil(projects)) return;
  if (projects.advance(pellets / BARN.pellets)) {
    events.emit({ type: 'UpgradeDone', upgrade: 'aphidBarn' });
  }
}

/**
 * How much of the shell stands round plant `plant`'s aphids, 0 … 1. The first colony's is built
 * pellet by pellet; once it stands, every colony has its own (M10-05, a simplification).
 */
export function barnShare(projects: ColonyProjects | null, plant: number): number {
  if (!projects) return 0;
  if (plant === BARN_PLANT) return projects.builtOf('aphidBarn');
  return projects.done('aphidBarn') ? 1 : 0;
}

/** The share of the rain's loss that still reaches aphids under `share` of the shell. */
export function rainUnderBarn(share: number): number {
  return 1 - BARN.shelter * share;
}

/**
 * How many times as much honeydew aphids give under `share` of the shell, the barn at `level`
 * (its second level, M5-04, gives more; a shell going up counts as the first).
 */
export function honeydewUnderBarn(share: number, level: number): number {
  return 1 + atLevel(BARN.honeydewGain, Math.max(1, level), 0) * share;
}
