import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { FarmHud } from './screens/FarmHud';
import './styles/tokens.css';
import './styles/paper.css';
import styles from './App.module.css';

export interface AppProps {
  readonly hud: ViewModelSource<HudViewModel>;
}

/** Root of the game UI. The 3D farm will fill the background from M1-01. */
export function App({ hud }: AppProps) {
  return (
    <main className={styles.app} data-testid="app-root">
      <FarmHud hud={hud} />
    </main>
  );
}
