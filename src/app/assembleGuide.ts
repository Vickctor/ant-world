import { GuideController } from '@application/guide/GuideController';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { GameLoop } from '@application/loop/GameLoop';
import { GuidePresenter } from '@application/presenters/GuidePresenter';
import type { Presenters } from './assemblePresenters';

export interface GuideParts {
  readonly controller: GuideController;
  readonly presenter: GuidePresenter;
}

/** The guided introduction (M11-01): it watches the orders, the view, the pick and the speed. */
export function assembleGuide(
  port: LocalSimulationPort,
  presenters: Pick<Presenters, 'settings' | 'viewPresenter' | 'selection' | 'scheduler'>,
  loop: GameLoop,
): GuideParts {
  const { settings, viewPresenter, selection, scheduler } = presenters;
  const controller = new GuideController(settings);
  const presenter = new GuidePresenter(
    port,
    controller,
    {
      view: () => viewPresenter.getSnapshot().active,
      picked: () => selection.selected,
      pace: () => (loop.paused ? 0 : loop.speed),
    },
    settings,
  );
  port.onSend(controller.sent);
  scheduler.add(presenter);
  return { controller, presenter };
}
