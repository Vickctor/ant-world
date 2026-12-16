import { FoeController } from '@application/controllers/FoeController';
import type { PreyController } from '@application/controllers/PreyController';
import type { SquadController } from '@application/controllers/SquadController';
import { FoePresenter } from '@application/presenters/FoePresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { HUNT_BALANCE } from '@content/balance/hunt';
import { antsForGoodOdds, type FoeRank, huntOdds } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';

export interface FoeParts {
  readonly controller: FoeController;
  readonly presenter: FoePresenter;
}

export const rankOf = (kind: PreyKind): FoeRank => HUNT_BALANCE.kinds[kind].rank;

/** The signs over the garden's insects: how tough they are, and a squad's chances (ADR-0072). */
export function foeParts(
  port: SimulationPort,
  picked: PreyController,
  squads: SquadController,
): FoeParts {
  const controller = new FoeController();
  const presenter = new FoePresenter(port, controller, picked, squads, {
    rankOf,
    oddsOf: (kind, ants) => huntOdds(kind, ants, HUNT_BALANCE),
    antsForGoodOdds: (kind) => antsForGoodOdds(kind, HUNT_BALANCE),
  });
  return { controller, presenter };
}
