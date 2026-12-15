import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useId } from 'react';
import { useEscape } from '../../hooks/useEscape';
import { useViewModel } from '../../hooks/useViewModel';
import { t } from '../../i18n/t';
import { absenceNumbers } from './absenceNumbers';
import { absenceSentences } from './absenceSentences';
import styles from './JournalPage.module.css';

export interface AwaySummaryPageProps {
  readonly summary: ViewModelSource<AwaySummaryViewModel>;
  readonly onClose: () => void;
}

/**
 * „Amíg távol voltál” (M2-06, ADR-0038): a page of the journal after a long absence, a few
 * sentences and the colony's numbers before and now.
 */
export function AwaySummaryPage({ summary, onClose }: AwaySummaryPageProps) {
  const { record, open } = useViewModel(summary);
  const titleId = useId();
  useEscape(open ? onClose : null);
  if (!open || !record) return null;
  return (
    <div className={styles.backdrop}>
      <section className={styles.card} aria-labelledby={titleId} data-testid="away-summary">
        <button
          type="button"
          className={styles.close}
          aria-label={t('journal.away.close')}
          title={t('journal.away.close')}
          onClick={onClose}
        >
          ×
        </button>
        <h1 id={titleId} className={styles.title}>
          {t('journal.away.title')}
        </h1>
        <div className={styles.prose} data-testid="away-summary-text">
          {absenceSentences(record).map((sentence) => (
            <p key={sentence}>{sentence}</p>
          ))}
        </div>
        <h2 className={styles.heading}>{t('journal.away.numbers')}</h2>
        <table className={styles.numbers} data-testid="away-summary-numbers">
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">{t('journal.away.before')}</th>
              <th scope="col">{t('journal.away.now')}</th>
            </tr>
          </thead>
          <tbody>
            {absenceNumbers(record.before, record.after).map((row) => (
              <tr key={row.key} data-row={row.key}>
                <th scope="row">{row.label}</th>
                <td>{row.before}</td>
                <td>{row.now}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            onClick={onClose}
            data-testid="away-summary-close"
          >
            {t('journal.away.close')}
          </button>
        </div>
      </section>
    </div>
  );
}
