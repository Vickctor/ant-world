import type { ProfileController } from '@application/controllers/ProfileController';
import type { DifficultyId, NameOffers, NewGameChoice } from '@application/newGame';
import type { SaveSummary } from '@application/saves/saveSummary';
import { useState } from 'react';
import hill from '../../assets/console/hill.webp';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger, formatSavedAt } from '../../i18n/format';
import { t } from '../../i18n/t';
import { NewGameDialog } from '../NewGameDialog';
import { ProfileMenu } from '../profile/ProfileMenu';
import styles from './StartPage.module.css';

export interface StartPageProps {
  readonly profile: ProfileController;
  /** The saved colony, and when it was saved. */
  readonly colony: SaveSummary;
  readonly savedAt: number;
  readonly names: NameOffers;
  readonly difficulty: DifficultyId;
  readonly onContinue: () => void;
  /** Puts the saved colony aside for a new one; false if that failed, and nothing changed. */
  readonly onNewGame: (choice: NewGameChoice) => Promise<boolean>;
}

type Step = 'choose' | 'confirm' | 'name';

/**
 * The first page of a start with a saved colony (MF-02a): go on with it, or begin a new one,
 * which is asked first, because one player has one colony. The profile is top right, as in the
 * game.
 */
export function StartPage(props: StartPageProps) {
  const { name } = useViewModel(props.profile);
  const [step, setStep] = useState<Step>('choose');
  const [failed, setFailed] = useState(false);
  const start = async (choice: NewGameChoice) => {
    if (await props.onNewGame(choice)) return;
    setFailed(true);
    setStep('choose');
  };
  return (
    <main className={styles.screen} data-testid="start-page">
      <div className={styles.profile}>
        <ProfileMenu profile={props.profile} />
      </div>
      <div className={styles.middle}>
        <h1 className={styles.title}>{t('startPage.title')}</h1>
        <p className={styles.greeting}>
          {name ? t('startPage.greeting', { name }) : t('startPage.greetingNoName')}
        </p>
        <ContinueButton {...props} />
        {step === 'confirm' ? (
          <ConfirmNew onYes={() => setStep('name')} onNo={() => setStep('choose')} />
        ) : (
          <button
            type="button"
            className={styles.newGame}
            onClick={() => setStep('confirm')}
            data-testid="start-new-game"
          >
            {t('startPage.newGame')}
          </button>
        )}
        {failed && (
          <p className={styles.failed} role="alert">
            {t('startPage.keepFailed')}
          </p>
        )}
      </div>
      <img className={styles.hill} src={hill} alt="" />
      {step === 'name' && (
        <NewGameDialog
          names={props.names}
          difficulty={props.difficulty}
          onStart={(choice) => void start(choice)}
          onCancel={() => setStep('choose')}
        />
      )}
    </main>
  );
}

/** The colony by its name, its day and its ants, so the player knows which one goes on. */
function ContinueButton({ colony, savedAt, onContinue }: StartPageProps) {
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
