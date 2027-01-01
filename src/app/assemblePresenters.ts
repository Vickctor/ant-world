import type { CatchUpRun } from '@application/catchup/CatchUpRun';
import { AwayDebugController } from '@application/controllers/AwayDebugController';
import { ChamberController } from '@application/controllers/ChamberController';
import { ColonyController } from '@application/controllers/ColonyController';
import { DebugController } from '@application/controllers/DebugController';
import { DigController, type ShaftAt } from '@application/controllers/DigController';
import { GuardController } from '@application/controllers/GuardController';
import { oneToolAtATime } from '@application/controllers/oneToolAtATime';
import { PreyController } from '@application/controllers/PreyController';
import { SelectionController } from '@application/controllers/SelectionController';
import { SettingsController } from '@application/controllers/SettingsController';
import { SquadController } from '@application/controllers/SquadController';
import { TrailController } from '@application/controllers/TrailController';
import type { ViewController } from '@application/controllers/ViewController';
import { WorksController } from '@application/controllers/WorksController';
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
import { EntrancePresenter } from '@application/presenters/EntrancePresenter';
import { FavouritesPresenter } from '@application/presenters/FavouritesPresenter';
import { GaugesPresenter } from '@application/presenters/GaugesPresenter';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { LossesDebugPresenter } from '@application/presenters/LossesDebugPresenter';
import { MissionsPresenter } from '@application/presenters/MissionsPresenter';
import { NestPresenter } from '@application/presenters/NestPresenter';
import { ObservationsPresenter } from '@application/presenters/ObservationsPresenter';
import { PostPresenter } from '@application/presenters/PostPresenter';
import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { PreyPresenter } from '@application/presenters/PreyPresenter';
import { QueenPresenter } from '@application/presenters/QueenPresenter';
import { SeasonNewsPresenter } from '@application/presenters/SeasonNewsPresenter';
import { SettingsPresenter } from '@application/presenters/SettingsPresenter';
import { SquadPresenter } from '@application/presenters/SquadPresenter';
import { StampNoticePresenter } from '@application/presenters/StampNoticePresenter';
import { StampsPresenter } from '@application/presenters/StampsPresenter';
import { StatsPresenter } from '@application/presenters/StatsPresenter';
import { TrailPresenter } from '@application/presenters/TrailPresenter';
import { UpgradesPresenter } from '@application/presenters/UpgradesPresenter';
import type { Refreshable } from '@application/presenters/ViewModelSource';
import { ViewPresenter } from '@application/presenters/ViewPresenter';
import { WorksPresenter } from '@application/presenters/WorksPresenter';
import { YearPresenter } from '@application/presenters/YearPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { COLONY_ROOM } from '@content/balance/colony';
import { DAY_BALANCE } from '@content/balance/day';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { HUD_BALANCE } from '@content/balance/hud';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NOTES_BALANCE } from '@content/balance/notes';
import { STAMP_BOOK } from '@content/balance/stamps';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { WORKS_BALANCE } from '@content/balance/works';
import { FOREST } from '@content/blueprints/forest';
import { OBSERVATION_BOOK } from '@content/observations/observationBook';
import { shaftBox } from '@domain/nest/NestDoors';
import { FOE_RULES, type FoeParts, foeParts } from './foeParts';
import type { DebugTools } from './gameOptions';
import { type GroundCardParts, groundCards } from './groundCards';
import { type StoryPresenters, storyPresenters } from './storyPresenters';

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
    /** The nest at a glance (M8-22). */
    readonly overview: NestPresenter;
  };
  /** The cards of a dandelion (M4-02b), a piece of food and a forest thing (M5-02e). */
  readonly ground: GroundCardParts;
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
    /** The nest entrance sealed or opened (MS-07). */
    readonly entrance: EntrancePresenter;
  };
  /** The guard posts (MS-10). */
  readonly guards: { readonly controller: GuardController; readonly presenter: PostPresenter };
  /** The rampart and the depots (M8-03). */
  readonly works: { readonly controller: WorksController; readonly presenter: WorksPresenter };
  /** The insects as opponents: their toughness and the squad's chances. */
  readonly foes: FoeParts;
  /** The player's pheromone trails (MS-06). */
  readonly trails: { readonly controller: TrailController; readonly presenter: TrailPresenter };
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
    /** The colony's year (M10-10). */
    readonly year: YearPresenter;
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
    /** The season's quiet news: winter, the aphids' eggs (M4-02b). */
    readonly seasonNews: SeasonNewsPresenter;
  } & StoryPresenters;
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
  const settings = new SettingsController(port, platform.settings ?? null);
  const chamber = chamberCard(port, settings);
  const prey = preyCard(port);
  const ground = groundCards(port, settings);
  const directives = new ColonyController(port, DIRECTIVES_BALANCE.marks.defaultRadiusMm);
  const directivesPresenter = new DirectivesPresenter(port, directives, settings, {
    maxMarks: DIRECTIVES_BALANCE.marks.maxMarks,
    fillingFrom: COLONY_ROOM.fillingFrom,
  });
  const dig = new DigController(port, LABOR_BALANCE.dig.chambers.radii, shaftAt);
  const digPresenter = new DigPresenter(port, dig, LABOR_BALANCE.dig.marks.maxMarks);
  const squads = squadPresenters(port);
  const foes = foeParts(port, prey.controller, squads.controller);
  const { trails, guards, works } = placingTools(port);
  const placing = [trails.controller, guards.controller, works.controller] as const;
  oneToolAtATime(directives, dig, squads.controller, ...placing);
  const settingsPresenter = new SettingsPresenter(port, settings);
  const departures = new DeparturesPresenter(port, HUD_BALANCE.departureNotice);
  const upgrades = new UpgradesPresenter(port);
  const journal = journalPresenters(port, catchUp, departures, settings);
  const catchUpPresenter = new CatchUpPresenter(catchUp);
  const screen: readonly Refreshable[] = [
    ...[hud, viewPresenter, antCard, directivesPresenter, digPresenter, upgrades],
    ...[settingsPresenter, chamber.presenter, chamber.overview, squads.presenter],
    ...[squads.alarm, prey.presenter],
    ...[trails.presenter, foes.presenter, guards.presenter, squads.entrance],
    ...[works.presenter, ground.plant.presenter, ground.food.presenter, ground.thing.presenter],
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
    ...{ chamber, prey, ground },
    directives,
    directivesPresenter,
    digging: { controller: dig, presenter: digPresenter },
    squads,
    ...{ foes, trails, guards, works },
    ...{ upgrades, settings, settingsPresenter, departures },
    catchUp: catchUpPresenter,
    journal,
  };
}

/** The card of the nest's chambers (M3-02c). */
function chamberCard(port: SimulationPort, settings: SettingsController): Presenters['chamber'] {
  const controller = new ChamberController(port, settings);
  const presenter = new ChamberPresenter(port, controller);
  return { controller, presenter, overview: new NestPresenter(port, controller) };
}

/** The card of the garden's living insects (MS-08). */
function preyCard(port: SimulationPort): Presenters['prey'] {
  const controller = new PreyController();
  return { controller, presenter: new PreyPresenter(port, controller, FOE_RULES) };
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
  const year = new YearPresenter(port);
  const chronicle = new ChroniclePresenter(port);
  const queen = new QueenPresenter(port);
  const favourites = new FavouritesPresenter(port);
  const stats = new StatsPresenter(port, settings);
  const gauges = new GaugesPresenter(port, settings);
  const closing = new ColonyClosingPresenter(port);
  const { clearsBelow } = HUD_BALANCE.chamberSuggestion;
  const { maxMarks } = LABOR_BALANCE.dig.marks;
  const chamberSuggestion = new ChamberSuggestionPresenter(port, { clearsBelow, maxMarks }, quiet);
  const seasonNews = new SeasonNewsPresenter(port, HUD_BALANCE.departureNotice.showMs);
  return {
    summary,
    closing,
    notes,
    stamps,
    stampNotice,
    observations,
    missions,
    year,
    chronicle,
    queen,
    favourites,
    stats,
    gauges,
    chamberSuggestion,
    seasonNews,
    ...storyPresenters(port, quiet, catchUp, settings),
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

/** The tools that put something in the garden: trails, posts, depots. */
function placingTools(port: SimulationPort): Pick<Presenters, 'trails' | 'guards' | 'works'> {
  return {
    trails: trailPresenters(port),
    guards: guardPresenters(port),
    works: worksPresenters(port),
  };
}

/** The guard posts' tool and cards (MS-10). */
function guardPresenters(port: SimulationPort): Presenters['guards'] {
  const { radiusMm, most, strong, alertMm } = DIRECTIVES_BALANCE.guards;
  const controller = new GuardController(port, radiusMm);
  const { toldMs } = HUD_BALANCE.squadEnded;
  const rules = { most, strong, nearMm: alertMm, plants: FOREST.plants, toldMs };
  return { controller, presenter: new PostPresenter(port, controller, rules) };
}

/** The second way out's shaft at a column of the slice (M8-04), as the model digs it. */
const shaftAt: ShaftAt = (x) => shaftBox(WORKS_BALANCE.secondEntrance, x);

/** The earthworks' orders and cards (M8-03). */
function worksPresenters(port: SimulationPort): Presenters['works'] {
  const { most, ringMm } = WORKS_BALANCE.depots;
  const controller = new WorksController(port, ringMm);
  const rules = { mostDepots: most, toldMs: HUD_BALANCE.squadEnded.toldMs };
  return { controller, presenter: new WorksPresenter(port, controller, rules) };
}

/** The pheromone trails' drawing tool and cards (MS-06). */
function trailPresenters(port: SimulationPort): Presenters['trails'] {
  const { lengthMm, mostDrawn, most, endReachMm } = DIRECTIVES_BALANCE.trails;
  const { entrance, plants } = FOREST;
  const controller = new TrailController(port, { shortestMm: lengthMm[0], mostDrawn, entrance });
  const { grades } = HUD_BALANCE.trails;
  const { toldMs } = HUD_BALANCE.squadEnded;
  const rules = { most, endReachMm, grades, plants, toldMs };
  return { controller, presenter: new TrailPresenter(port, controller, rules) };
}

/** The squads' panel, with the spider's news and the alarm above it (MS-05b, MS-11). */
function squadPresenters(port: SimulationPort): Presenters['squads'] {
  const { toldMs } = HUD_BALANCE.squadEnded;
  const controller = new SquadController(port, {
    ...DIRECTIVES_BALANCE.squads,
    antsForGoodOdds: FOE_RULES.antsForGoodOdds,
  });
  const presenter = new SquadPresenter(port, controller, {
    most: DIRECTIVES_BALANCE.squads.most,
    toldMs,
    oddsOf: FOE_RULES.oddsOf,
  });
  const entrance = new EntrancePresenter(port, toldMs);
  return { controller, presenter, alarm: new AlarmPresenter(port, toldMs), entrance };
}
