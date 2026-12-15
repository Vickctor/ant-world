import type { DifficultyId, NameOffers, NewGameChoice } from '@application/newGame';
import type { SaveProblem } from '@application/ports/SaveRepository';
import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { SavesController } from '@application/saves/SavesController';
import { useState } from 'react';
import { t } from '../../i18n/t';
import { NewGameDialog } from '../NewGameDialog';
import { SavesPage } from './SavesPage';
import styles from './SavesPage.module.css';

export interface RestorePageProps {
  readonly saves: ViewModelSource<SavesViewModel>;
  readonly controller: SavesController;
  /** What was wrong with the copies of the ring. */
  readonly problems: readonly SaveProblem[];
  readonly names: NameOffers;
  readonly difficulty: DifficultyId;
  readonly onNewGame: (choice: NewGameChoice) => void;
  readonly onReload: () => void;
}

/**
 * The restore page (M2-04, ADR-0036): no copy of the ring loads, so the game does not start and
 * writes nothing. The player brings back a daily or previous copy, loads a file, or starts a
 * new colony. A save from a newer build is only offered for download: the page asks to reload.
 */
export function RestorePage(props: RestorePageProps) {
  const { problems } = props;
  const [asking, setAsking] = useState(false);
  const newer = problems.includes('newer');
  const list = [...new Set(problems)].map((problem) => t(`start.problem.${problem}`));
  const header = (
    <div data-testid="restore" data-newer={newer}>
      <h1 className={styles.title}>{t('saves.restore.title')}</h1>
      <p className={styles.intro}>{newer ? t('saves.restore.newer') : t('saves.restore.body')}</p>
      {list.length > 0 && (
        <p className={styles.detail}>{t('saves.restore.problems', { list: list.join('; ') })}</p>
      )}
      {newer ? (
        <button type="button" className={styles.button} onClick={props.onReload}>
          {t('saves.restore.reload')}
        </button>
      ) : (
        <>
          <button
            type="button"
            className={styles.button}
            onClick={() => setAsking(true)}
            data-testid="restore-new-colony"
          >
            {t('saves.restore.newColony')}
          </button>
          <p className={styles.hint}>{t('saves.restore.newColonyHint')}</p>
        </>
      )}
    </div>
  );
  return (
    <main className={styles.screen}>
      <SavesPage
        saves={props.saves}
        controller={props.controller}
        header={header}
        readOnly={newer}
      />
      {asking && (
        <NewGameDialog
          names={props.names}
          difficulty={props.difficulty}
          onStart={props.onNewGame}
          onCancel={() => setAsking(false)}
        />
      )}
    </main>
  );
}
