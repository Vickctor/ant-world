import type { Updates } from '@application/ports/Releases';
import { useState } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './SeasonNotice.module.css';

export interface UpdateNoticeProps {
  readonly updates: Updates;
  /** Saves the colony and loads the new version, which goes straight on with it. */
  readonly onUpdate: () => void;
}

/** A new version of the game came out while this one runs (M11-02); it waits for the player. */
export function UpdateNotice({ updates, onUpdate }: UpdateNoticeProps) {
  const { ready, newSaves } = useViewModel(updates);
  const [busy, setBusy] = useState(false);
  if (!ready) return null;
  return (
    <p className={styles.still} role="status" data-testid="update-notice">
      <span>
        {t(newSaves ? 'install.updateSaves' : 'install.update')}{' '}
        <button
          type="button"
          className={styles.act}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            onUpdate();
          }}
          data-testid="update-now"
        >
          {t('install.updateNow')}
        </button>
      </span>
      <button
        type="button"
        className={styles.dismiss}
        aria-label={t('install.later')}
        title={t('install.later')}
        onClick={() => updates.dismiss()}
      >
        ×
      </button>
    </p>
  );
}
