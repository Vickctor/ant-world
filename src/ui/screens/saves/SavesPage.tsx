import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { SavesController } from '@application/saves/SavesController';
import { type ReactNode, useEffect, useId } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import { SaveCopyList } from './SaveCopyList';
import { SaveFileSection } from './SaveFileSection';
import styles from './SavesPage.module.css';

export interface SavesPageProps {
  readonly saves: ViewModelSource<SavesViewModel>;
  readonly controller: SavesController;
  /** Closes the page; absent on the restore page, which has nothing to go back to. */
  readonly onClose?: () => void;
  /** The page's own title and words; the saves page's by default. */
  readonly header?: ReactNode;
  /** Only downloads (a save newer than this build). */
  readonly readOnly?: boolean;
}

/**
 * The saves page of the field journal (M2-04, ADR-0036): the save as a file, the days' copies
 * and the state before the last change, each one to go back to. The restore page shows the
 * same, with its own words above.
 */
export function SavesPage({
  saves,
  controller,
  onClose,
  header,
  readOnly = false,
}: SavesPageProps) {
  const vm = useViewModel(saves);
  const titleId = useId();
  useEffect(() => {
    void controller.open();
  }, [controller]);
  useEffect(() => {
    if (!onClose) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className={styles.backdrop}>
      <section className={styles.card} aria-labelledby={titleId} data-testid="saves">
        {onClose && (
          <button
            type="button"
            className={styles.close}
            aria-label={t('saves.close')}
            title={t('saves.close')}
            onClick={onClose}
            data-testid="saves-close"
          >
            ×
          </button>
        )}
        <div id={titleId}>
          {header ?? (
            <>
              <h1 className={styles.title}>{t('saves.title')}</h1>
              <p className={styles.intro}>{t('saves.intro')}</p>
            </>
          )}
        </div>
        {vm.activity === 'working' && <p className={styles.hint}>{t('saves.working')}</p>}
        {vm.failure === 'replace' && (
          <p className={styles.failure} role="alert">
            {t('saves.replaceFailed')}
          </p>
        )}
        {!readOnly && <SaveFileSection vm={vm} controller={controller} />}
        <SaveCopyList vm={vm} controller={controller} readOnly={readOnly} />
      </section>
    </div>
  );
}
