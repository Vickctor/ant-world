import type { SelectionController } from '@application/controllers/SelectionController';
import type { ViewController } from '@application/controllers/ViewController';
import type { AntCardViewModel } from '@application/presenters/AntCardPresenter';
import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ViewViewModel } from '@application/presenters/ViewPresenter';
import type { ReactNode } from 'react';
import { AntCard } from './screens/AntCard';
import { ColonyHud } from './screens/ColonyHud';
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
  /** The 3D scene, drawn behind the HUD. */
  readonly scene?: ReactNode;
}

/** Root of the game UI: the 3D garden fills the background, the HUD sits on top. */
export function App({ hud, view, antCard, scene }: AppProps) {
  return (
    <main className={styles.app} data-testid="app-root">
      {scene}
      <ColonyHud hud={hud} />
      {view && <ViewSwitch view={view.presenter} controller={view.controller} />}
      {antCard && <AntCard card={antCard.presenter} selection={antCard.selection} />}
    </main>
  );
}
