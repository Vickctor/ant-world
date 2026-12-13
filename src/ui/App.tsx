import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { ColonyHud } from './screens/ColonyHud';
import './styles/tokens.css';
import './styles/paper.css';
import styles from './App.module.css';

export interface AppProps {
  readonly hud: ViewModelSource<HudViewModel>;
}

/** Root of the game UI. The 3D garden will fill the background from M1-01. */
export function App({ hud }: AppProps) {
  return (
    <main className={styles.app} data-testid="app-root">
      <ColonyHud hud={hud} />
    </main>
  );
}
