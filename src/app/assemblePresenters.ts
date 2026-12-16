import type { CatchUpRun } from '@application/catchup/CatchUpRun';
import { AwayDebugController } from '@application/controllers/AwayDebugController';
import { ChamberController } from '@application/controllers/ChamberController';
import { ColonyController } from '@application/controllers/ColonyController';
import { DebugController } from '@application/controllers/DebugController';
import { DigController } from '@application/controllers/DigController';
import { PreyController } from '@application/controllers/PreyController';
import { SelectionController } from '@application/controllers/SelectionController';
import { SettingsController } from '@application/controllers/SettingsController';
import { SquadController } from '@application/controllers/SquadController';
import type { ViewController } from '@application/controllers/ViewController';
import type { GapPolicy } from '@application/loop/GapPolicy';
import type { TimeKeeper } from '@application/loop/TimeKeeper';
import type { SettingsStore } from '@application/ports/SettingsStore';
import { AlarmPresenter } from '@application/presenters/AlarmPresenter';
import { AntCardPresenter } from '@application/presenters/AntCardPresenter';
import {
  AwayDebugPresenter,
  type AwayDebugSource,
} from '@application/presenters/AwayDebugPresenter';
import { AwaySummaryPresenter } from '@application/presenters/AwaySummaryPresenter';
import { CatchUpPresenter } from '@application/presenters/CatchUpPresenter';
import { ChamberPresenter } from '@application/presenters/ChamberPresenter';
import { ChamberSuggestionPresenter } from '@application/presenters/ChamberSuggestionPresenter';
import { ChroniclePresenter } from '@application/presenters/ChroniclePresenter';
import { ColonyClosingPresenter } from '@application/presenters/ColonyClosingPresenter';
import { DebugPresenter, type DebugPresenterDeps } from '@application/presenters/DebugPresenter';
import { DecisionNotePresenter } from '@application/presenters/DecisionNotePresenter';
import { DeparturesPresenter } from '@application/presenters/DeparturesPresenter';
import { DigPresenter } from '@application/presenters/DigPresenter';
import { DirectivesPresenter } from '@application/presenters/DirectivesPresenter';
import { FavouritesPresenter } from '@application/presenters/FavouritesPresenter';
import { GaugesPresenter } from '@application/presenters/GaugesPresenter';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { LossesDebugPresenter } from '@application/presenters/LossesDebugPresenter';
import { MissionsPresenter } from '@application/presenters/MissionsPresenter';
import { ObservationsPresenter } from '@application/presenters/ObservationsPresenter';
import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { PreyPresenter } from '@application/presenters/PreyPresenter';
import { QueenPresenter } from '@application/presenters/QueenPresenter';
import { SettingsPresenter } from '@application/presenters/SettingsPresenter';
import { SquadPresenter } from '@application/presenters/SquadPresenter';
import { StampNoticePresenter } from '@application/presenters/StampNoticePresenter';
import { StampsPresenter } from '@application/presenters/StampsPresenter';
import { StatsPresenter } from '@application/presenters/StatsPresenter';
import { UpgradesPresenter } from '@application/presenters/UpgradesPresenter';
import type { Refreshable } from '@application/presenters/ViewModelSource';
import { ViewPresenter } from '@application/presenters/ViewPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { COLONY_ROOM } from '@content/balance/colony';
import { DAY_BALANCE } from '@content/balance/day';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { HUD_BALANCE } from '@content/balance/hud';
import { HUNT_BALANCE } from '@content/balance/hunt';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NOTES_BALANCE } from '@content/balance/notes';
import { STAMP_BOOK } from '@content/balance/stamps';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { OBSERVATION_BOOK } from '@content/observations/observationBook';
import { huntOdds } from '@domain/hunt/HuntBalance';
import type { DebugTools } from './gameOptions';

/** The HUD's controllers and presenters (M2-02b: apart from `GameContainer`). */
export interface Presenters {
  /** Refreshes the presenters at their own rates, frame by frame. */
  readonly scheduler: PresenterScheduler;
  readonly hud: HudPresenter;
  readonly viewPresenter: ViewPresenter;
  readonly selection: SelectionController;
  readonly antCard: AntCardPresenter;
  /** The card of the insect the player clicked (MS-08). */
  readonly prey: { readonly controller: PreyController; readonly presenter: PreyPresenter };
  /** The card of the nest chamber the player clicked (M3-02c). */
  readonly chamber: {
    readonly controller: ChamberController;
    readonly presenter: ChamberPresenter;
  };
  readonly directives: ColonyController;
  readonly directivesPresenter: DirectivesPresenter;
  /** The dig tool and the marks dug (M3-01). */
  readonly digging: { readonly controller: DigController; readonly presenter: DigPresenter };
  /** The player's squads (MS-05b). */
  readonly squads: {
    readonly controller: SquadController;
    readonly presenter: SquadPresenter;
    /** The spider's news and the alarm, shown above them (MS-11). */
    readonly alarm: AlarmPresenter;
  };
  /** The upgrades panel (M2-08). */
  readonly upgrades: UpgradesPresenter;
  readonly settings: SettingsController;
  readonly settingsPresenter: SettingsPresenter;
  /** The news of the ants the player knew (M2-03). */
  readonly departures: DeparturesPresenter;
  /** Catching an absence up, while it takes a while (M2-05). */
  readonly catchUp: CatchUpPresenter;
  /**
   * The latest absence's summary, a colony's closing page (M2-06), and the decision notes
   * (M2-06b).
   */
  readonly journal: {
    readonly summary: AwaySummaryPresenter;
    readonly closing: ColonyClosingPresenter;
    /** The field journal's stamps and the card of new ones (M2-07). */
    readonly stamps: StampsPresenter;
    readonly stampNotice: StampNoticePresenter;
    /** The field journal's observations (M2-07b). */
    readonly observations: ObservationsPresenter;
    /** The short missions (MS-22a). */
    readonly missions: MissionsPresenter;
    /** The field journal's chronicle (M2-07c). */
    readonly chronicle: ChroniclePresenter;
    /** The queen's page and the favourites on the colony's card (M2-07d). */
    readonly queen: QueenPresenter;
    readonly favourites: FavouritesPresenter;
    /** The statistics page and the gauges explained (M2-07e). */
    readonly stats: StatsPresenter;
    readonly gauges: GaugesPresenter;
    readonly notes: DecisionNotePresenter;
    /** The line suggesting a new chamber (M3-02d). */
    readonly chamberSuggestion: ChamberSuggestionPresenter;
  };
}

export function assemblePresenters(
  port: SimulationPort,
  views: ViewController,
  platform: { readonly settings?: SettingsStore | null },
  catchUp: { readonly busy: boolean; readonly showing: CatchUpRun | null },
): Presenters {
  const scheduler = new PresenterScheduler();
  const hud = new HudPresenter(port);
  const viewPresenter = new ViewPresenter(views);
  const selection = new SelectionController(port);
  const antCard = new AntCardPresenter(port, selection);
  const chambers = new ChamberController(port);
  const chamberPresenter = new ChamberPresenter(port, chambers);
  const prey = preyCard(port);
  const directives = new ColonyController(port, DIRECTIVES_BALANCE.marks.defaultRadiusMm);
  const settings = new SettingsController(port, platform.settings ?? null);
  const directivesPresenter = new DirectivesPresenter(port, directives, settings, {
    maxMarks: DIRECTIVES_BALANCE.marks.maxMarks,
    fillingFrom: COLONY_ROOM.fillingFrom,
  });
  const dig = new DigController(port, LABOR_BALANCE.dig.chambers.radii);
  const digPresenter = new DigPresenter(port, dig, LABOR_BALANCE.dig.marks.maxMarks);
  const squads = squadPresenters(port);
  oneToolAtATime(directives, dig, squads.controller);
  const settingsPresenter = new SettingsPresenter(port, settings);
  const departures = new DeparturesPresenter(port, HUD_BALANCE.departureNotice);
  const upgrades = new UpgradesPresenter(port);
  const journal = journalPresenters(port, catchUp, departures, settings);
  const catchUpPresenter = new CatchUpPresenter(catchUp);
  const screen: readonly Refreshable[] = [
    ...[hud, viewPresenter, antCard, directivesPresenter, digPresenter, upgrades],
    ...[settingsPresenter, chamberPresenter, squads.presenter, squads.alarm, prey.presenter],
  ];
  for (const presenter of [...screen, departures, ...Object.values(journal), catchUpPresenter]) {
    scheduler.add(presenter);
  }
  return {
    scheduler,
    hud,
    viewPresenter,
    selection,
    antCard,
    chamber: { controller: chambers, presenter: chamberPresenter },
    prey,
    directives,
    directivesPresenter,
    digging: { controller: dig, presenter: digPresenter },
    squads,
    upgrades,
    settings,
    settingsPresenter,
    departures,
    catchUp: catchUpPresenter,
    journal,
  };
}

/** The card of the garden's living insects (MS-08). */
function preyCard(port: SimulationPort): Presenters['prey'] {
  const controller = new PreyController();
  return { controller, presenter: new PreyPresenter(port, controller) };
}

/** The journal's pages (M2-06) and its decision notes (M2-06b). */
function journalPresenters(
  port: SimulationPort,
  catchUp: { readonly busy: boolean },
  departures: DeparturesPresenter,
  settings: SettingsController,
): Presenters['journal'] {
  const summary = new AwaySummaryPresenter(port, catchUp, departures);
  const { showMs, gapMs, rain, protein, waste } = NOTES_BALANCE;
  const quiet = quietOf(catchUp, summary, settings);
  const notes = new DecisionNotePresenter(
    port,
    { rain, protein, waste, shelter: WEATHER_BALANCE.shelter },
    { showMs, gapMs },
    quiet,
  );
  const stamps = new StampsPresenter(port, STAMP_BOOK);
  const stampNotice = new StampNoticePresenter(port, HUD_BALANCE.stampNotice.showMs, quiet);
  const observations = new ObservationsPresenter(port, OBSERVATION_BOOK.length);
  const missions = new MissionsPresenter(port);
  const chronicle = new ChroniclePresenter(port);
  const queen = new QueenPresenter(port);
  const favourites = new FavouritesPresenter(port);
  const stats = new StatsPresenter(port);
  const gauges = new GaugesPresenter(port);
  const closing = new ColonyClosingPresenter(port);
  const { clearsBelow } = HUD_BALANCE.chamberSuggestion;
  const { maxMarks } = LABOR_BALANCE.dig.marks;
  const chamberSuggestion = new ChamberSuggestionPresenter(port, { clearsBelow, maxMarks }, quiet);
  return {
    summary,
    closing,
    notes,
    stamps,
    stampNotice,
    observations,
    missions,
    chronicle,
    queen,
    favourites,
    stats,
    gauges,
    chamberSuggestion,
  };
}

/** When the news keep still: not while an absence is caught up, nor over its summary. */
function quietOf(
  catchUp: { readonly busy: boolean },
  summary: AwaySummaryPresenter,
  settings: SettingsController,
) {
  return {
    get notesOn() {
      return settings.notesOn;
    },
    get busy() {
      return catchUp.busy || summary.getSnapshot().open;
    },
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

/**
 * Planning or commanding a squad puts the marks' and the chamber tool away, and the other way:
 * a click on the garden means one thing.
 */
function oneToolAtATime(
  directives: ColonyController,
  dig: DigController,
  squads: SquadController,
): void {
  squads.onChange(() => {
    if (!squads.armed && squads.selected === null) return;
    directives.arm(null);
    dig.arm(null);
  });
  directives.onChange(() => directives.tool && squads.putAway());
  dig.onChange(() => dig.armed && squads.putAway());
}

/** The squads' panel, with the spider's news and the alarm above it (MS-05b, MS-11). */
function squadPresenters(port: SimulationPort): Presenters['squads'] {
  const { toldMs } = HUD_BALANCE.squadEnded;
  const controller = new SquadController(port, DIRECTIVES_BALANCE.squads);
  const presenter = new SquadPresenter(port, controller, {
    most: DIRECTIVES_BALANCE.squads.most,
    toldMs,
    oddsOf: (kind, ants) => huntOdds(kind, ants, HUNT_BALANCE),
  });
  return { controller, presenter, alarm: new AlarmPresenter(port, toldMs) };
}
