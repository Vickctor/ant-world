import { AwayDebugController } from '@application/controllers/AwayDebugController';
import { ColonyController } from '@application/controllers/ColonyController';
import { DebugController } from '@application/controllers/DebugController';
import { SelectionController } from '@application/controllers/SelectionController';
import { SettingsController } from '@application/controllers/SettingsController';
import type { ViewController } from '@application/controllers/ViewController';
import type { GapPolicy } from '@application/loop/GapPolicy';
import type { TimeKeeper } from '@application/loop/TimeKeeper';
import type { SettingsStore } from '@application/ports/SettingsStore';
import { AntCardPresenter } from '@application/presenters/AntCardPresenter';
import {
  AwayDebugPresenter,
  type AwayDebugSource,
} from '@application/presenters/AwayDebugPresenter';
import { DebugPresenter, type DebugPresenterDeps } from '@application/presenters/DebugPresenter';
import { DeparturesPresenter } from '@application/presenters/DeparturesPresenter';
import { DirectivesPresenter } from '@application/presenters/DirectivesPresenter';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { LossesDebugPresenter } from '@application/presenters/LossesDebugPresenter';
import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { SettingsPresenter } from '@application/presenters/SettingsPresenter';
import { ViewPresenter } from '@application/presenters/ViewPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { DAY_BALANCE } from '@content/balance/day';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { HUD_BALANCE } from '@content/balance/hud';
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
  /** The news of the ants the player knew (M2-03). */
  readonly departures: DeparturesPresenter;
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
  const departures = new DeparturesPresenter(port, HUD_BALANCE.departureNotice);
  for (const presenter of [
    hud,
    viewPresenter,
    antCard,
    directivesPresenter,
    settingsPresenter,
    departures,
  ]) {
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
    departures,
  };
}

/** What the debug panel shows of the absences (M2-05). */
export interface AwayDebugInputs {
  readonly time: TimeKeeper;
  readonly gaps: AwayDebugSource['gaps'] & GapPolicy;
  readonly journal: AwayDebugSource['journal'];
}

/** The debug panel's controller and presenter (`/?debug`); it refreshes with the others. */
export function assembleDebug(
  inputs: DebugPresenterDeps,
  away: AwayDebugInputs,
  scheduler: PresenterScheduler,
  selection: SelectionController,
): DebugTools {
  const presenter = new DebugPresenter(inputs);
  scheduler.add(presenter);
  const losses = new LossesDebugPresenter(inputs.port, selection);
  scheduler.add(losses);
  const awayPresenter = new AwayDebugPresenter(away);
  scheduler.add(awayPresenter);
  const controller = new DebugController(
    inputs.port,
    inputs.loop,
    inputs.saves,
    DAY_BALANCE.debug.morningAfterSunriseMin,
  );
  return {
    controller,
    presenter,
    losses,
    away: {
      controller: new AwayDebugController(away.time, away.gaps),
      presenter: awayPresenter,
    },
  };
}
