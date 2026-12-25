import type { NewGameChoice } from '@application/newGame';
import type { SaveArchive } from '@application/ports/SaveArchive';
import { DEFAULT_DIFFICULTY } from '@content/balance/difficulty';
import { LoadingScreen } from '@ui/screens/LoadingScreen';
import { NewGameDialog } from '@ui/screens/NewGameDialog';
import { RestorePage } from '@ui/screens/saves/RestorePage';
import type { ReactNode } from 'react';
import { assembleSaves } from './assembleSaves';
import type { StartScreens } from './chooseGame';
import { nameOffers } from './nameOffers';

/**
 * What the start shows while it decides which game to run: the new-game dialog (M2-03), with
 * the loading notice after it, and the restore page of a save that does not load (M2-04).
 */
export function startScreens(show: (node: ReactNode) => void, archive: SaveArchive): StartScreens {
  const askNewGame = async () => {
    const choice = await new Promise<NewGameChoice>((resolve) => {
      show(
        <NewGameDialog names={nameOffers()} difficulty={DEFAULT_DIFFICULTY} onStart={resolve} />,
      );
    });
    show(<LoadingScreen stage="colony" />);
    return choice;
  };
  const restore = (problems: Parameters<StartScreens['restore']>[0]) =>
    new Promise<NewGameChoice | null>((resolve) => {
      const reload = () => window.location.reload();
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
  return { askNewGame, restore };
}
