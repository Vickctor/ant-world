import type { CameraController } from '@application/controllers/CameraController';
import type { SelectionController } from '@application/controllers/SelectionController';
import type { ViewController } from '@application/controllers/ViewController';
import type { AntCardViewModel } from '@application/presenters/AntCardPresenter';
import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { CaptionViewModel } from '@application/presenters/CaptionPresenter';
import type { CatchUpViewModel } from '@application/presenters/CatchUpPresenter';
import type { ChronicleViewModel } from '@application/presenters/ChroniclePresenter';
import type { ColonyClosingViewModel } from '@application/presenters/ColonyClosingPresenter';
import type { DecisionNoteViewModel } from '@application/presenters/DecisionNotePresenter';
import type { DeparturesViewModel } from '@application/presenters/DeparturesPresenter';
import type { FavouritesViewModel } from '@application/presenters/FavouritesPresenter';
import type { GaugesPresenter, GaugesViewModel } from '@application/presenters/GaugesPresenter';
import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { MinimapViewModel } from '@application/presenters/MinimapPresenter';
import type {
  MissionsPresenter,
  MissionsViewModel,
} from '@application/presenters/MissionsPresenter';
import type { ObservationsViewModel } from '@application/presenters/ObservationsPresenter';
import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { SeasonNewsViewModel } from '@application/presenters/SeasonNewsPresenter';
import type { StampNoticeViewModel } from '@application/presenters/StampNoticePresenter';
import type { StampsViewModel } from '@application/presenters/StampsPresenter';
import type { StatsPresenter, StatsViewModel } from '@application/presenters/StatsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import type { SavesController } from '@application/saves/SavesController';
import type { NoteOption } from '@domain/notes/NoteOption';
import { type ReactNode, useState } from 'react';
import { AppNews } from './AppNews';
import { type AppUi, useAppUi } from './appUi';
import { PageMarks } from './components/PageMarks';
import { useViewModel } from './hooks/useViewModel';
import { AlarmBanner } from './screens/AlarmBanner';
import { AntModeHud, type AntModeProps } from './screens/AntModeHud';
import type { ActionsProps } from './screens/actions/actionsProps';
import type { BeastSectionProps } from './screens/BeastSection';
import { BuildingsSheet } from './screens/buildings/BuildingsSheet';
import { CatchUpNotice } from './screens/CatchUpNotice';
import type { ChamberCardProps } from './screens/ChamberCard';
import type { ChamberSuggestionCardProps } from './screens/ChamberSuggestionCard';
import { ColonyDetails, type ColonyPanelProps } from './screens/ColonyPanel';
import { GameConsole } from './screens/console/GameConsole';
import type { FeastSectionProps } from './screens/FeastSection';
import type { FoodCardProps } from './screens/FoodCard';
import type { GroundsProps } from './screens/GroundsSection';
import type { GrowthProps } from './screens/GrowthCard';
import { GuideNote, type GuideProps } from './screens/guide/GuideNote';
import { ColonyClosingPage } from './screens/journal/ColonyClosingPage';
import { FieldJournal } from './screens/journal/FieldJournal';
import type { SightingsSource } from './screens/journal/sightings/SightingsTab';
import { MissionsCard } from './screens/MissionsCard';
import { NewGameDialog, type NewGameDialogProps } from './screens/NewGameDialog';
import { NestPanel, type NestPanelProps } from './screens/nest/NestPanel';
import type { PlantCardProps } from './screens/PlantCard';
import type { PreyCardProps } from './screens/PreyCard';
import { ProfileMenu, type ProfileMenuProps } from './screens/profile/ProfileMenu';
import { QueenPanel, type QueenPanelProps } from './screens/queen/QueenPanel';
import { QueenPick } from './screens/queen/QueenPick';
import type { ReturnProps } from './screens/ReturnDecisions';
import { SeasonCard, type SeasonCardProps } from './screens/SeasonCard';
import { SettingsMenu, type SettingsMenuProps } from './screens/SettingsMenu';
import { SoundCaption } from './screens/SoundCaption';
import { MuteButton } from './screens/SoundSettings';
import { SpeedControl, type SpeedControlProps } from './screens/SpeedControl';
import type { StormSectionProps } from './screens/StormSection';
import { SavesPage } from './screens/saves/SavesPage';
import type { ThingCardProps } from './screens/ThingCard';
import { TopBar } from './screens/topbar/TopBar';
import { TouchLayer } from './screens/touch/TouchLayer';
import type { UpdateNoticeProps } from './screens/UpdateNotice';
import { UpgradesPage, type UpgradesPageProps } from './screens/upgrades/UpgradesPage';
import type { WebSectionProps } from './screens/WebSection';
import type { WildsProps } from './screens/WildsSection';
import './styles/fonts';
import './styles/tokens.css';
import './styles/paper.css';
import styles from './App.module.css';

export interface AppProps {
  readonly hud: ViewModelSource<HudViewModel>;
  /** The garden ↔ nest switch; omitted where there is no 3D view. */
  readonly view?: {
    readonly presenter: ViewModelSource<ViewViewModel>;
    readonly controller: ViewController;
  };
  /** The picked ant's card; omitted where nothing can be picked. */
  readonly antCard?: {
    readonly presenter: ViewModelSource<AntCardViewModel>;
    readonly selection: SelectionController;
    readonly onTake: () => void;
  };
  /** The player in an ant (M9-02). */
  readonly antMode?: AntModeProps;
  /** The card of the nest chamber the player clicked (M3-02c). */
  readonly chamber?: ChamberCardProps;
  /** The nest at a glance (M8-22); omitted where there is no 3D view. */
  readonly nest?: Pick<NestPanelProps, 'overview' | 'picture' | 'onShow' | 'onSigns'>;
  /** The card of the garden plant the player clicked (M4-02b). */
  readonly plant?: PlantCardProps;
  /** The cards of a piece of food and a forest thing (M5-02e). */
  readonly food?: FoodCardProps;
  readonly thing?: ThingCardProps;
  /** The card of the garden insect the player clicked (MS-08). */
  readonly prey?: PreyCardProps;
  /** Pause and the game's speeds (MS-01). */
  readonly speed?: SpeedControlProps['speed'];
  /** The line suggesting a new chamber (M3-02d); omitted where none can be marked. */
  readonly suggestion?: ChamberSuggestionCardProps;
  /** The work split and the garden's marks (M1-08); omitted where nothing can be marked. */
  readonly directives?: ColonyPanelProps;
  /** The player's squads (MS-05b); omitted where nothing can be picked. */
  readonly squads?: ActionsProps;
  /** The settings (M1-12); omitted where there is nothing to set. */
  readonly settings?: Omit<SettingsMenuProps, 'onNewColony' | 'saves'>;
  /** The player's profile, top right (MF-02a). */
  readonly profile?: ProfileMenuProps | undefined;
  /** The saves page (M2-04), opened from the settings; omitted where nothing is saved. */
  readonly saves?: {
    readonly presenter: ViewModelSource<SavesViewModel>;
    readonly controller: SavesController;
  };
  /** The news of the ants the player knew (M2-03). */
  readonly departures?: {
    readonly presenter: ViewModelSource<DeparturesViewModel>;
    readonly onDismiss: (key: number) => void;
  };
  /**
   * The journal's pages (M2-06): the latest absence's summary and the closing page of a colony
   * that died out; the field journal's stamps and the card of new ones (M2-07).
   */
  readonly journal?: {
    readonly summary: ViewModelSource<AwaySummaryViewModel>;
    readonly onCloseSummary: () => void;
    readonly closing: ViewModelSource<ColonyClosingViewModel>;
    readonly stamps: ViewModelSource<StampsViewModel>;
    readonly onSeeStamps: () => void;
    /** The short missions (MS-22a). */
    readonly missions: ViewModelSource<MissionsViewModel> & Pick<MissionsPresenter, 'see' | 'swap'>;
    /** The colony's year and the season's card (M10-10). */
    readonly year: SeasonCardProps['year'];
    /** The field journal's observations (M2-07b). */
    readonly observations: ViewModelSource<ObservationsViewModel>;
    readonly onSeeObservations: () => void;
    readonly onSwapObservation: (slot: number) => void;
    /** The chronicle (M2-07c), the queen's page and panel (M8-21), the favourites (M2-07d). */
    readonly chronicle: ViewModelSource<ChronicleViewModel>;
    readonly queen: QueenPanelProps['queen'];
    readonly favourites: ViewModelSource<FavouritesViewModel>;
    /** The statistics page and the gauges explained (M2-07e). */
    readonly stats: ViewModelSource<StatsViewModel> & Pick<StatsPresenter, 'show'>;
    readonly gauges: ViewModelSource<GaugesViewModel> & Pick<GaugesPresenter, 'open'>;
    /** The animals and scenes watched (MV-06). */
    readonly sightings: SightingsSource;
    /** The sounds' captions (M11-03). */
    readonly captions?: ViewModelSource<CaptionViewModel>;
    readonly stampNotice: ViewModelSource<StampNoticeViewModel>;
    readonly onDismissStampNotice: () => void;
    /** The season's quiet news (M4-02b). */
    readonly seasonNews?: ViewModelSource<SeasonNewsViewModel>;
    readonly onDismissSeasonNews?: () => void;
    /** The cloudburst's card and news (M5-03a). */
    readonly storm?: StormSectionProps['storm'];
    /** The great feast's (M5-03b). */
    readonly feast?: FeastSectionProps['feast'];
    /** The web spider's (M7-06). */
    readonly web?: WebSectionProps['web'];
    /** Those that lie in wait, and the ladybird (MV-04). */
    readonly beasts?: BeastSectionProps['beasts'];
    /** The forest's special areas (M7-07). */
    readonly wilds?: WildsProps['wilds'];
    /** The foraging grounds (MJ-01). */
    readonly grounds?: GroundsProps['grounds'];
    /** The growth levels (MJ-02). */
    readonly growth?: GrowthProps['growth'];
    /** The decisions an absence left (MJ-03). */
    readonly returns?: ReturnProps['returns'];
    /** The decision notes (M2-06b), among the news under the colony's card. */
    readonly notes?: ViewModelSource<DecisionNoteViewModel>;
    readonly onChooseNote?: (option: NoteOption) => void;
    readonly onDismissNote?: () => void;
  };
  /** The guided introduction (M11-01), in the missions' place while it is on. */
  readonly guide?: GuideProps;
  /** The news that a newer version of the game is out (M11-02). */
  readonly update?: UpdateNoticeProps | undefined;
  /** The news that the garden is a forest now (M7-02c3); omitted once read. */
  readonly forestNews?: { readonly onRead: () => void };
  /** The browser draws without the graphics card (ADR-0150). */
  readonly softwareDrawing?: boolean;
  /** The upgrades (M2-08); omitted where the colony cannot make any. */
  readonly upgrades?: UpgradesPageProps['upgrades'];
  /** Catching an absence up (M2-05); omitted where nothing is caught up. */
  readonly catchUp?: ViewModelSource<CatchUpViewModel>;
  /** Starting a new colony over this one (M2-03); omitted where that cannot be done. */
  readonly newGame?: Omit<NewGameDialogProps, 'onCancel'>;
  /** The map over the 20 m forest (M7-02d), in the console's well; omitted without a 3D view. */
  readonly minimap?: {
    readonly presenter: ViewModelSource<MinimapViewModel>;
    readonly camera: CameraController;
  };
  /** The 3D scene, drawn behind the top bar and the console. */
  readonly scene?: ReactNode;
}

/**
 * Root of the game UI (ADR-0105): the 3D forest fills the background; the top bar above it, the
 * colony console along the bottom, the missions, the alarm and the news over the scene, and the
 * pages its dock opens.
 */
export function App(props: AppProps) {
  const { newGame, saves, catchUp, journal } = props;
  const ui = useAppUi();
  const [asking, setAsking] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const askNewGame = newGame && (() => setAsking(true));
  return (
    <main className={styles.app} data-testid="app-root">
      {props.scene}
      {props.settings && <PageMarks settings={props.settings.settings} />}
      <Top app={props} onNewColony={askNewGame} onSaves={() => setSavesOpen(true)} />
      <OverScene app={props} ui={ui} onNewColony={askNewGame} />
      {props.antMode && <AntModeHud {...props.antMode} />}
      <GameConsole app={props} ui={ui} />
      <Pages app={props} ui={ui} />
      <TouchLayer />
      {catchUp && <CatchUpNotice catchUp={catchUp} />}
      {journal && (
        <JournalPages
          journal={journal}
          onNewColony={askNewGame}
          onSaves={saves && (() => setSavesOpen(true))}
        />
      )}
      {newGame && asking && <NewGameDialog {...newGame} onCancel={() => setAsking(false)} />}
      {saves && savesOpen && (
        <SavesPage
          saves={saves.presenter}
          controller={saves.controller}
          onClose={() => setSavesOpen(false)}
        />
      )}
    </main>
  );
}

/** The top bar: the clock and speeds, the sound, the settings and the player. */
function Top(props: { app: AppProps; onNewColony: (() => void) | undefined; onSaves: () => void }) {
  const { app } = props;
  const { settings, saves } = app;
  const savesStatus = saves && { status: saves.presenter, onOpen: props.onSaves };
  return (
    <TopBar
      hud={app.hud}
      time={app.speed && <SpeedControl speed={app.speed} />}
      tools={
        <>
          {settings && <MuteButton settings={settings.settings} controller={settings.controller} />}
          {settings && (
            <SettingsMenu {...settings} onNewColony={props.onNewColony} saves={savesStatus} />
          )}
          {app.profile && <ProfileMenu {...app.profile} />}
        </>
      }
    />
  );
}

/** Over the scene: the missions top left, the spider's banner, the news top right. */
function OverScene(props: { app: AppProps; ui: AppUi; onNewColony: (() => void) | undefined }) {
  const { app, ui } = props;
  const { journal, squads } = app;
  return (
    <>
      {journal && (
        <div className={styles.missions}>
          <TopLeft app={app} ui={ui} journal={journal} />
        </div>
      )}
      {squads && (
        <AlarmBanner
          alarm={squads.alarm}
          onShow={squads.onShowSpider}
          onShowBird={squads.onShowBird}
          speed={app.speed}
        />
      )}
      {journal?.captions && <SoundCaption caption={journal.captions} />}
      <AppNews app={app} ui={ui} onNewColony={props.onNewColony} />
    </>
  );
}

/** The guide's note while it is on (M11-01), else the missions; away while a page is there. */
function TopLeft(props: { app: AppProps; ui: AppUi; journal: NonNullable<AppProps['journal']> }) {
  const { ui, journal } = props;
  const { guide } = props.app;
  const shown = ui.page === null || ui.page === 'upgrades';
  const cards = (
    <>
      <MissionsCard missions={journal.missions} onOpen={() => ui.openBook('missions')} />
      <SeasonCard year={journal.year} onOpen={() => ui.openBook('year')} />
    </>
  );
  if (!guide) return shown && cards;
  return (
    <GuideNote {...guide} ui={ui} shown={shown}>
      {cards}
    </GuideNote>
  );
}

/** What opens over the scene: the work split's details, the buildings, the journal, the upgrades. */
function Pages({ app, ui }: { app: AppProps; ui: AppUi }) {
  const { directives, upgrades, journal, antCard, squads } = app;
  const close = () => ui.setPage(null);
  return (
    <>
      {directives && ui.details && (
        <ColonyDetails {...directives} grounds={journal?.grounds} onClose={ui.toggleDetails} />
      )}
      {ui.page === 'buildings' && (
        <BuildingsSheet
          dig={directives?.dig}
          directives={directives?.panel}
          upgrades={upgrades}
          wilds={journal?.wilds}
          works={squads && { ...squads.works, onArm: squads.onArm }}
          onClose={close}
        />
      )}
      {app.nest && ui.page === 'nest' && (
        <NestPanel
          {...app.nest}
          onDig={directives?.dig && (() => ui.setPage('buildings'))}
          onClose={close}
        />
      )}
      {journal && antCard && <QueenPick card={antCard.presenter} onQueen={ui.openQueen} />}
      {journal && ui.page === 'queen' && <QueenPanel queen={journal.queen} onClose={close} />}
      {journal && (
        <FieldJournal
          book={ui.book}
          onBook={ui.setBook}
          stamps={journal.stamps}
          onSeeStamps={journal.onSeeStamps}
          missions={journal.missions}
          year={journal.year}
          observations={journal.observations}
          onSeeObservations={journal.onSeeObservations}
          onSwapObservation={journal.onSwapObservation}
          sightings={journal.sightings}
          chronicle={journal.chronicle}
          queen={journal.queen}
          onQueenPanel={ui.openQueen}
          stats={journal.stats}
          onShowAnt={(antId) => {
            ui.setBook({ ...ui.book, open: false });
            antCard?.selection.select(antId);
          }}
          summary={journal.summary}
          onReadSummary={journal.onCloseSummary}
        />
      )}
      {upgrades && ui.page === 'upgrades' && (
        <UpgradesPage upgrades={upgrades} growth={journal?.growth} onClose={close} />
      )}
    </>
  );
}

/**
 * After the summary, the closing page of a colony that died out (it can be
 * closed to look at the garden; the news keeps the way to a new colony).
 */
function JournalPages(props: {
  journal: NonNullable<AppProps['journal']>;
  onNewColony: (() => void) | undefined;
  onSaves: (() => void) | undefined;
}) {
  const { journal, onNewColony, onSaves } = props;
  const { open } = useViewModel(journal.summary);
  const [closingShut, setClosingShut] = useState(false);
  // The summary is on its page of the field journal until it is read.
  if (open || closingShut) return null;
  return (
    <ColonyClosingPage
      closing={journal.closing}
      onClose={() => setClosingShut(true)}
      onNewColony={onNewColony}
      onSaves={onSaves}
    />
  );
}
