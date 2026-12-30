import type { NewGameChoice } from '@application/newGame';
import { DEFAULT_DIFFICULTY } from '@content/balance/difficulty';
import { LoadingScreen } from '@ui/screens/LoadingScreen';
import { RestorePage } from '@ui/screens/saves/RestorePage';
import { assembleSaves } from './assembleSaves';
import type { StartScreens } from './chooseGame';
import { nameOffers } from './nameOffers';
import { reloadStraightOn } from './straightOn';
import { type WelcomeDeps, welcomeWith } from './welcome';

/**
 * What the start shows while it decides which game to run: the start page or the new-game dialog
 * (MF-02a), and the restore page of a save that does not load (M2-04).
 */
export function startScreens(deps: WelcomeDeps): StartScreens {
  const { show, archive } = deps;
  const restore = (problems: Parameters<StartScreens['restore']>[0]) =>
    new Promise<NewGameChoice | null>((resolve) => {
      const reload = reloadStraightOn;
      const saves = assembleSaves({
        archive,
        game: null,
        persistence: null,
        lastSavedAt: () => 0,
        fellBack: false,
        onReplaced: () => {
          resolve(null);
          reload();
        },
      });
      show(
        <RestorePage
          saves={saves.presenter}
          controller={saves.controller}
          problems={problems}
          names={nameOffers()}
          difficulty={DEFAULT_DIFFICULTY}
          onNewGame={(choice) => {
            show(<LoadingScreen stage="colony" />);
            resolve(choice);
          }}
          onReload={reload}
        />,
      );
    });
  return { welcome: welcomeWith(deps), restore };
}
