import type { ColonyController } from '@application/controllers/ColonyController';
import type { SelectionController } from '@application/controllers/SelectionController';
import type { ViewController } from '@application/controllers/ViewController';
import type { AntCardViewModel } from '@application/presenters/AntCardPresenter';
import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { CatchUpViewModel } from '@application/presenters/CatchUpPresenter';
import type { ColonyClosingViewModel } from '@application/presenters/ColonyClosingPresenter';
import type { DecisionNoteViewModel } from '@application/presenters/DecisionNotePresenter';
import type { DeparturesViewModel } from '@application/presenters/DeparturesPresenter';
import type { DirectivesViewModel } from '@application/presenters/DirectivesPresenter';
import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import type { SavesController } from '@application/saves/SavesController';
import type { NoteOption } from '@domain/notes/NoteOption';
import { type ReactNode, useState } from 'react';
import { useViewModel } from './hooks/useViewModel';
import { AntCard } from './screens/AntCard';
import { CatchUpNotice } from './screens/CatchUpNotice';
import { ColonyHud } from './screens/ColonyHud';
import { ColonyPanel } from './screens/ColonyPanel';
import { DecisionNoteCard } from './screens/DecisionNoteCard';
import { DepartureNotices } from './screens/DepartureNotices';
import { AwaySummaryPage } from './screens/journal/AwaySummaryPage';
import { ColonyClosingPage } from './screens/journal/ColonyClosingPage';
import { NewGameDialog, type NewGameDialogProps } from './screens/NewGameDialog';
import { SettingsMenu, type SettingsMenuProps } from './screens/SettingsMenu';
import { SaveFallbackNotice } from './screens/saves/SaveFallbackNotice';
import { SavesPage } from './screens/saves/SavesPage';
import { ViewSwitch } from './screens/ViewSwitch';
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
  /** The work split and the garden's marks (M1-08); omitted where nothing can be marked. */
  readonly directives?: {
    readonly presenter: ViewModelSource<DirectivesViewModel>;
    readonly controller: ColonyController;
  };
  /** The settings (M1-12); omitted where there is nothing to set. */
  readonly settings?: Omit<SettingsMenuProps, 'onNewColony' | 'saves' | 'away'>;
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
   * The journal's pages (M2-06): the latest absence's summary, opened again from the settings,
   * and the closing page of a colony that died out.
   */
  readonly journal?: {
    readonly summary: ViewModelSource<AwaySummaryViewModel>;
    readonly onCloseSummary: () => void;
    readonly onReopenSummary: () => void;
    readonly closing: ViewModelSource<ColonyClosingViewModel>;
    /** The decision notes (M2-06b), among the news under the colony's card. */
    readonly notes?: ViewModelSource<DecisionNoteViewModel>;
    readonly onChooseNote?: (option: NoteOption) => void;
    readonly onDismissNote?: () => void;
  };
  /** Catching an absence up (M2-05); omitted where nothing is caught up. */
  readonly catchUp?: ViewModelSource<CatchUpViewModel>;
  /** Starting a new colony over this one (M2-03); omitted where that cannot be done. */
  readonly newGame?: Omit<NewGameDialogProps, 'onCancel'>;
  /** The 3D scene, drawn behind the HUD. */
  readonly scene?: ReactNode;
}

/** Root of the game UI: the 3D garden fills the background, the HUD sits on top. */
export function App(props: AppProps) {
  const { hud, view, antCard, directives, settings, departures, newGame, saves, scene } = props;
  const { catchUp, journal } = props;
  const [asking, setAsking] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const askNewGame = newGame && (() => setAsking(true));
  const savesStatus = saves && { status: saves.presenter, onOpen: () => setSavesOpen(true) };
  const away = journal && { summary: journal.summary, onOpen: journal.onReopenSummary };
  return (
    <main className={styles.app} data-testid="app-root">
      {scene}
      <ColonyHud
        hud={hud}
        tools={
          settings && (
            <SettingsMenu {...settings} onNewColony={askNewGame} saves={savesStatus} away={away} />
          )
        }
        news={
          departures && (
            <DepartureNotices
              news={departures.presenter}
              onOpen={(antId) => antCard?.selection.select(antId)}
              onDismiss={departures.onDismiss}
              onNewColony={askNewGame}
              extra={
                <>
                  {journal?.notes && (
                    <DecisionNoteCard
                      notes={journal.notes}
                      onChoose={(option) => journal.onChooseNote?.(option)}
                      onDismiss={() => journal.onDismissNote?.()}
                    />
                  )}
                  {saves && <SaveFallbackNotice saves={saves.presenter} />}
                </>
              }
            />
          )
        }
      />
      {view && <ViewSwitch view={view.presenter} controller={view.controller} />}
      {antCard && <AntCard card={antCard.presenter} selection={antCard.selection} />}
      {directives && (
        <ColonyPanel panel={directives.presenter} controller={directives.controller} />
      )}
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

/**
 * The summary first; once it is closed, the closing page of a colony that died out (it can be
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
  if (open) {
    return <AwaySummaryPage summary={journal.summary} onClose={journal.onCloseSummary} />;
  }
  if (closingShut) return null;
  return (
    <ColonyClosingPage
      closing={journal.closing}
      onClose={() => setClosingShut(true)}
      onNewColony={onNewColony}
      onSaves={onSaves}
    />
  );
}
