import { ColonyController } from '@application/controllers/ColonyController';
import { DebugController } from '@application/controllers/DebugController';
import { SelectionController } from '@application/controllers/SelectionController';
import { SettingsController } from '@application/controllers/SettingsController';
import type { ViewController } from '@application/controllers/ViewController';
import type { SettingsStore } from '@application/ports/SettingsStore';
import { AntCardPresenter } from '@application/presenters/AntCardPresenter';
import { DebugPresenter, type DebugPresenterDeps } from '@application/presenters/DebugPresenter';
import { DirectivesPresenter } from '@application/presenters/DirectivesPresenter';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { SettingsPresenter } from '@application/presenters/SettingsPresenter';
import { ViewPresenter } from '@application/presenters/ViewPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { DAY_BALANCE } from '@content/balance/day';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import type { DebugTools } from './gameOptions';

/** The HUD's controllers and presenters (M2-02b: apart from `GameContainer`). */
export interface Presenters {
  /** Refreshes the presenters at their own rates, frame by frame. */
  readonly scheduler: PresenterScheduler;
  readonly hud: HudPresenter;
  readonly viewPresenter: ViewPresenter;
  readonly selection: SelectionController;
  readonly antCard: AntCardPresenter;
  readonly directives: ColonyController;
  readonly directivesPresenter: DirectivesPresenter;
  readonly settings: SettingsController;
  readonly settingsPresenter: SettingsPresenter;
}

export function assemblePresenters(
  port: SimulationPort,
  views: ViewController,
  settingsStore: SettingsStore | null,
): Presenters {
  const scheduler = new PresenterScheduler();
  const hud = new HudPresenter(port);
  const viewPresenter = new ViewPresenter(views);
  const selection = new SelectionController(port);
  const antCard = new AntCardPresenter(port, selection);
  const directives = new ColonyController(port, DIRECTIVES_BALANCE.marks.defaultRadiusMm);
  const directivesPresenter = new DirectivesPresenter(
    port,
    directives,
    DIRECTIVES_BALANCE.marks.maxMarks,
  );
  const settings = new SettingsController(port, settingsStore);
  const settingsPresenter = new SettingsPresenter(port, settings);
  for (const presenter of [hud, viewPresenter, antCard, directivesPresenter, settingsPresenter]) {
    scheduler.add(presenter);
  }
  return {
    scheduler,
    hud,
    viewPresenter,
    selection,
    antCard,
    directives,
    directivesPresenter,
    settings,
    settingsPresenter,
  };
}

/** The debug panel's controller and presenter (`/?debug`); it refreshes with the others. */
export function assembleDebug(
  inputs: DebugPresenterDeps,
  scheduler: PresenterScheduler,
): DebugTools {
  const presenter = new DebugPresenter(inputs);
  scheduler.add(presenter);
  const controller = new DebugController(
    inputs.port,
    inputs.loop,
    inputs.saves,
    DAY_BALANCE.debug.morningAfterSunriseMin,
  );
  return { controller, presenter };
}
