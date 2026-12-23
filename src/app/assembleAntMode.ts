import { AntModeController } from '@application/controllers/AntModeController';
import { AntModePresenter } from '@application/presenters/AntModePresenter';
import type { SpeedPresenter } from '@application/presenters/SpeedPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { HUD_BALANCE } from '@content/balance/hud';
import type { Presenters } from './assemblePresenters';
import { FOE_RULES } from './foeParts';

export interface AntModeParts {
  readonly controller: AntModeController;
  readonly presenter: AntModePresenter;
}

/** The player in an ant (M9-02): the game plays on at its own speed then. */
export function assembleAntMode(
  port: SimulationPort,
  presenters: Presenters,
  speed: SpeedPresenter,
): AntModeParts {
  const controller = new AntModeController(port, presenters.selection, () => speed.setSpeed(1));
  const presenter = new AntModePresenter(
    port,
    controller,
    HUD_BALANCE.antMode.toldMs,
    FOE_RULES.oddsOf,
  );
  presenters.scheduler.add(presenter);
  return { controller, presenter };
}
