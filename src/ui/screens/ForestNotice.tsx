import { useState } from 'react';
import { t } from '../i18n/t';
import styles from './SeasonNotice.module.css';

export interface ForestNoticeProps {
  readonly onRead: () => void;
}

/**
 * Tells a returning player, once, that the garden grew into a forest (M7-02c3, ADR-0103). It
 * stays until it is put away.
 */
export function ForestNotice({ onRead }: ForestNoticeProps) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <p className={styles.still} data-testid="forest-notice">
      <span>{t('forestNews.text')}</span>
      <button
        type="button"
        className={styles.dismiss}
        aria-label={t('forestNews.dismiss')}
        title={t('forestNews.dismiss')}
        onClick={() => {
          setOpen(false);
          onRead();
        }}
      >
        ×
      </button>
    </p>
  );
}
