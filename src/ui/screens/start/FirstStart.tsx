import type { CloudController } from '@application/controllers/CloudController';
import type { DifficultyId, NameOffers, NewGameChoice } from '@application/newGame';
import { useState } from 'react';
import { t } from '../../i18n/t';
import { NewGameDialog } from '../NewGameDialog';
import { SignInForm } from '../profile/SignInForm';
import styles from './FirstStart.module.css';

export interface FirstStartProps {
  readonly names: NameOffers;
  readonly difficulty: DifficultyId;
  readonly cloud?: CloudController | undefined;
  readonly onStart: (choice: NewGameChoice) => void;
}

/** A device without a colony: a new one, or the player's own from another device (ADR-0168). */
export function FirstStart({ names, difficulty, cloud, onStart }: FirstStartProps) {
  const [joining, setJoining] = useState(() => Boolean(cloud?.getSnapshot().offered));
  if (!cloud || !joining) {
    const onSignIn = cloud && (() => setJoining(true));
    return <NewGameDialog {...{ names, difficulty, onStart, onSignIn }} />;
  }
  return (
    <div className={styles.backdrop}>
      <section className={styles.card} data-testid="first-sign-in">
        <h1 className={styles.title}>{t('cloud.title')}</h1>
        <SignInForm cloud={cloud} hint={t('cloud.joinHint')} />
        <button type="button" className={styles.button} onClick={() => setJoining(false)}>
          {t('cloud.back')}
        </button>
      </section>
    </div>
  );
}
