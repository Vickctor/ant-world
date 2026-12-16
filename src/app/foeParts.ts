import { FoeController } from '@application/controllers/FoeController';
import type { PreyController } from '@application/controllers/PreyController';
import type { SquadController } from '@application/controllers/SquadController';
import { FoePresenter } from '@application/presenters/FoePresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { HUNT_BALANCE } from '@content/balance/hunt';
import { antsForGoodOdds, type FoeRank, type HuntOdds, huntOdds } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';

export interface FoeParts {
  readonly controller: FoeController;
  readonly presenter: FoePresenter;
}

/** How the insects are judged as opponents, for their card and their signs. */
export const FOE_RULES = {
  rankOf: (kind: PreyKind): FoeRank => HUNT_BALANCE.kinds[kind].rank,
  oddsOf: (kind: PreyKind, ants: number): HuntOdds => huntOdds(kind, ants, HUNT_BALANCE),
  antsForGoodOdds: (kind: PreyKind): number => antsForGoodOdds(kind, HUNT_BALANCE),
};

/** The signs over the garden's insects: how tough they are, and a squad's chances (ADR-0072). */
export function foeParts(
  port: SimulationPort,
  picked: PreyController,
  squads: SquadController,
): FoeParts {
  const controller = new FoeController();
  const presenter = new FoePresenter(port, controller, picked, squads, FOE_RULES);
  return { controller, presenter };
}
