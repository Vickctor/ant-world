import type { ColonyController } from '@application/controllers/ColonyController';
import type { SelectionController } from '@application/controllers/SelectionController';
import type { ViewController } from '@application/controllers/ViewController';
import type { AntCardViewModel } from '@application/presenters/AntCardPresenter';
import type { CatchUpViewModel } from '@application/presenters/CatchUpPresenter';
import type { DeparturesViewModel } from '@application/presenters/DeparturesPresenter';
import type { DirectivesViewModel } from '@application/presenters/DirectivesPresenter';
import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import type { SavesController } from '@application/saves/SavesController';
import { type ReactNode, useState } from 'react';
import { AntCard } from './screens/AntCard';
import { CatchUpNotice } from './screens/CatchUpNotice';
import { ColonyHud } from './screens/ColonyHud';
import { ColonyPanel } from './screens/ColonyPanel';
import { DepartureNotices } from './screens/DepartureNotices';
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
  const { catchUp } = props;
  const [asking, setAsking] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const askNewGame = newGame && (() => setAsking(true));
  const savesStatus = saves && { status: saves.presenter, onOpen: () => setSavesOpen(true) };
  return (
    <main className={styles.app} data-testid="app-root">
      {scene}
      <ColonyHud
        hud={hud}
        tools={
          settings && <SettingsMenu {...settings} onNewColony={askNewGame} saves={savesStatus} />
        }
        news={
          departures && (
            <DepartureNotices
              news={departures.presenter}
              onOpen={(antId) => antCard?.selection.select(antId)}
              onDismiss={departures.onDismiss}
              onNewColony={askNewGame}
              extra={saves && <SaveFallbackNotice saves={saves.presenter} />}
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
