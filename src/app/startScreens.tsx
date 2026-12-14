import type { NewGameChoice } from '@application/newGame';
import { DEFAULT_DIFFICULTY } from '@content/balance/difficulty';
import { NewGameDialog } from '@ui/screens/NewGameDialog';
import { StartNotice } from '@ui/screens/StartNotice';
import type { ReactNode } from 'react';
import type { StartScreens } from './chooseGame';
import { nameOffers } from './nameOffers';

/**
 * What the start shows while it decides which game to run (M2-03): the new-game dialog, with
 * the loading notice after it, and the notice of a save that cannot be read.
 */
export function startScreens(show: (node: ReactNode) => void): StartScreens {
  return {
    askNewGame: async () => {
      const choice = await new Promise<NewGameChoice>((resolve) => {
        show(
          <NewGameDialog names={nameOffers()} difficulty={DEFAULT_DIFFICULTY} onStart={resolve} />,
        );
      });
      show(<StartNotice kind="loading" />);
      return choice;
    },
    saveFailed: (problems) => show(<StartNotice kind="save-failed" problems={problems} />),
  };
}
