import { offerLocal, type StartOffer } from '@application/cloud/CloudStart';
import type { ProfileController } from '@application/controllers/ProfileController';
import type { NewGameChoice } from '@application/newGame';
import type { SaveArchive } from '@application/ports/SaveArchive';
import { summarizeSave } from '@application/saves/saveSummary';
import { DEFAULT_DIFFICULTY } from '@content/balance/difficulty';
import { LoadingScreen } from '@ui/screens/LoadingScreen';
import { FirstStart } from '@ui/screens/start/FirstStart';
import type { StartNoteId } from '@ui/screens/start/StartNotes';
import { StartPage } from '@ui/screens/start/StartPage';
import type { ReactNode } from 'react';
import type { SavedGame, StartDecision, StartScreens } from './chooseGame';
import type { CloudTools } from './cloud/browserCloud';
import { nameOffers } from './nameOffers';

export interface WelcomeDeps {
  readonly show: (node: ReactNode) => void;
  readonly archive: SaveArchive;
  readonly profile: ProfileController;
  /** Null where the cloud is not used (the debug URL). */
  readonly cloud: CloudTools | null;
}

/** A new colony, going on with the one shown, or looking again at what there is. */
type Answer = NewGameChoice | 'go-on' | 'again';
type Failure = 'go-on-failed' | 'keep-failed';

/**
 * The start page (MF-02a) over the colony that goes on: the one here, or the one the player's
 * other device sent to the cloud (ADR-0168). It is asked for again when another device began to
 * play while the page was looked at. Nothing changes on this device before the player chooses.
 */
export function welcomeWith(deps: WelcomeDeps): StartScreens['welcome'] {
  return async (saved) => {
    let outcome: StartDecision | Failure | null = null;
    while (outcome === null || typeof outcome === 'string') {
      outcome = await askOnce(deps, saved, outcome);
    }
    return outcome;
  };
}

/** One showing of the page: the decision, why it could not be stored, or null to look again. */
async function askOnce(
  deps: WelcomeDeps,
  saved: SavedGame | null,
  failure: Failure | null,
): Promise<StartDecision | Failure | null> {
  deps.show(<LoadingScreen stage="colony" />);
  const offer = deps.cloud ? await deps.cloud.start.check(saved) : offerLocal();
  const answer = await ask(deps, offer, saved, failure);
  deps.show(<LoadingScreen stage="colony" />);
  if (answer === 'again' || offer.kind === 'update') return null;
  try {
    return await settle(deps, offer, saved, answer);
  } catch (error) {
    console.error('Hangyavilág: the chosen colony could not be stored', error);
    return answer === 'go-on' ? 'go-on-failed' : 'keep-failed';
  }
}

function ask(
  { show, profile, cloud }: WelcomeDeps,
  offer: StartOffer,
  saved: SavedGame | null,
  failure: Failure | null,
): Promise<Answer> {
  const names = nameOffers();
  const colony = colonyOf(offer, saved);
  const notes = notesOf(offer, failure);
  return new Promise((resolve) => {
    if (!colony && notes.length === 0) {
      show(
        <FirstStart
          names={names}
          difficulty={DEFAULT_DIFFICULTY}
          cloud={cloud?.controller}
          onStart={resolve}
        />,
      );
      return;
    }
    show(
      <StartPage
        profile={{ profile, cloud: cloud?.controller }}
        colony={colony && { summary: summarizeSave(colony.game), savedAt: colony.savedAt }}
        notes={notes}
        {...{ names, difficulty: DEFAULT_DIFFICULTY }}
        onContinue={() => resolve('go-on')}
        onNewGame={offer.kind === 'update' ? undefined : resolve}
        onAgain={againOf(offer, () => resolve('again'))}
      />,
    );
  });
}

/** Stores what was chosen; null if another device began to play since, to be looked at again. */
async function settle(
  { archive, profile, cloud }: WelcomeDeps,
  offer: Exclude<StartOffer, { readonly kind: 'update' }>,
  saved: SavedGame | null,
  answer: NewGameChoice | 'go-on',
): Promise<StartDecision | null> {
  if (cloud && !(await cloud.start.accept(offer, saved))) return null;
  if (offer.kind === 'cloud') profile.adopt(offer.profile);
  const colony = colonyOf(offer, saved);
  if (answer === 'go-on') return colony && { kind: 'go-on', saved: colony };
  if (colony) {
    const { game, savedAt } = colony;
    await archive.replace({ cause: 'new-colony', current: { game, savedAt }, next: null });
  }
  return { kind: 'new', choice: answer };
}

/** The colony the offer goes on with. */
function colonyOf(offer: StartOffer, saved: SavedGame | null): SavedGame | null {
  if (offer.kind === 'local') return saved;
  if (offer.kind === 'update') return null;
  return { kind: 'loaded', ...offer.save, copy: 0, problems: [] };
}

function notesOf(offer: StartOffer, failure: Failure | null): StartNoteId[] {
  const notes: StartNoteId[] = failure ? [failure] : [];
  if (offer.kind === 'update') return ['update'];
  if (offer.elsewhere) notes.push('elsewhere');
  if (offer.kind === 'cloud') {
    if (offer.keepLocal) notes.push('cloud-kept');
    return notes.length > 0 ? notes : ['cloud'];
  }
  if (offer.problem) notes.push(offer.problem);
  if (offer.over) notes.push('over');
  return notes;
}

/** What the page's "again" does; undefined where there is nothing to try again. */
function againOf(offer: StartOffer, again: () => void): (() => void) | undefined {
  // A newer version of the game: only a fresh page brings it.
  if (offer.kind === 'update') return () => window.location.reload();
  return offer.kind === 'local' && offer.problem ? again : undefined;
}
