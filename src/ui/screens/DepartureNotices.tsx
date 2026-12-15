import type {
  DepartureNotice,
  DeparturesViewModel,
} from '@application/presenters/DeparturesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ReactNode } from 'react';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './DepartureNotices.module.css';

export interface DepartureNoticesProps {
  readonly news: ViewModelSource<DeparturesViewModel>;
  /** Opens the ant's card: its memorial. */
  readonly onOpen: (antId: number) => void;
  readonly onDismiss: (key: number) => void;
  /** Asks for a new colony, when this one has died out. */
  readonly onNewColony?: () => void;
  /** Another quiet line above the news (M2-04: the game went on from an older save). */
  readonly extra?: ReactNode;
}

/**
 * The quiet news under the colony's card (M2-03, ADR-0035): an ant the player knew died, or
 * said goodbye. A line fades by itself; a click opens the ant's card. Until the journal (M2-06).
 */
export function DepartureNotices(props: DepartureNoticesProps) {
  const { news, onOpen, onDismiss, onNewColony, extra } = props;
  const { notices, ended, showMs } = useViewModel(news);
  if (notices.length === 0 && !ended && !extra) return null;
  return (
    <section className={styles.news} aria-label={t('departures.label')} aria-live="polite">
      {extra}
      {ended && (
        <div className={styles.ended} data-testid="colony-ended">
          <strong>{t('departures.ended.title')}</strong>
          <p className={styles.endedBody}>{t('departures.ended.body')}</p>
          {onNewColony && (
            <button type="button" className={styles.newColony} onClick={onNewColony}>
              {t('departures.ended.newColony')}
            </button>
          )}
        </div>
      )}
      {notices.map((notice) => (
        <p
          key={notice.key}
          className={styles.line}
          style={{ animationDuration: `${showMs}ms` }}
          data-testid="departure-notice"
          data-cause={notice.cause}
        >
          <button
            type="button"
            className={styles.open}
            title={t('departures.open')}
            onClick={() => onOpen(notice.antId)}
          >
            {text(notice)}
          </button>
          <button
            type="button"
            className={styles.dismiss}
            aria-label={t('departures.dismiss')}
            title={t('departures.dismiss')}
            onClick={() => onDismiss(notice.key)}
          >
            ×
          </button>
        </p>
      ))}
    </section>
  );
}

function text(notice: DepartureNotice): string {
  const who = t(`departures.who.${notice.caste}`, { name: notice.name });
  return t(`departures.cause.${notice.cause}`, { who });
}
