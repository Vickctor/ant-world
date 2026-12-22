import type { SelectionController } from '@application/controllers/SelectionController';
import type { ViewController } from '@application/controllers/ViewController';
import type { AntCardViewModel } from '@application/presenters/AntCardPresenter';
import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { CatchUpViewModel } from '@application/presenters/CatchUpPresenter';
import type { ChronicleViewModel } from '@application/presenters/ChroniclePresenter';
import type { ColonyClosingViewModel } from '@application/presenters/ColonyClosingPresenter';
import type { DecisionNoteViewModel } from '@application/presenters/DecisionNotePresenter';
import type { DeparturesViewModel } from '@application/presenters/DeparturesPresenter';
import type { FavouritesViewModel } from '@application/presenters/FavouritesPresenter';
import type { GaugesPresenter, GaugesViewModel } from '@application/presenters/GaugesPresenter';
import type { HudViewModel } from '@application/presenters/HudPresenter';
import type {
  MissionsPresenter,
  MissionsViewModel,
} from '@application/presenters/MissionsPresenter';
import type { ObservationsViewModel } from '@application/presenters/ObservationsPresenter';
import type { QueenViewModel } from '@application/presenters/QueenPresenter';
import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { SeasonNewsViewModel } from '@application/presenters/SeasonNewsPresenter';
import type { StampNoticeViewModel } from '@application/presenters/StampNoticePresenter';
import type { StampsViewModel } from '@application/presenters/StampsPresenter';
import type { StatsPresenter, StatsViewModel } from '@application/presenters/StatsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import type { SavesController } from '@application/saves/SavesController';
import type { NoteOption } from '@domain/notes/NoteOption';
import { type ReactNode, useCallback, useState } from 'react';
import { MotionMark } from './components/MotionMark';
import { useKey } from './hooks/useKey';
import { useViewModel } from './hooks/useViewModel';
import { AntCard } from './screens/AntCard';
import { ActionsSheet } from './screens/actions/ActionsSheet';
import type { ActionsProps } from './screens/actions/actionsProps';
import { EventColumn } from './screens/actions/EventColumn';
import { BuildingsSheet } from './screens/buildings/BuildingsSheet';
import { CatchUpNotice } from './screens/CatchUpNotice';
import { ChamberCard, type ChamberCardProps } from './screens/ChamberCard';
import {
  ChamberSuggestionCard,
  type ChamberSuggestionCardProps,
} from './screens/ChamberSuggestionCard';
import { ColonyHud } from './screens/ColonyHud';
import { ColonyPanel, type ColonyPanelProps } from './screens/ColonyPanel';
import { DecisionNoteCard } from './screens/DecisionNoteCard';
import { DepartureNotices } from './screens/DepartureNotices';
import { FavouritesList } from './screens/FavouritesList';
import { FoodCard, type FoodCardProps } from './screens/FoodCard';
import { ForestNotice } from './screens/ForestNotice';
import { ColonyClosingPage } from './screens/journal/ColonyClosingPage';
import { BOOK_CLOSED, type BookState, FieldJournal } from './screens/journal/FieldJournal';
import { JournalButton } from './screens/journal/JournalButton';
import { NewGameDialog, type NewGameDialogProps } from './screens/NewGameDialog';
import { PlantCard, type PlantCardProps } from './screens/PlantCard';
import { PreyCard, type PreyCardProps } from './screens/PreyCard';
import { SeasonNotice } from './screens/SeasonNotice';
import { SettingsMenu, type SettingsMenuProps } from './screens/SettingsMenu';
import { MuteButton } from './screens/SoundSettings';
import { SpeedControl, type SpeedControlProps } from './screens/SpeedControl';
import { StampNoticeCard } from './screens/StampNoticeCard';
import { SaveFallbackNotice } from './screens/saves/SaveFallbackNotice';
import { SavesPage } from './screens/saves/SavesPage';
import { ThingCard, type ThingCardProps } from './screens/ThingCard';
import { UpgradesSheet, type UpgradesSheetProps } from './screens/upgrades/UpgradesSheet';
import { ViewSwitch } from './screens/ViewSwitch';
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
  };
  /** The card of the nest chamber the player clicked (M3-02c). */
  readonly chamber?: ChamberCardProps;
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
    /** The field journal's observations (M2-07b). */
    readonly observations: ViewModelSource<ObservationsViewModel>;
    readonly onSeeObservations: () => void;
    readonly onSwapObservation: (slot: number) => void;
    /** The field journal's chronicle (M2-07c), the queen's page and the favourites (M2-07d). */
    readonly chronicle: ViewModelSource<ChronicleViewModel>;
    readonly queen: ViewModelSource<QueenViewModel>;
    readonly favourites: ViewModelSource<FavouritesViewModel>;
    /** The statistics page and the gauges explained (M2-07e). */
    readonly stats: ViewModelSource<StatsViewModel> & Pick<StatsPresenter, 'show'>;
    readonly gauges: ViewModelSource<GaugesViewModel> & Pick<GaugesPresenter, 'open'>;
    readonly stampNotice: ViewModelSource<StampNoticeViewModel>;
    readonly onDismissStampNotice: () => void;
    /** The season's quiet news (M4-02b). */
    readonly seasonNews?: ViewModelSource<SeasonNewsViewModel>;
    readonly onDismissSeasonNews?: () => void;
    /** The decision notes (M2-06b), among the news under the colony's card. */
    readonly notes?: ViewModelSource<DecisionNoteViewModel>;
    readonly onChooseNote?: (option: NoteOption) => void;
    readonly onDismissNote?: () => void;
  };
  /** The news that the garden is a forest now (M7-02c3); omitted once read. */
  readonly forestNews?: { readonly onRead: () => void };
  /** The upgrades (M2-08); omitted where the colony cannot make any. */
  readonly upgrades?: UpgradesSheetProps['upgrades'];
  /** Catching an absence up (M2-05); omitted where nothing is caught up. */
  readonly catchUp?: ViewModelSource<CatchUpViewModel>;
  /** Starting a new colony over this one (M2-03); omitted where that cannot be done. */
  readonly newGame?: Omit<NewGameDialogProps, 'onCancel'>;
  /** The 3D scene, drawn behind the HUD. */
  readonly scene?: ReactNode;
}

/**
 * The top right corner: the card of what the player clicked (an ant, a chamber, a plant
 * (M4-02b), an insect), then the actions' events under it.
 */
function PickedCards({ app }: { readonly app: AppProps }) {
  const { antCard } = app;
  return (
    <EventColumn actions={app.squads}>
      {antCard && <AntCard card={antCard.presenter} selection={antCard.selection} />}
      {app.chamber && <ChamberCard {...app.chamber} />}
      {app.plant && <PlantCard {...app.plant} />}
      {app.food && <FoodCard {...app.food} />}
      {app.thing && <ThingCard {...app.thing} />}
      {app.prey && <PreyCard {...app.prey} />}
    </EventColumn>
  );
}

/** Root of the game UI: the 3D garden fills the background, the HUD sits on top. */
export function App(props: AppProps) {
  const { view, antCard, newGame, saves, scene, catchUp, journal } = props;
  const [asking, setAsking] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const [book, setBook] = useState<BookState>(BOOK_CLOSED);
  const toggleBook = useCallback(() => setBook((last) => ({ ...last, open: !last.open })), []);
  useKey('j', journal ? toggleBook : null);
  const askNewGame = newGame && (() => setAsking(true));
  return (
    <main className={styles.app} data-testid="app-root">
      {scene}
      {props.settings && <MotionMark settings={props.settings.settings} />}
      <Hud
        app={props}
        book={book}
        onToggleBook={toggleBook}
        onOpenStamps={() => setBook({ open: true, tab: 'stamps' })}
        onNewColony={askNewGame}
        onSaves={() => setSavesOpen(true)}
      />
      {view && <ViewSwitch view={view.presenter} controller={view.controller} />}
      <PickedCards app={props} />
      {catchUp && <CatchUpNotice catchUp={catchUp} />}
      <div className={styles.dock}>
        <WorkSheets app={props} />
        {journal && (
          <FieldJournal
            book={book}
            onBook={setBook}
            stamps={journal.stamps}
            onSeeStamps={journal.onSeeStamps}
            missions={journal.missions}
            observations={journal.observations}
            onSeeObservations={journal.onSeeObservations}
            onSwapObservation={journal.onSwapObservation}
            chronicle={journal.chronicle}
            queen={journal.queen}
            stats={journal.stats}
            onShowAnt={(antId) => {
              setBook({ ...book, open: false });
              antCard?.selection.select(antId);
            }}
            summary={journal.summary}
            onReadSummary={journal.onCloseSummary}
          />
        )}
      </div>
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

/** The sheets of the colony's work: the split, the upgrades, the buildings, the actions. */
function WorkSheets({ app }: { app: AppProps }) {
  const { directives, upgrades } = app;
  return (
    <>
      {directives && <ColonyPanel {...directives} />}
      {upgrades && <UpgradesSheet upgrades={upgrades} />}
      {(directives?.dig || upgrades) && (
        <BuildingsSheet dig={directives?.dig} directives={directives?.panel} upgrades={upgrades} />
      )}
      {app.squads && <ActionsSheet {...app.squads} />}
    </>
  );
}

/** The colony's card: the book and the gear in its headline, the quiet news under it. */
function Hud(props: {
  app: AppProps;
  book: BookState;
  onToggleBook: () => void;
  onOpenStamps: () => void;
  onNewColony: (() => void) | undefined;
  onSaves: () => void;
}) {
  const { hud, settings, saves, journal } = props.app;
  const savesStatus = saves && { status: saves.presenter, onOpen: props.onSaves };
  return (
    <ColonyHud
      hud={hud}
      gauges={journal?.gauges}
      time={props.app.speed && <SpeedControl speed={props.app.speed} />}
      tools={
        <span className={styles.tools}>
          {journal && (
            <BookButton
              stamps={journal.stamps}
              missions={journal.missions}
              observations={journal.observations}
              open={props.book.open}
              onToggle={props.onToggleBook}
            />
          )}
          {settings && <MuteButton settings={settings.settings} controller={settings.controller} />}
          {settings && (
            <SettingsMenu {...settings} onNewColony={props.onNewColony} saves={savesStatus} />
          )}
        </span>
      }
      news={
        <>
          {journal && (
            <FavouritesList
              favourites={journal.favourites}
              onFind={(antId) => props.app.antCard?.selection.select(antId)}
            />
          )}
          <HudNews
            app={props.app}
            onOpenStamps={props.onOpenStamps}
            onNewColony={props.onNewColony}
          />
        </>
      }
    />
  );
}

/** The book, with its dot while new stamps, observations or done missions wait. */
function BookButton(props: {
  stamps: ViewModelSource<StampsViewModel>;
  missions: ViewModelSource<MissionsViewModel>;
  observations: ViewModelSource<ObservationsViewModel>;
  open: boolean;
  onToggle: () => void;
}) {
  const stamps = useViewModel(props.stamps).unseen;
  const observations = useViewModel(props.observations).unseen;
  const missions = useViewModel(props.missions).unseen;
  const news = stamps + observations + missions > 0;
  return <JournalButton open={props.open} news={news} onToggle={props.onToggle} />;
}

/** The quiet news under the colony's card: departures, notes, new stamps, the save's fallback. */
function HudNews(props: {
  app: AppProps;
  onOpenStamps: () => void;
  onNewColony: (() => void) | undefined;
}) {
  const { departures, antCard, journal, saves } = props.app;
  if (!departures) return null;
  return (
    <DepartureNotices
      news={departures.presenter}
      onOpen={(antId) => antCard?.selection.select(antId)}
      onDismiss={departures.onDismiss}
      onNewColony={props.onNewColony}
      extra={
        <>
          {props.app.forestNews && <ForestNotice {...props.app.forestNews} />}
          {journal?.notes && (
            <DecisionNoteCard
              notes={journal.notes}
              onChoose={(option) => journal.onChooseNote?.(option)}
              onDismiss={() => journal.onDismissNote?.()}
            />
          )}
          {props.app.suggestion && <ChamberSuggestionCard {...props.app.suggestion} />}
          {journal && (
            <StampNoticeCard
              notice={journal.stampNotice}
              onOpen={props.onOpenStamps}
              onDismiss={journal.onDismissStampNotice}
            />
          )}
          {journal?.seasonNews && (
            <SeasonNotice
              news={journal.seasonNews}
              onDismiss={() => journal.onDismissSeasonNews?.()}
            />
          )}
          {saves && <SaveFallbackNotice saves={saves.presenter} />}
        </>
      }
    />
  );
}

/**
 * After the summary, the closing page of a colony that died out (it can be
 * closed to look at the garden; the news under the HUD keeps the way to a new colony).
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
