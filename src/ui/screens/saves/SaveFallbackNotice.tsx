import type { SavesViewModel } from '@application/presenters/SavesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useState } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import styles from '../DepartureNotices.module.css';

/**
 * A quiet line under the colony's card (M2-04): the latest save did not load, and the game
 * went on from a copy a few minutes older. It fades by itself.
 */
export function SaveFallbackNotice({ saves }: { readonly saves: ViewModelSource<SavesViewModel> }) {
  const { fellBack, fellBackShowMs } = useViewModel(saves);
  const [hidden, setHidden] = useState(false);
  if (!fellBack || hidden) return null;
  return (
    <p
      className={styles.line}
      style={{ animationDuration: `${fellBackShowMs}ms` }}
      onAnimationEnd={() => setHidden(true)}
      data-testid="save-fell-back"
    >
      <span>{t('saves.fellBack')}</span>
      <button
        type="button"
        className={styles.dismiss}
        aria-label={t('saves.dismiss')}
        title={t('saves.dismiss')}
        onClick={() => setHidden(true)}
      >
        ×
      </button>
    </p>
  );
}
