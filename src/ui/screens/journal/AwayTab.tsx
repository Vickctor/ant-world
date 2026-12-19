import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';
import { PostageStamp } from '../../components/PostageStamp';
import { t } from '../../i18n/t';
import { absenceNumbers } from './absenceNumbers';
import { absenceSentences } from './absenceSentences';
import styles from './JournalPage.module.css';

interface AwayTabProps {
  readonly record: AbsenceRecord;
  /** What the food brought in fills of each HUD store meter (M5-02g). */
  readonly shares: AwaySummaryViewModel['shares'];
}

/**
 * „Amíg távol voltál” (M2-06, ADR-0038), a page of the field journal (M2-07): a few sentences,
 * the stamps earned while away, and the colony's numbers before and now.
 */
export function AwayTab({ record, shares }: AwayTabProps) {
  return (
    <div data-testid="away-summary">
      <div className={styles.prose} data-testid="away-summary-text">
        {absenceSentences(record, shares).map((sentence) => (
          <p key={sentence}>{sentence}</p>
        ))}
      </div>
      {record.stamps.length > 0 && (
        <>
          <p className={styles.prose}>{t('journal.book.awayStamps')}</p>
          <div className={styles.awayStamps} data-testid="away-summary-stamps">
            {record.stamps.map((id) => (
              <PostageStamp key={id} id={id} value={null} earned />
            ))}
          </div>
        </>
      )}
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
    </div>
  );
}
