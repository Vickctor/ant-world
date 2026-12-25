import { useState } from 'react';
import { t } from '../i18n/t';
import styles from './SeasonNotice.module.css';

/**
 * Tells the player that the browser draws without the graphics card (ADR-0150): no setting of
 * the game helps as much as the browser's own. Until it is put away, at every start.
 */
export function SoftwareDrawingNotice() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <p className={styles.still} data-testid="software-drawing">
      <span>{t('softwareDrawing.text')}</span>
      <button
        type="button"
        className={styles.dismiss}
        aria-label={t('softwareDrawing.dismiss')}
        title={t('softwareDrawing.dismiss')}
        onClick={() => setOpen(false)}
      >
        ×
      </button>
    </p>
  );
}
