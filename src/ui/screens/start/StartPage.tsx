import type { DifficultyId, NameOffers, NewGameChoice } from '@application/newGame';
import type { SaveSummary } from '@application/saves/saveSummary';
import { useState } from 'react';
import hill from '../../assets/console/hill.webp';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger, formatSavedAt } from '../../i18n/format';
import { t } from '../../i18n/t';
import { NewGameDialog } from '../NewGameDialog';
import { ProfileMenu, type ProfileMenuProps } from '../profile/ProfileMenu';
import { type StartNoteId, StartNotes } from './StartNotes';
import styles from './StartPage.module.css';

export interface StartPageProps {
  readonly profile: ProfileMenuProps;
  /** The colony that goes on, and when it was saved; null when there is none to show. */
  readonly colony: { readonly summary: SaveSummary; readonly savedAt: number } | null;
  /** What the player has to know before choosing. */
  readonly notes: readonly StartNoteId[];
  readonly names: NameOffers;
  readonly difficulty: DifficultyId;
  readonly onContinue: () => void;
  /** A new colony, over the one shown; absent where none may start. */
  readonly onNewGame?: ((choice: NewGameChoice) => void) | undefined;
  /** Looks again at what there is; absent where that changes nothing. */
  readonly onAgain?: (() => void) | undefined;
}

type Step = 'choose' | 'confirm' | 'name';

/**
 * The first page of a start with a saved colony (MF-02a): go on with it, or begin a new one,
 * which is asked first, because one player has one colony. The profile is top right, as in the
 * game.
 */
export function StartPage(props: StartPageProps) {
  const { profile, colony, notes, onNewGame, onAgain } = props;
  const { name } = useViewModel(profile.profile);
  const [step, setStep] = useState<Step>('choose');
  return (
    <main className={styles.screen} data-testid="start-page">
      <div className={styles.profile}>
        <ProfileMenu {...profile} />
      </div>
      <div className={styles.middle}>
        <h1 className={styles.title}>{t('startPage.title')}</h1>
        <p className={styles.greeting}>
          {name ? t('startPage.greeting', { name }) : t('startPage.greetingNoName')}
        </p>
        <StartNotes notes={notes} />
        {colony && <ContinueButton {...colony} onContinue={props.onContinue} />}
        {onAgain && (
          <button
            type="button"
            className={styles.newGame}
            onClick={onAgain}
            data-testid="start-again"
          >
            {t('startPage.again')}
          </button>
        )}
        {onNewGame && step !== 'confirm' && (
          <button
            type="button"
            className={styles.newGame}
            onClick={() => setStep(colony ? 'confirm' : 'name')}
            data-testid="start-new-game"
          >
            {t('startPage.newGame')}
          </button>
        )}
        {step === 'confirm' && (
          <ConfirmNew onYes={() => setStep('name')} onNo={() => setStep('choose')} />
        )}
      </div>
      <img className={styles.hill} src={hill} alt="" />
      {step === 'name' && onNewGame && (
        <NewGameDialog
          names={props.names}
          difficulty={props.difficulty}
          onStart={onNewGame}
          onCancel={() => setStep('choose')}
        />
      )}
    </main>
  );
}

/** The colony by its name, its day and its ants, so the player knows which one goes on. */
function ContinueButton(props: {
  readonly summary: SaveSummary;
  readonly savedAt: number;
  readonly onContinue: () => void;
}) {
  const { summary: colony, savedAt, onContinue } = props;
  const line = t('startPage.colonyLine', {
    day: formatInteger(colony.day),
    workers: formatInteger(colony.workers),
    brood: formatInteger(colony.brood),
  });
  return (
    <button
      type="button"
      className={styles.continue}
      onClick={onContinue}
      data-testid="start-continue"
    >
      <span className={styles.action}>{t('startPage.continue')}</span>
      <span className={styles.colony}>{colony.colonyName || t('settings.colonyUnnamed')}</span>
      <span>{colony.queen ? line : `${line} · ${t('startPage.noQueen')}`}</span>
      <span className={styles.saved}>
        {t('startPage.savedAt', { time: formatSavedAt(savedAt) })}
      </span>
    </button>
  );
}

function ConfirmNew({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <div className={styles.confirm} role="alert">
      <p>{t('settings.newColonyConfirm')}</p>
      <button type="button" onClick={onYes} data-testid="start-new-game-yes">
        {t('settings.newColonyYes')}
      </button>
      <button type="button" onClick={onNo} data-testid="start-new-game-no">
        {t('settings.newColonyNo')}
      </button>
    </div>
  );
}
