import type { ProfileController } from '@application/controllers/ProfileController';
import type { NewGameChoice } from '@application/newGame';
import type { SaveArchive } from '@application/ports/SaveArchive';
import { summarizeSave } from '@application/saves/saveSummary';
import { DEFAULT_DIFFICULTY } from '@content/balance/difficulty';
import { LoadingScreen } from '@ui/screens/LoadingScreen';
import { NewGameDialog } from '@ui/screens/NewGameDialog';
import { RestorePage } from '@ui/screens/saves/RestorePage';
import { StartPage } from '@ui/screens/start/StartPage';
import type { ReactNode } from 'react';
import { assembleSaves } from './assembleSaves';
import type { SavedGame, StartScreens } from './chooseGame';
import { nameOffers } from './nameOffers';
import { reloadStraightOn } from './straightOn';

/**
 * What the start shows while it decides which game to run: the start page over a saved
 * colony (MF-02a), the new-game dialog (M2-03), with the loading notice after it, and the restore page of a save that does not load (M2-04).
 */
export function startScreens(
  show: (node: ReactNode) => void,
  archive: SaveArchive,
  profile: ProfileController,
): StartScreens {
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
  return { welcome: welcomeOver(show, archive, profile), askNewGame, restore };
}

/** The start page; a new colony chosen there first keeps the saved one as the previous copy. */
function welcomeOver(
  show: (node: ReactNode) => void,
  archive: SaveArchive,
  profile: ProfileController,
): StartScreens['welcome'] {
  return ({ game, savedAt }: SavedGame) =>
    new Promise<NewGameChoice | null>((resolve) => {
      const goOn = (choice: NewGameChoice | null) => {
        show(<LoadingScreen stage="colony" />);
        resolve(choice);
      };
      const putAside = async (choice: NewGameChoice) => {
        try {
          const current = { game, savedAt };
          await archive.replace({ cause: 'new-colony', current, next: null });
        } catch (error) {
          console.error('Hangyavilág: the saved colony could not be put aside', error);
          return false;
        }
        goOn(choice);
        return true;
      };
      show(
        <StartPage
          profile={profile}
          colony={summarizeSave(game)}
          savedAt={savedAt}
          names={nameOffers()}
          difficulty={DEFAULT_DIFFICULTY}
          onContinue={() => goOn(null)}
          onNewGame={putAside}
        />,
      );
    });
}
